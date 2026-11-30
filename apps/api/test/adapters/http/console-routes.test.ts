import {
  ACTOR_ID_HEADER,
  ACTOR_ROLE_HEADER,
  ConsoleConversationResponseSchema,
  ConversationEventSchema,
  ConversationResponseSchema,
  ErrorCode,
  ErrorResponseSchema,
  MessageResponseSchema,
  TicketResponseSchema,
} from '@nexo/contracts';
import { ConversationStatus, MessageAuthor } from '@nexo/domain';
import { SEED_USERS } from '@nexo/seed-data';
import { sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import pino from 'pino';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createInMemoryConversationEventBus } from '../../../src/adapters/events/in-memory-conversation-event-bus.ts';
import { type AppDependencies, createApp } from '../../../src/adapters/http/app.ts';
import { createDatabase } from '../../../src/adapters/persistence/database.ts';
import { createDrizzleSessionRepository } from '../../../src/adapters/persistence/drizzle-session-repository.ts';
import { createDrizzleUnitOfWork } from '../../../src/adapters/persistence/drizzle-unit-of-work.ts';
import { createDrizzleUserRepository } from '../../../src/adapters/persistence/drizzle-user-repository.ts';
import { createInMemoryLoginAttemptLimiter } from '../../../src/adapters/rate-limit/in-memory-login-attempt-limiter.ts';
import { createInMemoryRateLimiter } from '../../../src/adapters/rate-limit/in-memory-rate-limiter.ts';
import { createHttpTicketGateway } from '../../../src/adapters/ticket-client/http-ticket-gateway.ts';
import type {
  AgentTurnContext,
  AgentTurnEvent,
} from '../../../src/application/ports/agent-turn-runner.ts';
import { seedApi } from '../../../src/seed/seed.ts';
import { createFakeTicketService } from '../../support/fake-ticket-service.ts';
import { FixedClock } from '../../support/fixed-clock.ts';
import { InMemoryApiStore } from '../../support/in-memory-api-store.ts';
import { authFixture, testPassword, usersWithPasswords } from '../../support/password-fixture.ts';
import { startPostgres } from '../../support/postgres-container.ts';
import { RecordingMetrics } from '../../support/recording-metrics.ts';

const [ana, bruno, carla, diego, elisa, felipe, gabriela, henrique] = SEED_USERS;
const origin = 'https://web.example.com';
const baseDate = new Date('2026-12-09T12:00:00Z');

function setup(
  store: Pick<AppDependencies, 'unitOfWork' | 'users' | 'sessions'>,
  pingIntervalMs = 25_000,
) {
  const fake = createFakeTicketService();
  const clock = new FixedClock(baseDate);
  const metrics = new RecordingMetrics();
  const eventBus = createInMemoryConversationEventBus();
  const logs: string[] = [];
  const logger = pino({ base: null, timestamp: false }, { write: (line) => logs.push(line) });
  const turns: AgentTurnContext[] = [];
  const app = createApp({
    ...authFixture,
    ...store,
    logger,
    checkReadiness: () => Promise.resolve(true),
    env: { WEB_ORIGIN: origin, TRUST_PROXY: false, SESSION_TTL_HOURS: 12 },
    clock,
    metrics,
    loginAttemptLimiter: createInMemoryLoginAttemptLimiter(),
    rateLimiter: createInMemoryRateLimiter(),
    eventBus,
    agentTurnRunner: {
      async *run(context) {
        turns.push(context);
        yield Promise.resolve<AgentTurnEvent>({
          type: 'message',
          author: MessageAuthor.AGENT,
          content: 'O assistente voltou.',
        });
      },
    },
    ticketGateway: createHttpTicketGateway({
      baseUrl: 'http://ticket-service.test',
      apiToken: 'token-de-teste-para-rotas-do-console',
      fetch: fake.fetch,
      metrics,
      logger,
    }),
    pingIntervalMs,
  });

  function get(path: string, cookie?: string) {
    return app.request(path, { headers: cookie === undefined ? {} : { Cookie: cookie } });
  }

  function post(path: string, cookie?: string, body?: unknown) {
    const headers = new Headers({ Origin: origin });
    if (cookie !== undefined) {
      headers.set('Cookie', cookie);
    }
    if (body !== undefined) {
      headers.set('Content-Type', 'application/json');
    }
    return app.request(path, { method: 'POST', headers, body: JSON.stringify(body) });
  }

  async function login(email: string) {
    const response = await post('/auth/login', undefined, { email, password: testPassword });
    const cookie = response.headers.get('Set-Cookie')?.split(';')[0];
    if (!cookie) {
      throw new Error('Cookie de sessão ausente');
    }
    return cookie;
  }

  return { app, get, post, login, fake, clock, metrics, eventBus, logs, turns };
}

async function expectError(response: Response, status: number, code: ErrorCode) {
  expect(response.status).toBe(status);
  expect(ErrorResponseSchema.parse(await response.json()).error.code).toBe(code);
}

function sseReader(response: Response) {
  expect(response.status).toBe(200);
  expect(response.headers.get('Content-Type')).toContain('text/event-stream');
  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('Stream SSE ausente');
  }
  const decoder = new TextDecoder();
  let buffer = '';
  return {
    cancel: () => reader.cancel(),
    async nextFrame(): Promise<string | undefined> {
      while (!buffer.includes('\n\n')) {
        const chunk = await reader.read();
        if (chunk.done) {
          return undefined;
        }
        if (!(chunk.value instanceof Uint8Array)) {
          throw new Error('Frame SSE inválido');
        }
        buffer += decoder.decode(chunk.value, { stream: true });
      }
      const end = buffer.indexOf('\n\n');
      const frame = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      return frame;
    },
  };
}

async function readEvent(stream: ReturnType<typeof sseReader>, type: string) {
  for (;;) {
    const frame = await stream.nextFrame();
    if (frame === undefined) {
      throw new Error(`Stream encerrado antes do evento ${type}`);
    }
    if (frame.startsWith(`event: ${type}\n`)) {
      const data = frame.split('\n').find((line) => line.startsWith('data: '));
      return ConversationEventSchema.parse(JSON.parse(data?.slice('data: '.length) ?? 'null'));
    }
  }
}

describe('rotas do console com PostgreSQL', () => {
  let postgres: Awaited<ReturnType<typeof startPostgres>> | undefined;
  let database: ReturnType<typeof createDatabase> | undefined;
  let db: ReturnType<typeof createDatabase>['db'];
  let unitOfWork: ReturnType<typeof createDrizzleUnitOfWork>;

  beforeAll(async () => {
    postgres = await startPostgres();
    database = createDatabase(postgres.url);
    db = database.db;
    unitOfWork = createDrizzleUnitOfWork(db);
  }, 120_000);

  afterAll(async () => {
    try {
      await database?.pool.end();
    } finally {
      await postgres?.stop();
    }
  }, 120_000);

  beforeEach(async () => {
    await db.execute(
      sql`truncate table users, sessions, conversations, messages, ticket_drafts restart identity`,
    );
    await seedApi(unitOfWork, baseDate, testPassword, authFixture.passwordHasher);
  });

  function setupPostgres() {
    return setup({
      unitOfWork,
      users: createDrizzleUserRepository(db),
      sessions: createDrizzleSessionRepository(db),
    });
  }

  async function brunoConversationId() {
    const conversation = await unitOfWork.run(({ conversations }) =>
      conversations.findOpenByEmployee(bruno.id),
    );
    if (!conversation) {
      throw new Error('Conversa do Bruno ausente');
    }
    return conversation.id;
  }

  it('lista os quatro filtros na ordem da fila e recalcula o atraso com o relógio', async () => {
    const { get, login, clock } = setupPostgres();
    const cookie = await login(gabriela.email);
    const id = await brunoConversationId();
    const diegoId = randomUUID();
    await unitOfWork.run(async ({ conversations }) => {
      const brunoConversation = await conversations.findById(id);
      if (!brunoConversation?.handoff) {
        throw new Error('Handoff do Bruno ausente');
      }
      await conversations.insert({
        ...brunoConversation,
        id: diegoId,
        employeeId: diego.id,
        handoff: { ...brunoConversation.handoff, dueAt: new Date('2026-12-09T12:30:00Z') },
        lastMessageAt: new Date('2026-12-09T11:30:00Z'),
      });
      const fixture = { employeeMessageCount: 0, createdAt: baseDate };
      await conversations.insert({
        ...fixture,
        id: randomUUID(),
        employeeId: ana.id,
        status: ConversationStatus.WITH_ANALYST,
        assignedAnalystId: gabriela.id,
        lastMessageAt: new Date('2026-12-09T11:58:00Z'),
      });
      await conversations.insert({
        ...fixture,
        id: randomUUID(),
        employeeId: elisa.id,
        status: ConversationStatus.WITH_ANALYST,
        assignedAnalystId: henrique.id,
        lastMessageAt: new Date('2026-12-09T11:56:00Z'),
      });
      await conversations.insert({
        ...fixture,
        id: randomUUID(),
        employeeId: felipe.id,
        status: ConversationStatus.CLOSED,
        closedAt: baseDate,
        lastMessageAt: baseDate,
      });
    });

    async function list(query = '') {
      const response = await get(`/console/conversations${query}`, cookie);
      expect(response.status).toBe(200);
      const body = await response.text();
      expect(body).not.toContain('passwordHash');
      expect(body).not.toContain('$argon2id$');
      expect(body).not.toContain(bruno.email);
      return ConsoleConversationResponseSchema.array().parse(JSON.parse(body));
    }

    const cases = [
      ['ALL', [diego.id, bruno.id, ana.id, elisa.id, carla.id]],
      ['FOR_YOU', [diego.id, bruno.id]],
      ['WITH_AGENT', [carla.id]],
      ['MINE', [ana.id]],
    ] as const;
    for (const [filter, employees] of cases) {
      const view = await list(`?filter=${filter}`);
      expect(view.map(({ employee }) => employee.id)).toEqual(employees);
    }
    expect((await list()).map(({ employee }) => employee.id)).toEqual(cases[0][1]);
    expect((await list('?filter=FOR_YOU')).find((view) => view.id === id)?.handoff?.overdue).toBe(
      false,
    );
    clock.set(new Date('2026-12-09T14:00:00Z'));
    expect((await list('?filter=FOR_YOU')).find((view) => view.id === id)?.handoff?.overdue).toBe(
      true,
    );
  });

  it('atribui a conversa a um só analista e grava uma única mensagem em requisições simultâneas', async () => {
    const { login, post, metrics, clock } = setupPostgres();
    const id = await brunoConversationId();
    const firstCookie = await login(gabriela.email);
    const secondCookie = await login(henrique.email);
    const path = `/console/conversations/${id}/assume`;
    const [first, second] = await Promise.all([post(path, firstCookie), post(path, secondCookie)]);

    const [winner, loser, analyst] =
      first.status === 200 ? [first, second, gabriela] : [second, first, henrique];
    expect(winner.status).toBe(200);
    expect(ConsoleConversationResponseSchema.parse(await winner.json())).toMatchObject({
      id,
      status: ConversationStatus.WITH_ANALYST,
      assignedAnalystId: analyst.id,
    });
    await expectError(loser, 409, ErrorCode.CONVERSATION_STATE_CONFLICT);
    const stored = await unitOfWork.run(({ conversations }) => conversations.findById(id));
    expect(stored).toMatchObject({ assignedAnalystId: analyst.id, assumedAt: clock.now() });
    const history = await unitOfWork.run(({ messages }) => messages.listByConversation(id, 10));
    expect(history.filter(({ content }) => content.endsWith('assumiu a conversa.'))).toMatchObject([
      { author: MessageAuthor.SYSTEM, content: `${analyst.name} assumiu a conversa.` },
    ]);
    expect(metrics.calls.filter(({ name }) => name === 'nexo_handoff_wait_seconds')).toEqual([
      { method: 'observe', name: 'nexo_handoff_wait_seconds', value: 1_200 },
    ]);
  });

  it('permite devolver apenas a própria conversa e reativa o runner na próxima mensagem', async () => {
    const { login, post, turns } = setupPostgres();
    const id = await brunoConversationId();
    const analyst = await login(gabriela.email);
    const other = await login(henrique.email);
    const employee = await login(bruno.email);
    const path = `/console/conversations/${id}`;
    expect((await post(`${path}/assume`, analyst)).status).toBe(200);
    await expectError(
      await post(`${path}/return`, other),
      409,
      ErrorCode.CONVERSATION_STATE_CONFLICT,
    );
    const returned = await post(`${path}/return`, analyst);
    expect(returned.status).toBe(200);
    const view = ConsoleConversationResponseSchema.parse(await returned.json());
    expect(view).toMatchObject({
      status: ConversationStatus.WITH_AGENT,
      handoff: { overdue: false },
    });
    expect(view).not.toHaveProperty('assignedAnalystId');

    const response = await post(`/conversations/${id}/messages`, employee, { content: 'E agora?' });
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('O assistente voltou.');
    expect(turns).toMatchObject([{ conversation: { id }, employee: { id: bruno.id } }]);
  });

  it('entrega a resposta do analista no SSE do funcionário e usa o autor da sessão', async () => {
    const { get, login, post, logs } = setupPostgres();
    const id = await brunoConversationId();
    const analyst = await login(gabriela.email);
    const employee = await login(bruno.email);
    const path = `/console/conversations/${id}`;
    const content = 'Mensagem privada do analista.';
    await expectError(
      await post(`${path}/messages`, analyst, { content }),
      409,
      ErrorCode.CONVERSATION_STATE_CONFLICT,
    );
    expect((await post(`${path}/assume`, analyst)).status).toBe(200);
    const stream = sseReader(await get(`/conversations/${id}/events`, employee));
    try {
      const response = await post(`${path}/messages`, analyst, { content, authorId: henrique.id });
      expect(response.status).toBe(201);
      const message = MessageResponseSchema.parse(await response.json());
      expect(message).toMatchObject({
        author: MessageAuthor.ANALYST,
        authorId: gabriela.id,
        content,
      });
      expect(await readEvent(stream, 'message')).toEqual({ type: 'message', message });
      const detail = await get(path, analyst);
      expect(detail.status).toBe(200);
      const detailBody: unknown = await detail.json();
      expect(detailBody).toMatchObject({ handoff: { reason: 'CRITICAL_CASE' } });
      expect(detailBody).toHaveProperty('messages.4', message);
      expect(logs.join('\n')).not.toContain(content);
      expect(logs.join('\n')).not.toContain(gabriela.name);
      expect(logs.join('\n')).not.toContain(bruno.email);
    } finally {
      await stream.cancel();
    }
  });

  it('fecha a conversa em espera e libera a criação de uma nova para o funcionário', async () => {
    const { get, login, post, clock } = setupPostgres();
    const id = await brunoConversationId();
    const analyst = await login(gabriela.email);
    const employee = await login(bruno.email);
    const response = await post(`/console/conversations/${id}/close`, analyst);
    expect(response.status).toBe(200);
    expect(ConsoleConversationResponseSchema.parse(await response.json()).status).toBe('CLOSED');
    expect(await unitOfWork.run(({ conversations }) => conversations.findById(id))).toMatchObject({
      closedAt: clock.now(),
    });
    const current = ConversationResponseSchema.parse(
      await (await get('/conversations/current', employee)).json(),
    );
    expect(current.status).toBe(ConversationStatus.WITH_AGENT);
    expect(current.id).not.toBe(id);
  });
});

describe('rotas do console sem PostgreSQL', () => {
  function setupInMemory(pingIntervalMs?: number) {
    const unitOfWork = new InMemoryApiStore(usersWithPasswords);
    return setup(
      { unitOfWork, users: unitOfWork.users, sessions: unitOfWork.sessions },
      pingIntervalMs,
    );
  }

  it('lista chamados de um funcionário usando a identidade do analista da sessão', async () => {
    const { get, login, fake, clock } = setupInMemory();
    const cookie = await login(gabriela.email);
    await expectError(
      await get(`/console/employees/${henrique.id}/tickets`, cookie),
      404,
      ErrorCode.NOT_FOUND,
    );
    await expectError(
      await get(`/console/employees/${randomUUID()}/tickets`, cookie),
      404,
      ErrorCode.NOT_FOUND,
    );
    expect(fake.requests).toEqual([]);
    const now = clock.now().toISOString();
    const tickets = TicketResponseSchema.array().parse([
      {
        id: 'INC-20330',
        type: 'INC',
        title: 'VPN indisponível',
        description: 'VPN não conecta',
        category: 'NETWORK_VPN',
        impact: 'SELF',
        urgency: 'BLOCKED',
        priority: 'HIGH',
        status: 'OPEN',
        requesterId: ana.id,
        createdAt: now,
        lastUpdateAt: now,
        dueAt: '2026-12-09T16:00:00.000Z',
        overdue: false,
      },
    ]);
    fake.program('GET', '/tickets', { status: 200, body: tickets });
    const response = await get(`/console/employees/${ana.id}/tickets`, cookie);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(tickets);
    expect(fake.requests).toHaveLength(1);
    const [request] = fake.requests;
    expect(request?.headers.get(ACTOR_ID_HEADER)).toBe(gabriela.id);
    expect(request?.headers.get(ACTOR_ROLE_HEADER)).toBe('ANALYST');
    expect(request?.url.searchParams.get('requesterId')).toBe(ana.id);
    expect(request?.url.searchParams.get('limit')).toBe('50');
  });

  it('exige papel ANALYST em todas as rotas do console', async () => {
    const { get, post, login } = setupInMemory();
    const cookie = await login(ana.email);
    const path = `/console/conversations/${randomUUID()}`;
    const responses = await Promise.all([
      get('/console/conversations', cookie),
      get(path, cookie),
      get('/console/events', cookie),
      get(`/console/employees/${ana.id}/tickets`, cookie),
      post(`${path}/assume`, cookie),
      post(`${path}/return`, cookie),
      post(`${path}/close`, cookie),
      post(`${path}/messages`, cookie, { content: 'Mensagem' }),
    ]);
    for (const response of responses) {
      await expectError(response, 403, ErrorCode.FORBIDDEN);
    }
    await expectError(await get('/console/events'), 401, ErrorCode.UNAUTHORIZED);
  });

  it('valida filtros, identificadores e mensagens antes de buscar conversas', async () => {
    const { app, get, post, login } = setupInMemory();
    const cookie = await login(gabriela.email);
    const path = `/console/conversations/${randomUUID()}/messages`;
    const invalid = await Promise.all([
      get('/console/conversations?filter=INVALID', cookie),
      get('/console/conversations/invalid', cookie),
      post(path, cookie, { content: '\u0000' }),
      app.request(path, {
        method: 'POST',
        headers: { Cookie: cookie, Origin: origin, 'Content-Type': 'application/json' },
        body: '{',
      }),
    ]);
    for (const response of invalid) {
      await expectError(response, 400, ErrorCode.VALIDATION_FAILED);
    }
  });

  it('limita as mensagens por analista a 20 por minuto', async () => {
    const { get, login, post } = setupInMemory();
    const employee = await login(ana.email);
    const analyst = await login(gabriela.email);
    const { id } = ConversationResponseSchema.parse(
      await (await get('/conversations/current', employee)).json(),
    );
    expect(
      (await post(`/conversations/${id}/handoff`, employee, { reason: 'EMPLOYEE_REQUEST' })).status,
    ).toBe(200);
    expect((await post(`/console/conversations/${id}/assume`, analyst)).status).toBe(200);
    const path = `/console/conversations/${id}/messages`;
    for (let index = 0; index < 20; index += 1) {
      const response = await post(path, analyst, { content: 'Estou verificando seu chamado.' });
      expect(response.status).toBe(201);
    }
    const rejected = await post(path, analyst, { content: 'Mensagem acima do limite.' });
    await expectError(rejected, 429, ErrorCode.RATE_LIMITED);
    expect(rejected.headers.get('Retry-After')).toBe('60');
  });

  it('transmite eventos de várias conversas, envia ping e encerra quando a sessão expira', async () => {
    const { get, login, clock, eventBus } = setupInMemory(50);
    const cookie = await login(gabriela.email);
    const stream = sseReader(await get('/console/events', cookie));
    try {
      expect(await stream.nextFrame()).toBe('event: ping\ndata: ');
      for (const conversationId of [randomUUID(), randomUUID()]) {
        const event = { type: 'status', conversationId, status: 'WITH_ANALYST' } as const;
        eventBus.publish(event);
        expect(await readEvent(stream, 'status')).toEqual(event);
      }
      clock.set(new Date('2026-12-10T01:00:00Z'));
      const finalFrame = await stream.nextFrame();
      if (finalFrame !== undefined) {
        expect(finalFrame).toBe('event: ping\ndata: ');
        expect(await stream.nextFrame()).toBeUndefined();
      }
    } finally {
      await stream.cancel();
    }
  });

  it('limita as assinaturas por analista e libera uma vaga ao desconectar', async () => {
    const { app, get, login, metrics } = setupInMemory();
    const cookie = await login(gabriela.email);
    const other = await login(henrique.email);
    const streams: ReturnType<typeof sseReader>[] = [];
    try {
      for (let index = 0; index < 5; index += 1) {
        streams.push(sseReader(await get('/console/events', cookie)));
      }
      const rejected = await get('/console/events', cookie);
      await expectError(rejected, 429, ErrorCode.RATE_LIMITED);
      expect(rejected.headers.get('Retry-After')).toBe('30');
      const head = await app.request('/console/events', {
        method: 'HEAD',
        headers: { Cookie: cookie },
      });
      expect(head.status).toBe(200);
      expect(head.headers.get('Content-Type')).toBe('text/event-stream');
      expect(head.body).toBeNull();
      expect(metrics.calls).toContainEqual({
        method: 'increment',
        name: 'nexo_rate_limited_total',
        labels: { scope: 'console-events' },
      });
      streams.push(sseReader(await get('/console/events', other)));
      await streams.shift()?.cancel();
      streams.push(sseReader(await get('/console/events', cookie)));
    } finally {
      await Promise.all(streams.map((stream) => stream.cancel()));
    }
  });
});
