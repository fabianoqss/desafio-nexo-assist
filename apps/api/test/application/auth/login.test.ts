import { UserRole } from '@nexo/domain';
import { SEED_USERS } from '@nexo/seed-data';
import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { createInMemoryLoginAttemptLimiter } from '../../../src/adapters/rate-limit/in-memory-login-attempt-limiter.ts';
import { hashSessionToken } from '../../../src/application/auth/session-token.ts';
import { login } from '../../../src/application/use-cases/auth/login.ts';
import { FixedClock } from '../../support/fixed-clock.ts';
import { InMemoryApiStore } from '../../support/in-memory-api-store.ts';
import { authFixture, testPassword, usersWithPasswords } from '../../support/password-fixture.ts';
import { RecordingMetrics } from '../../support/recording-metrics.ts';

const email = 'ana.souza@nexo.com.br';
const legacyPassword = 'antiga';
const legacyHash = await authFixture.passwordHasher.hash(legacyPassword);
const nonSeedUser = {
  id: 'a71f4460-2302-42ba-b0f8-2ac2767e3ff7',
  name: 'Usuário cadastrado',
  email: 'cadastrado@example.com',
  department: 'TI',
  role: UserRole.ANALYST,
};

function setup() {
  const store = new InMemoryApiStore([
    ...usersWithPasswords,
    { ...nonSeedUser, passwordHash: legacyHash },
  ]);
  const clock = new FixedClock();
  const metrics = new RecordingMetrics();
  return {
    ...authFixture,
    loginAttemptLimiter: createInMemoryLoginAttemptLimiter(),
    users: store.users,
    sessions: store.sessions,
    unitOfWork: store,
    clock,
    metrics,
    sessionTtlHours: 2,
  };
}

describe('login', () => {
  it('gera tokens distintos de 32 bytes e persiste somente o hash com expiração absoluta', async () => {
    const deps = setup();
    const run = vi.spyOn(deps.unitOfWork, 'run');
    const credentials = { email, password: testPassword };
    const first = await login(deps, credentials);
    const second = await login(deps, credentials);

    expect(run).toHaveBeenCalledTimes(2);
    expect(first.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(first.token, 'base64url')).toHaveLength(32);
    expect(second.token).not.toBe(first.token);
    expect(first.user.email).toBe(email);
    expect(first.expiresAt).toEqual(new Date('2026-12-09T14:00:00Z'));

    const now = deps.clock.now();
    const tokenHash = createHash('sha256').update(first.token).digest('hex');
    expect(await deps.sessions.findValid(first.token, now)).toBeUndefined();
    expect(await deps.sessions.findValid(tokenHash, now)).toEqual({
      tokenHash,
      userId: first.user.id,
      createdAt: now,
      expiresAt: first.expiresAt,
    });
    expect(deps.metrics.calls.filter(({ method }) => method === 'increment')).toEqual([
      { method: 'increment', name: 'nexo_logins_total', labels: { result: 'success' } },
      { method: 'increment', name: 'nexo_logins_total', labels: { result: 'success' } },
    ]);
  });

  it('autentica um usuário fora do seed com senha anterior à política', async () => {
    const deps = setup();

    await expect(
      login(deps, { email: nonSeedUser.email, password: legacyPassword }),
    ).resolves.toMatchObject({ user: nonSeedUser });
  });

  it('verifica fora da transação e revoga, limpa e grava sessões atomicamente', async () => {
    const deps = setup();
    const credentials = { email, password: testPassword };
    const beforeExpiry = deps.clock.now();
    const expired = await login(deps, credentials);
    deps.clock.set(new Date('2026-12-09T13:00:00Z'));
    const previous = await login(deps, credentials);
    deps.clock.set(expired.expiresAt);

    const outerLookup = vi.spyOn(deps.users, 'findCredentialsByEmail');
    const verify = vi.spyOn(deps.passwordHasher, 'verify');
    const run = deps.unitOfWork.run.bind(deps.unitOfWork);
    const transaction = vi.spyOn(deps.unitOfWork, 'run').mockImplementationOnce((work) =>
      run(async ({ users, sessions, ...store }) => {
        const find = vi.spyOn(users, 'findCredentialsByEmail');
        const revoke = vi.spyOn(sessions, 'delete');
        const cleanup = vi.spyOn(sessions, 'deleteExpired');
        const insert = vi.spyOn(sessions, 'insert');

        const result = await work({ users, sessions, ...store });

        expect(find).not.toHaveBeenCalled();
        expect(revoke).toHaveBeenCalledWith(hashSessionToken(previous.token));
        expect(cleanup).toHaveBeenCalledWith(expired.expiresAt);
        expect(revoke).toHaveBeenCalledBefore(cleanup);
        expect(cleanup).toHaveBeenCalledBefore(insert);
        return result;
      }),
    );

    const current = await login(deps, credentials, previous.token);

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(outerLookup).toHaveBeenCalledBefore(verify);
    expect(verify).toHaveBeenCalledBefore(transaction);
    expect(
      await deps.sessions.findValid(hashSessionToken(previous.token), deps.clock.now()),
    ).toBeUndefined();
    expect(
      await deps.sessions.findValid(hashSessionToken(expired.token), beforeExpiry),
    ).toBeUndefined();
    expect(
      await deps.sessions.findValid(hashSessionToken(current.token), deps.clock.now()),
    ).toBeDefined();
  });

  it.each([true, false])(
    'verifica o hash falso uma vez e não abre transação para conta ausente ou sem hash',
    async (exists) => {
      const deps = setup();
      const emptyStore = new InMemoryApiStore(exists ? SEED_USERS : []);
      const verify = vi.spyOn(deps.passwordHasher, 'verify').mockResolvedValueOnce(true);
      const run = vi.spyOn(deps.unitOfWork, 'run');
      await expect(
        login({ ...deps, users: emptyStore.users }, { email, password: testPassword }),
      ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
      expect(verify).toHaveBeenCalledExactlyOnceWith(testPassword, deps.dummyPasswordHash);
      expect(run).not.toHaveBeenCalled();
    },
  );

  it('reserva no máximo cinco verificações para dez logins simultâneos da mesma conta', async () => {
    const verify = vi.fn(() => Promise.resolve(false));
    const deps = { ...setup(), passwordHasher: { hash: vi.fn(), verify } };
    const lookup = vi.spyOn(deps.users, 'findCredentialsByEmail');
    await Promise.all(
      Array.from({ length: 10 }, (_, index) =>
        expect(login(deps, { email, password: 'incorreta' })).rejects.toMatchObject({
          code: index < 5 ? 'INVALID_CREDENTIALS' : 'RATE_LIMITED',
        }),
      ),
    );
    expect(lookup).toHaveBeenCalledTimes(5);
    expect(verify).toHaveBeenCalledTimes(5);
  });

  it('reserva a última vaga após quatro falhas e bloqueia a senha correta que chega depois', async () => {
    const verify = vi.fn((password: string) => Promise.resolve(password === testPassword));
    const deps = { ...setup(), passwordHasher: { hash: vi.fn(), verify } };
    const attempt = (password: string) => login(deps, { email, password });
    for (let i = 0; i < 4; i++) {
      await expect(attempt('incorreta')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    }
    await Promise.all([
      expect(attempt('incorreta')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' }),
      expect(attempt(testPassword)).rejects.toMatchObject({ code: 'RATE_LIMITED' }),
    ]);
    expect(verify).toHaveBeenCalledTimes(5);
  });

  it('libera a reserva se a consulta de credenciais ou a verificação falhar', async () => {
    const deps = {
      ...setup(),
      loginAttemptLimiter: createInMemoryLoginAttemptLimiter({ maxInFlight: 1 }),
    };
    const failure = new Error('Serviço indisponível');
    const attempt = () => login(deps, { email, password: testPassword });
    vi.spyOn(deps.users, 'findCredentialsByEmail').mockRejectedValueOnce(failure);
    await expect(attempt()).rejects.toBe(failure);
    vi.spyOn(deps.passwordHasher, 'verify').mockRejectedValueOnce(failure);
    await expect(attempt()).rejects.toBe(failure);
    await expect(attempt()).resolves.toMatchObject({ user: { email } });
  });

  it('logins bem-sucedidos liberam a vaga sem consumir o limite da conta', async () => {
    const deps = setup();
    for (let i = 0; i < 6; i++) {
      await expect(login(deps, { email, password: testPassword })).resolves.toMatchObject({
        user: { email },
      });
    }
  });

  it('usa o mesmo limite ao mudar o cadastro, o formato do e-mail ou a senha', async () => {
    const store = new InMemoryApiStore();
    const verify = vi.fn(() => Promise.resolve(false));
    const deps = { ...setup(), users: store.users, passwordHasher: { verify, hash: vi.fn() } };
    const attempt = (address: string, password: string) =>
      login(deps, { email: address, password });
    const ana = SEED_USERS[0];
    await expect(attempt(email, testPassword)).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    await store.users.upsertMany([ana]);
    await expect(attempt(email.toUpperCase(), testPassword)).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    await store.users.upsertMany([{ ...ana, passwordHash: '' }]);
    await expect(attempt(email, testPassword)).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    await store.users.upsertMany([{ ...ana, passwordHash: legacyHash }]);
    await expect(attempt(email, '')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    await expect(attempt(`  ${email.toUpperCase()}  `, 'errada')).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    await expect(attempt(email, testPassword)).rejects.toMatchObject({ code: 'RATE_LIMITED' });
    expect(verify.mock.calls).toEqual([
      [testPassword, deps.dummyPasswordHash],
      [testPassword, deps.dummyPasswordHash],
      [testPassword, deps.dummyPasswordHash],
      ['', legacyHash],
      ['errada', legacyHash],
    ]);
  });

  it.each([
    { email: 'desconhecido@example.com', password: testPassword },
    { email, password: '' },
  ])('registra falha e retorna o mesmo erro para credenciais inválidas', async (credentials) => {
    const deps = setup();

    await expect(login(deps, credentials)).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
      message: 'Credenciais inválidas',
    });
    expect(deps.metrics.calls.filter(({ method }) => method === 'increment')).toEqual([
      { method: 'increment', name: 'nexo_logins_total', labels: { result: 'failure' } },
    ]);
  });
});
