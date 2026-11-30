import type { LoginRequest } from '@nexo/contracts';
import { RateLimitedError, UnauthorizedError } from '@nexo/server-kit';
import { generateSessionToken, hashSessionToken } from '../../auth/session-token.ts';
import type { User } from '../../model/user.ts';
import type { Clock } from '../../ports/clock.ts';
import type { Metrics } from '../../ports/metrics.ts';
import type { PasswordHasher } from '../../ports/password-hasher.ts';
import type { LoginAttemptLimiter } from '../../ports/login-attempt-limiter.ts';
import type { UserRepository } from '../../ports/user-repository.ts';
import type { UnitOfWork } from '../../ports/unit-of-work.ts';

interface LoginDependencies {
  users: UserRepository;
  passwordHasher: PasswordHasher;
  dummyPasswordHash: string;
  loginAttemptLimiter: LoginAttemptLimiter;
  unitOfWork: UnitOfWork;
  clock: Clock;
  metrics: Metrics;
  sessionTtlHours: number;
}

async function authenticate(
  {
    users,
    passwordHasher,
    dummyPasswordHash,
    loginAttemptLimiter,
    metrics,
    clock,
  }: LoginDependencies,
  { email, password }: LoginRequest,
): Promise<User> {
  const normalizedEmail = email.trim().toLowerCase();
  const attempt = loginAttemptLimiter.begin(normalizedEmail, clock.now());
  if (attempt.blocked) {
    metrics.increment('nexo_logins_total', { result: 'locked' });
    throw new RateLimitedError(attempt.retryAfterSeconds);
  }

  let failedAt: Date | undefined;
  try {
    const credentials = await users.findCredentialsByEmail(normalizedEmail);
    const storedHash = credentials?.passwordHash ?? '';
    const start = performance.now();
    const verified = await passwordHasher.verify(password, storedHash || dummyPasswordHash);
    metrics.observe('nexo_password_verify_seconds', (performance.now() - start) / 1000);
    if (!verified || !credentials || !storedHash || password === '') {
      failedAt = clock.now();
      metrics.increment('nexo_logins_total', { result: 'failure' });
      throw new UnauthorizedError('INVALID_CREDENTIALS');
    }
    return credentials.user;
  } finally {
    if (failedAt) attempt.fail(failedAt);
    else attempt.succeed();
  }
}

export async function login(
  deps: LoginDependencies,
  request: LoginRequest,
  previousToken?: string,
): Promise<{ token: string; user: User; expiresAt: Date }> {
  const { clock, metrics, unitOfWork, sessionTtlHours } = deps;
  const user = await authenticate(deps, request);
  const token = generateSessionToken();
  const createdAt = clock.now();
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
