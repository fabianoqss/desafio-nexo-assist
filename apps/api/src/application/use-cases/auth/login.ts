import type { LoginRequest } from '@nexo/contracts';
import { RateLimitedError, UnauthorizedError } from '@nexo/server-kit';
import { generateSessionToken, hashSessionToken } from '../../auth/session-token.ts';
import type { User } from '../../model/user.ts';
import type { Clock } from '../../ports/clock.ts';
import type { Metrics } from '../../ports/metrics.ts';
import type { PasswordHasher } from '../../ports/password-hasher.ts';
import type { RateLimiter } from '../../ports/rate-limiter.ts';
import type { UserRepository } from '../../ports/user-repository.ts';
import type { UnitOfWork } from '../../ports/unit-of-work.ts';

const failureLimit = 5;
const failureWindowMs = 15 * 60_000;

interface LoginDependencies {
  users: UserRepository;
  passwordHasher: PasswordHasher;
  dummyPasswordHash: string;
  rateLimiter: RateLimiter;
  unitOfWork: UnitOfWork;
  clock: Clock;
  metrics: Metrics;
  sessionTtlHours: number;
}

export async function login(
  deps: LoginDependencies,
  { email, password }: LoginRequest,
  previousToken?: string,
): Promise<{ token: string; user: User; expiresAt: Date }> {
  const {
    users,
    passwordHasher,
    dummyPasswordHash,
    rateLimiter,
    clock,
    metrics,
    unitOfWork,
    sessionTtlHours,
  } = deps;
  const normalizedEmail = email.toLowerCase();
  const key = `login-email:${normalizedEmail}`;

  function rejectLocked(retryAfterSeconds: number): never {
    metrics.increment('nexo_logins_total', { result: 'locked' });
    throw new RateLimitedError(retryAfterSeconds);
  }

  function checkLock(now: Date): void {
    const limit = rateLimiter.isBlocked(key, failureLimit, failureWindowMs, now);
    if (limit.blocked) rejectLocked(limit.retryAfterSeconds);
  }

  checkLock(clock.now());
  const credentials = await users.findCredentialsByEmail(normalizedEmail);
  const hash = credentials?.passwordHash ?? dummyPasswordHash;
  const start = performance.now();
  const verified = await passwordHasher.verify(password, hash);
  metrics.observe('nexo_password_verify_seconds', (performance.now() - start) / 1000);

  const now = clock.now();
  if (!verified || !credentials?.passwordHash || password === '') {
    const attempt = rateLimiter.consume(key, failureLimit, failureWindowMs, now);
    if (!attempt.allowed) rejectLocked(attempt.retryAfterSeconds);
    metrics.increment('nexo_logins_total', { result: 'failure' });
    throw new UnauthorizedError('INVALID_CREDENTIALS');
  }

  checkLock(now);
  const { user } = credentials;
  const token = generateSessionToken();
  const createdAt = now;
  const expiresAt = new Date(createdAt.getTime() + sessionTtlHours * 3_600_000);
  await unitOfWork.run(async ({ sessions }) => {
    if (previousToken !== undefined) {
      await sessions.delete(hashSessionToken(previousToken));
    }
    await sessions.deleteExpired(createdAt);
    await sessions.insert({
      tokenHash: hashSessionToken(token),
      userId: user.id,
      createdAt,
      expiresAt,
    });
  });
  metrics.increment('nexo_logins_total', { result: 'success' });

  return { token, user, expiresAt };
}
