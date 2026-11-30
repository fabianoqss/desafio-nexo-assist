import { AnalystMessageRequestSchema, ConsoleConversationsQuerySchema } from '@nexo/contracts';
import { UserRole } from '@nexo/domain';
import { RateLimitedError, ValidationError } from '@nexo/server-kit';
import { Hono } from 'hono';
import { z } from 'zod';
import type { ConversationEventBus } from '../../../application/ports/conversation-event-bus.ts';
import type { Metrics } from '../../../application/ports/metrics.ts';
import type { RateLimiter } from '../../../application/ports/rate-limiter.ts';
import type { TicketGateway } from '../../../application/ports/ticket-gateway.ts';
import type { UnitOfWork } from '../../../application/ports/unit-of-work.ts';
import {
  resolveSession,
  type SessionDependencies,
} from '../../../application/use-cases/auth/resolve-session.ts';
import { assumeConversation } from '../../../application/use-cases/console/assume-conversation.ts';
import { closeConversation } from '../../../application/use-cases/console/close-conversation.ts';
import { getConsoleConversation } from '../../../application/use-cases/console/get-console-conversation.ts';
import { listConsoleConversations } from '../../../application/use-cases/console/list-console-conversations.ts';
import { listEmployeeTickets } from '../../../application/use-cases/console/list-employee-tickets.ts';
import { postAnalystMessage } from '../../../application/use-cases/console/post-analyst-message.ts';
import { returnConversation } from '../../../application/use-cases/console/return-conversation.ts';
import { getSessionCookie } from '../cookies/session-cookie.ts';
import { rateLimit } from '../middleware/rate-limit.ts';
import { requireRole } from '../middleware/require-role.ts';
import { session, type SessionEnv } from '../middleware/session.ts';
import {
  streamConversation,
  subscribeToConversationEvents,
} from '../sse/write-conversation-events.ts';

export interface ConsoleDependencies extends SessionDependencies {
  unitOfWork: UnitOfWork;
  metrics: Metrics;
  rateLimiter: RateLimiter;
  eventBus: ConversationEventBus;
  ticketGateway: TicketGateway;
  pingIntervalMs?: number;
}

const maxEventStreamsPerUser = 5;
const idSchema = z.uuid().toLowerCase();

export function consoleRoutes(deps: ConsoleDependencies) {
  const { clock, eventBus, metrics, pingIntervalMs, rateLimiter } = deps;
  const routes = new Hono<SessionEnv>();
  const openEventStreams = new Map<string, number>();
  routes.use(async (context, next) => {
    await next();
    context.header('Cache-Control', 'no-store');
  });
  routes.use(session(deps), requireRole(UserRole.ANALYST));

  const limitMessages = rateLimit<SessionEnv>({
    scope: 'messages',
    limit: 20,
    windowMs: 60_000,
    key: (context) => context.get('user').id,
    rateLimiter,
    clock,
    metrics,
  });

  routes.get('/conversations', async (context) => {
    const query = ConsoleConversationsQuerySchema.parse(context.req.query());
    return context.json(await listConsoleConversations(deps, context.get('user'), query));
  });

  routes.get('/conversations/:id', async (context) => {
    const id = idSchema.parse(context.req.param('id'));
    return context.json(await getConsoleConversation(deps, id));
  });

  routes.post('/conversations/:id/assume', async (context) => {
    const id = idSchema.parse(context.req.param('id'));
    return context.json(await assumeConversation(deps, context.get('user'), id));
  });

  routes.post('/conversations/:id/return', async (context) => {
    const id = idSchema.parse(context.req.param('id'));
    return context.json(await returnConversation(deps, context.get('user'), id));
  });

  routes.post('/conversations/:id/close', async (context) => {
    const id = idSchema.parse(context.req.param('id'));
    return context.json(await closeConversation(deps, context.get('user'), id));
  });

  routes.post('/conversations/:id/messages', limitMessages, async (context) => {
    const id = idSchema.parse(context.req.param('id'));
    const body = await context.req.json<unknown>().catch(() => {
      throw new ValidationError('Dados inválidos');
    });
    const input = AnalystMessageRequestSchema.parse(body);
    return context.json(await postAnalystMessage(deps, context.get('user'), id, input), 201);
  });

  routes.get('/employees/:id/tickets', async (context) => {
    const id = idSchema.parse(context.req.param('id'));
    return context.json(await listEmployeeTickets(deps, context.get('user'), id));
  });

  routes.get('/events', (context) => {
    if (context.req.raw.method === 'HEAD') {
      context.header('Content-Type', 'text/event-stream');
      return context.body(null);
    }
    const analyst = context.get('user');
    const token = getSessionCookie(context);
    const authorize = async () => {
      const current = await resolveSession(deps, token);
      return current.id === analyst.id && current.role === UserRole.ANALYST;
    };
    const open = openEventStreams.get(analyst.id) ?? 0;
    if (open >= maxEventStreamsPerUser) {
      metrics.increment('nexo_rate_limited_total', { scope: 'console-events' });
      throw new RateLimitedError(30);
    }
    openEventStreams.set(analyst.id, open + 1);
    return streamConversation(context, async (stream) => {
      try {
        await subscribeToConversationEvents(
          stream,
          context.req.raw.signal,
          eventBus,
          {},
          authorize,
          pingIntervalMs,
        );
      } finally {
        const remaining = (openEventStreams.get(analyst.id) ?? 1) - 1;
        if (remaining === 0) {
          openEventStreams.delete(analyst.id);
        } else {
          openEventStreams.set(analyst.id, remaining);
        }
      }
    });
  });

  return routes;
}
