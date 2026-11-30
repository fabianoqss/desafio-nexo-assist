import type { PublicStatsResponse } from '@nexo/contracts';
import { Hono } from 'hono';
import type { Clock } from '../../../application/ports/clock.ts';
import type { Metrics } from '../../../application/ports/metrics.ts';
import type { RateLimiter } from '../../../application/ports/rate-limiter.ts';
import type { Env } from '../../../config/env.ts';
import { clientIp } from '../client-ip.ts';
import { rateLimit } from '../middleware/rate-limit.ts';

interface PublicDependencies {
  env: Pick<Env, 'TRUST_PROXY'>;
  clock: Clock;
  metrics: Metrics;
  rateLimiter: RateLimiter;
  getPublicStats: () => Promise<PublicStatsResponse>;
}

export function publicRoutes({
  env,
  clock,
  metrics,
  rateLimiter,
  getPublicStats,
}: PublicDependencies) {
  const routes = new Hono();
  const limitStats = rateLimit({
    scope: 'public-stats',
    limit: 60,
    windowMs: 60_000,
    key: (context) => clientIp(context, env.TRUST_PROXY),
    rateLimiter,
    clock,
    metrics,
  });

  routes.get('/stats', limitStats, async (context) => {
    const stats = await getPublicStats();
    context.header('Cache-Control', 'public, max-age=60');
    return context.json(stats);
  });

  return routes;
}
