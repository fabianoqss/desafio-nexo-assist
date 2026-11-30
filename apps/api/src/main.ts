import { serve } from '@hono/node-server';
import { createLogger, describeError } from '@nexo/server-kit';
import { randomBytes } from 'node:crypto';
import { unavailableAgentTurnRunner } from './adapters/agent/unavailable-agent-turn-runner.ts';
import { systemClock } from './adapters/clock/system-clock.ts';
import { Argon2PasswordHasher } from './adapters/crypto/argon2-password-hasher.ts';
import { createInMemoryConversationEventBus } from './adapters/events/in-memory-conversation-event-bus.ts';
import { createApp } from './adapters/http/app.ts';
import { noopMetrics } from './adapters/metrics/noop-metrics.ts';
import { createDatabase } from './adapters/persistence/database.ts';
import { createDrizzleSessionRepository } from './adapters/persistence/drizzle-session-repository.ts';
import { createDrizzleUnitOfWork } from './adapters/persistence/drizzle-unit-of-work.ts';
import { createDrizzleUserRepository } from './adapters/persistence/drizzle-user-repository.ts';
import { createInMemoryLoginAttemptLimiter } from './adapters/rate-limit/in-memory-login-attempt-limiter.ts';
import { createInMemoryRateLimiter } from './adapters/rate-limit/in-memory-rate-limiter.ts';
import { createHttpTicketGateway } from './adapters/ticket-client/http-ticket-gateway.ts';
import { createTicketServiceReadiness } from './adapters/ticket-client/ticket-service-readiness.ts';
import { loadEnv } from './config/env.ts';

const env = loadEnv(process.env);
const logger = createLogger(env.LOG_LEVEL);
const { db, pool, checkReadiness: checkDatabaseReadiness } = createDatabase(env.DATABASE_URL);
const checkTicketServiceReadiness = createTicketServiceReadiness({
  baseUrl: env.TICKET_SERVICE_URL,
});

async function checkReadiness(): Promise<boolean> {
  const results = await Promise.all([checkDatabaseReadiness(), checkTicketServiceReadiness()]);
  return results.every(Boolean);
}

pool.on('error', (error) => {
  logger.error(describeError(error), 'Falha em uma conexão ociosa com o PostgreSQL');
});
const passwordHasher = new Argon2PasswordHasher();
const app = createApp({
  passwordHasher,
  dummyPasswordHash: await passwordHasher.hash(randomBytes(32).toString('base64url')),
  logger,
  checkReadiness,
  env,
  clock: systemClock,
  metrics: noopMetrics,
  loginAttemptLimiter: createInMemoryLoginAttemptLimiter(),
  rateLimiter: createInMemoryRateLimiter(),
  users: createDrizzleUserRepository(db),
  sessions: createDrizzleSessionRepository(db),
  unitOfWork: createDrizzleUnitOfWork(db),
  eventBus: createInMemoryConversationEventBus(),
  agentTurnRunner: unavailableAgentTurnRunner,
  ticketGateway: createHttpTicketGateway({
    baseUrl: env.TICKET_SERVICE_URL,
    apiToken: env.TICKET_SERVICE_API_TOKEN,
    metrics: noopMetrics,
    logger,
  }),
});

const server = serve(
  { fetch: app.fetch, hostname: env.HOST, port: env.PORT },
  ({ address, port }) => {
    logger.info({ address, port }, 'API iniciada');
  },
);
server.on('error', (error) => {
  logger.error(describeError(error), 'Falha no servidor HTTP');
  process.exitCode = 1;
});

let closing = false;

function shutdown() {
  if (closing) {
    return;
  }

  closing = true;
  server.close((error) => {
    if (error) {
      logger.error(describeError(error), 'Falha ao fechar o servidor');
      process.exitCode = 1;
    }
    void pool.end().catch((error: unknown) => {
      logger.error(describeError(error), 'Falha ao fechar o pool do PostgreSQL');
      process.exitCode = 1;
    });
  });
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
