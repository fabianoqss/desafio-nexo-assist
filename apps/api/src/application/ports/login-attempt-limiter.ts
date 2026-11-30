export interface LoginAttempt {
  blocked: false;
  fail(now: Date): void;
  succeed(): void;
}

export interface LoginAttemptLimiter {
  begin(
    normalizedEmail: string,
    now: Date,
  ): LoginAttempt | { blocked: true; retryAfterSeconds: number };
}
