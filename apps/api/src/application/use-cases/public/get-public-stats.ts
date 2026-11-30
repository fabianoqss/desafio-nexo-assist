import { PublicStatsResponseSchema, type PublicStatsResponse } from '@nexo/contracts';
import type { Clock } from '../../ports/clock.ts';
import type { ConversationRepository } from '../../ports/conversation-repository.ts';

interface PublicStatsDependencies {
  conversations: Pick<ConversationRepository, 'statsSince'>;
  clock: Clock;
  cacheTtlMs: number;
}

const windowMs = 30 * 24 * 60 * 60 * 1_000;

export function createPublicStatsService({
  conversations,
  clock,
  cacheTtlMs,
}: PublicStatsDependencies): { get(): Promise<PublicStatsResponse> } {
  let cached: { result: PublicStatsResponse; expiresAt: number } | undefined;
  let inFlight: Promise<PublicStatsResponse> | undefined;

  async function load(now: Date): Promise<PublicStatsResponse> {
    const since = new Date(now.getTime() - windowMs);
    const { total, closed, closedWithoutHandoff, averageHandoffWaitSeconds } =
      await conversations.statsSince(since);

    const result = PublicStatsResponseSchema.parse({
      conversationsLast30Days: total,
      resolvedWithoutHandoffRate: closed === 0 ? 0 : closedWithoutHandoff / closed,
      averageHandoffWaitMinutes:
        averageHandoffWaitSeconds === null ? null : Math.round(averageHandoffWaitSeconds / 6) / 10,
      generatedAt: now.toISOString(),
    });
    cached = { result, expiresAt: clock.now().getTime() + cacheTtlMs };
    return result;
  }

  return {
    get() {
      if (inFlight !== undefined) {
        return inFlight;
      }

      const now = clock.now();
      if (cached !== undefined && now.getTime() < cached.expiresAt) {
        return Promise.resolve(cached.result);
      }

      cached = undefined;
      inFlight = load(now).finally(() => {
        inFlight = undefined;
      });
      return inFlight;
    },
  };
}
