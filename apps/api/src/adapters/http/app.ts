import { ErrorCode } from '@nexo/contracts';
import { ApplicationError, errorHandler, requestLogger } from '@nexo/server-kit';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { contextStorage } from 'hono/context-storage';
import type { Logger } from 'pino';
import { createPublicStatsService } from '../../application/use-cases/public/get-public-stats.ts';
import { corsFor } from './middleware/cors.ts';
import { jsonBody } from './middleware/json-body.ts';
import { originCheck } from './middleware/origin-check.ts';
import type { SessionEnv } from './middleware/session.ts';
import { authRoutes, type AuthDependencies } from './routes/auth-routes.ts';
import { consoleRoutes, type ConsoleDependencies } from './routes/console-routes.ts';
import { conversationRoutes, type ConversationDependencies } from './routes/conversation-routes.ts';
import { draftRoutes, type DraftDependencies } from './routes/draft-routes.ts';
import { healthRoutes } from './routes/health-routes.ts';
import { publicRoutes } from './routes/public-routes.ts';

export interface AppDependencies
  extends AuthDependencies, ConversationDependencies, DraftDependencies, ConsoleDependencies {
  logger: Logger;
  checkReadiness: () => Promise<boolean>;
}

export function createApp(deps: AppDependencies): Hono {
  const { logger, checkReadiness, env, clock, unitOfWork } = deps;
  const app = new Hono();
  const publicStats = createPublicStatsService({
    conversations: {
      statsSince: (since) => unitOfWork.run(({ conversations }) => conversations.statsSince(since)),
    },
    clock,
    cacheTtlMs: 60_000,
  });

  app.onError(errorHandler(logger));
  app.use(contextStorage());
  app.use(
    requestLogger<{ Variables: Partial<SessionEnv['Variables']> }>(
      logger,
      (context) => context.get('user')?.id,
    ),
  );
  app.use(corsFor(env.WEB_ORIGIN));
  app.use(originCheck(env.WEB_ORIGIN));
  app.use(jsonBody());
  app.use(
    bodyLimit({
      maxSize: 16 * 1024,
      onError: () => {
        throw new ApplicationError(ErrorCode.PAYLOAD_TOO_LARGE, 'Corpo da requisição muito grande');
      },
    }),
  );
  app.route('/', healthRoutes(checkReadiness, logger));
  app.route('/public', publicRoutes({ ...deps, getPublicStats: () => publicStats.get() }));
  app.route('/auth', authRoutes(deps));
  app.route('/conversations', conversationRoutes(deps));
  app.route('/drafts', draftRoutes(deps));
  app.route('/console', consoleRoutes(deps));

  return app;
}
