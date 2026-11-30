import type { LoginAttemptLimiter } from '../../application/ports/login-attempt-limiter.ts';

interface Window {
  failures: number;
  expiresAt: number;
  inFlight: number;
}

const windowMs = 15 * 60_000;
const failureLimit = 5;

export function createInMemoryLoginAttemptLimiter({
  maxEmails = 10_000,
  maxInFlight = 16,
}: { maxEmails?: number; maxInFlight?: number } = {}): LoginAttemptLimiter {
  const windows = new Map<string, Window>();
  let totalInFlight = 0;

  function makeRoom(timestamp: number) {
    let candidate: string | undefined;
    let fewestFailures = Infinity;
    for (const [key, window] of windows) {
      if (window.inFlight > 0) continue;
      if (window.expiresAt <= timestamp) {
        windows.delete(key);
      } else if (window.failures < fewestFailures) {
        candidate = key;
        fewestFailures = window.failures;
      }
    }
    if (windows.size >= maxEmails && candidate !== undefined) windows.delete(candidate);
  }

  return {
    begin(email, now) {
      const timestamp = now.getTime();
      if (totalInFlight >= maxInFlight) return { blocked: true, retryAfterSeconds: 1 };

      let window = windows.get(email);
      if (!window) {
        if (windows.size >= maxEmails) makeRoom(timestamp);
        if (windows.size >= maxEmails) return { blocked: true, retryAfterSeconds: 1 };
        window = { failures: 0, expiresAt: timestamp, inFlight: 0 };
        windows.set(email, window);
      }
      if (window.expiresAt <= timestamp) window.failures = 0;
      if (window.failures + window.inFlight >= failureLimit) {
        return {
          blocked: true,
          retryAfterSeconds: Math.max(1, Math.ceil((window.expiresAt - timestamp) / 1000)),
        };
      }

      const reserved = window;
      reserved.inFlight++;
      totalInFlight++;
      let finished = false;

      function finish(failedAt?: Date) {
        if (finished) return;
        finished = true;
        reserved.inFlight--;
        totalInFlight--;
        if (failedAt) {
          const timestamp = failedAt.getTime();
          if (reserved.failures === 0 || reserved.expiresAt <= timestamp) {
            reserved.failures = 0;
            reserved.expiresAt = timestamp + windowMs;
          }
          reserved.failures++;
        } else if (reserved.inFlight === 0 && reserved.failures === 0) {
          windows.delete(email);
        }
      }

      return { blocked: false, fail: finish, succeed: finish };
    },
  };
}
