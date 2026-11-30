import { ErrorCode, ErrorResponseSchema, PublicStatsResponseSchema } from '@nexo/contracts';
import { ConversationStatus } from '@nexo/domain';
import { SEED_USERS } from '@nexo/seed-data';
import { createLogger } from '@nexo/server-kit';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { unavailableAgentTurnRunner } from '../../../src/adapters/agent/unavailable-agent-turn-runner.ts';
import { createInMemoryConversationEventBus } from '../../../src/adapters/events/in-memory-conversation-event-bus.ts';
import { createApp, type AppDependencies } from '../../../src/adapters/http/app.ts';
import { createDatabase } from '../../../src/adapters/persistence/database.ts';
import { createDrizzleUnitOfWork } from '../../../src/adapters/persistence/drizzle-unit-of-work.ts';
import { createInMemoryLoginAttemptLimiter } from '../../../src/adapters/rate-limit/in-memory-login-attempt-limiter.ts';
import { createInMemoryRateLimiter } from '../../../src/adapters/rate-limit/in-memory-rate-limiter.ts';
import { createHttpTicketGateway } from '../../../src/adapters/ticket-client/http-ticket-gateway.ts';
import { FixedClock } from '../../support/fixed-clock.ts';
import { InMemoryApiStore } from '../../support/in-memory-api-store.ts';
import { authFixture } from '../../support/password-fixture.ts';
import { startPostgres } from '../../support/postgres-container.ts';
import { RecordingMetrics } from '../../support/recording-metrics.ts';

const now = new Date('2026-12-09T12:00:00Z');
const [ana] = SEED_USERS;

function setup(
  unitOfWork: AppDependencies['unitOfWork'] = new InMemoryApiStore(),
  trustProxy = true,
) {
  const store = new InMemoryApiStore();
  const clock = new FixedClock(now);
  const metrics = new RecordingMetrics();
  const logger = createLogger('silent');
  const app = createApp({
    ...authFixture,
    logger,
    checkReadiness: () => Promise.resolve(true),
    env: { WEB_ORIGIN: 'https://web.example.com', TRUST_PROXY: trustProxy, SESSION_TTL_HOURS: 12 },
    clock,
    metrics,
    loginAttemptLimiter: createInMemoryLoginAttemptLimiter(),
    rateLimiter: createInMemoryRateLimiter(),
    users: store.users,
    sessions: store.sessions,
    unitOfWork,
    eventBus: createInMemoryConversationEventBus(),
    agentTurnRunner: unavailableAgentTurnRunner,
    ticketGateway: createHttpTicketGateway({
      baseUrl: 'http://ticket-service.test',
      apiToken: 'token-de-teste-para-estatisticas-publicas',
      metrics,
      logger,
    }),
  });

  function get(ip = '192.0.2.1') {
    return app.request('/public/stats', { headers: { 'X-Forwarded-For': ip } });
  }

  return { clock, metrics, get };
}

describe('rotas públicas sem PostgreSQL', () => {
  it('responde sem sessão com o cache HTTP e somente as chaves do contrato', async () => {
    const response = await setup().get();

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=60');
    const body: unknown = await response.json();
    expect(body).toStrictEqual(PublicStatsResponseSchema.parse(body));
    expect(body).toStrictEqual({
      conversationsLast30Days: 0,
      resolvedWithoutHandoffRate: 0,
      averageHandoffWaitMinutes: null,
      generatedAt: '2026-12-09T12:00:00.000Z',
    });
  });

  it('limita a 61ª requisição por IP na mesma janela e informa quando tentar novamente', async () => {
    const { clock, metrics, get } = setup();
    for (let index = 0; index < 60; index++) {
      expect((await get()).status).toBe(200);
    }

    const response = await get();
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('60');
    expect(response.headers.get('Cache-Control')).toBeNull();
    expect(ErrorResponseSchema.parse(await response.json()).error.code).toBe(
      ErrorCode.RATE_LIMITED,
    );
    expect(metrics.calls).toContainEqual({
      method: 'increment',
      name: 'nexo_rate_limited_total',
      labels: { scope: 'public-stats' },
    });

    expect((await get('192.0.2.2')).status).toBe(200);
    clock.set(new Date('2026-12-09T12:01:00Z'));
    expect((await get()).status).toBe(200);
  });

  it('ignora o IP encaminhado quando o proxy não é confiável', async () => {
    const { get } = setup(undefined, false);
    for (let index = 0; index < 60; index++) {
      expect((await get()).status).toBe(200);
    }

    expect((await get('192.0.2.2')).status).toBe(429);
  });

  it('permite tentar novamente após falha na consulta e só define cache HTTP em sucesso', async () => {
    const store = new InMemoryApiStore();
    vi.spyOn(store, 'run').mockRejectedValueOnce(new Error('Banco indisponível'));
    const { get } = setup(store);

    const response = await get();
    expect(response.status).toBe(500);
    expect(response.headers.get('Cache-Control')).toBeNull();
    expect((await get()).status).toBe(200);
  });
});

describe('rotas públicas com PostgreSQL', () => {
  let postgres: Awaited<ReturnType<typeof startPostgres>> | undefined;
  let database: ReturnType<typeof createDatabase> | undefined;
  let unitOfWork: AppDependencies['unitOfWork'];

  beforeAll(async () => {
    postgres = await startPostgres();
    database = createDatabase(postgres.url);
    unitOfWork = createDrizzleUnitOfWork(database.db);
  }, 120_000);

  afterAll(async () => {
    try {
      await database?.pool.end();
    } finally {
      await postgres?.stop();
    }
  }, 120_000);

  it('publica somente os agregados de uma conversa persistida com handoff', async () => {
    await unitOfWork.run(async ({ users, conversations }) => {
      await users.upsertMany(SEED_USERS);
      await conversations.insert({
        id: randomUUID(),
        employeeId: ana.id,
        status: ConversationStatus.CLOSED,
        employeeMessageCount: 0,
        createdAt: new Date('2026-12-08T12:00:00Z'),
        lastMessageAt: now,
        closedAt: now,
        handoff: {
          reason: 'EMPLOYEE_REQUEST',
          summary: 'Resumo privado',
          priority: 'MEDIUM',
          requestedAt: new Date('2026-12-09T11:58:44Z'),
          dueAt: now,
        },
        assumedAt: now,
      });
    });

    const response = await setup(unitOfWork).get();
    expect(response.status).toBe(200);
    const body: unknown = await response.json();
    expect(body).toStrictEqual(PublicStatsResponseSchema.parse(body));
    expect(body).toStrictEqual({
      conversationsLast30Days: 1,
      resolvedWithoutHandoffRate: 0,
      averageHandoffWaitMinutes: 1.3,
      generatedAt: '2026-12-09T12:00:00.000Z',
    });
  });
});
