export interface RateLimiter {
  isBlocked(
    key: string,
    limit: number,
    windowMs: number,
    now: Date,
  ): { blocked: boolean; retryAfterSeconds: number };
  consume(
    key: string,
    limit: number,
    windowMs: number,
    now: Date,
  ): { allowed: boolean; retryAfterSeconds: number };
}
