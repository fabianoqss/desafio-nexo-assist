import { ErrorResponseSchema, REQUEST_ID_HEADER, UserResponseSchema } from '@nexo/contracts';
import { UserRole } from '@nexo/domain';
import { SEED_USERS } from '@nexo/seed-data';
import { Hono } from 'hono';
import { createHash } from 'node:crypto';
import pino from 'pino';
import { describe, expect, it, vi } from 'vitest';
import { unavailableAgentTurnRunner } from '../../../src/adapters/agent/unavailable-agent-turn-runner.ts';
import { createInMemoryConversationEventBus } from '../../../src/adapters/events/in-memory-conversation-event-bus.ts';
import { createApp } from '../../../src/adapters/http/app.ts';
import { requireRole } from '../../../src/adapters/http/middleware/require-role.ts';
import { session } from '../../../src/adapters/http/middleware/session.ts';
import { createInMemoryLoginAttemptLimiter } from '../../../src/adapters/rate-limit/in-memory-login-attempt-limiter.ts';
import { createInMemoryRateLimiter } from '../../../src/adapters/rate-limit/in-memory-rate-limiter.ts';
import { createHttpTicketGateway } from '../../../src/adapters/ticket-client/http-ticket-gateway.ts';
import { seedApi } from '../../../src/seed/seed.ts';
import { FixedClock } from '../../support/fixed-clock.ts';
import { InMemoryApiStore } from '../../support/in-memory-api-store.ts';
import {
  authFixture,
  testPassword,
  usersWithPasswords,
  testPasswordHash,
} from '../../support/password-fixture.ts';
import { RecordingMetrics } from '../../support/recording-metrics.ts';

const origin = 'https://web.example.com';
const [ana] = SEED_USERS;
const anaEmail = ana.email;
const clearedSessionCookie =
  '__Host-nexo_session=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax';

function setup(sessionTtlHours = 12) {
  const store = new InMemoryApiStore(usersWithPasswords);
  const clock = new FixedClock();
  const metrics = new RecordingMetrics();
  const logs: string[] = [];
  const logger = pino({ base: null, timestamp: false }, { write: (line) => logs.push(line) });
  const app = createApp({
    ...authFixture,
    logger,
    checkReadiness: () => Promise.resolve(true),
    env: { WEB_ORIGIN: origin, TRUST_PROXY: true, SESSION_TTL_HOURS: sessionTtlHours },
    clock,
    metrics,
    loginAttemptLimiter: createInMemoryLoginAttemptLimiter(),
    rateLimiter: createInMemoryRateLimiter(),
    users: store.users,
    sessions: store.sessions,
    unitOfWork: store,
    eventBus: createInMemoryConversationEventBus(),
    agentTurnRunner: unavailableAgentTurnRunner,
    ticketGateway: createHttpTicketGateway({
      baseUrl: 'http://ticket-service.test',
      apiToken: 'token-de-teste-para-rotas-de-autenticacao',
      metrics,
      logger,
    }),
  });

  function login(
    body: unknown = { email: anaEmail, password: testPassword },
    headers: Record<string, string> = {},
  ) {
    return app.request('/auth/login', {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        'X-Forwarded-For': '192.0.2.1',
        ...headers,
      },
      body: JSON.stringify(body),
    });
  }

  return { app, store, clock, metrics, logs, login };
}

function readSessionCookie(response: Response) {
  const setCookie = response.headers.get('Set-Cookie');
  const token = /^__Host-nexo_session=([A-Za-z0-9_-]{43});/.exec(setCookie ?? '')?.[1];
  if (setCookie === null || token === undefined) {
    throw new Error('Cookie de sessão ausente ou inválido');
  }
  return { setCookie, token, cookie: `__Host-nexo_session=${token}` };
}

describe('rotas de autenticação', () => {
  it('aceita credenciais do seed, devolve o perfil e grava apenas o hash do token', async () => {
    const { store, clock, login } = setup();
    const response = await login({
      email: ' ANA.SOUZA@NEXO.COM.BR ',
      password: testPassword,
      userId: 'identidade-forjada',
      role: UserRole.ANALYST,
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    const body: unknown = await response.json();
    expect(body).toEqual(ana);
    expect(UserResponseSchema.parse(body)).toEqual(ana);

    const { setCookie, token } = readSessionCookie(response);
    expect(setCookie).toMatch(/; Max-Age=43200; Path=\/; HttpOnly; Secure; SameSite=Lax$/);
    const tokenHash = createHash('sha256').update(token).digest('hex');
    expect(await store.sessions.findValid(token, clock.now())).toBeUndefined();
    expect(await store.sessions.findValid(tokenHash, clock.now())).toMatchObject({
      tokenHash,
      userId: ana.id,
      expiresAt: new Date('2026-12-10T00:00:00Z'),
    });
  });

  it('define o cookie com o TTL configurado antes de responder e sem ler o relógio novamente', async () => {
    const { app, clock } = setup(3);
    const start = clock.now();
    const now = vi
      .spyOn(clock, 'now')
      .mockReturnValueOnce(start)
      .mockReturnValueOnce(start)
      .mockReturnValue(new Date(start.getTime() + 1_000));
    let cookieAtJson: string | null = null;
    const instrumentedApp = new Hono();
    instrumentedApp.use('/auth/login', async (context, next) => {
      const json = context.json;
      vi.spyOn(context, 'json').mockImplementation((body, init) => {
        cookieAtJson = context.res.headers.get('Set-Cookie');
        return json(body, init);
      });
      await next();
    });
    instrumentedApp.route('/', app);

    const response = await instrumentedApp.request('/auth/login', {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: anaEmail, password: testPassword }),
    });

    expect(response.status).toBe(200);
    const { setCookie } = readSessionCookie(response);
    expect(setCookie).toContain('; Max-Age=10800;');
    expect(cookieAtJson).not.toBeNull();
    expect(now).toHaveBeenCalledTimes(3);
  });

  it('retorna o mesmo 401 sem dados sensíveis para todas as credenciais inválidas', async () => {
    const { login, metrics, store, logs } = setup();
    const previousUser = {
      ...ana,
      id: '00000000-0000-4000-8000-000000000099',
      email: 'legado@example.com',
    };
    await store.users.upsertMany([previousUser]);
    const attempts = [
      { email: 'desconhecido@example.com', password: testPassword },
      { email: previousUser.email, password: testPassword },
      { email: anaEmail, password: 'senha-incorreta' },
      { email: anaEmail, password: '' },
      { email: 'invalido', password: '' },
    ];

    for (const credentials of attempts) {
      const response = await login(credentials);
      expect(response.status).toBe(401);
      expect(response.headers.get('Set-Cookie')).toBeNull();
      expect(await response.json()).toEqual({
        error: { code: 'INVALID_CREDENTIALS', message: 'Credenciais inválidas' },
      });
    }
    expect(metrics.calls.filter(({ method }) => method === 'increment')).toEqual(
      attempts.map(() => ({
        method: 'increment',
        name: 'nexo_logins_total',
        labels: { result: 'failure' },
      })),
    );
    const log = logs.join('');
    for (const { email, password } of attempts) {
      expect(log).not.toContain(email);
      if (password) expect(log).not.toContain(password);
    }
    expect(log).not.toContain(testPasswordHash);
  });

  it('bloqueia a conta entre IPs e aceita a senha certa ao expirar a janela', async () => {
    const { login, clock, metrics } = setup();
    const unknown = await login({ email: 'sem-conta@example.com', password: 'incorreta' });
    const expected = await unknown.json();
    for (let attempt = 0; attempt < 5; attempt++) {
      const failed = await login(
        { email: anaEmail.toUpperCase(), password: 'incorreta' },
        { 'X-Forwarded-For': `192.0.2.${String(attempt + 10)}` },
      );
      expect(failed.status).toBe(401);
      expect(await failed.json()).toEqual(expected);
    }
    const locked = await login();
    expect(locked.status).toBe(429);
    expect(locked.headers.get('Retry-After')).toBe('900');
    expect(locked.headers.get('Set-Cookie')).toBeNull();
    expect(metrics.calls).toContainEqual({
      method: 'increment',
      name: 'nexo_logins_total',
      labels: { result: 'locked' },
    });
    expect(
      metrics.calls.filter(({ name }) => name === 'nexo_password_verify_seconds'),
    ).toHaveLength(6);
    clock.set(new Date(clock.now().getTime() + 900_000));
    expect((await login()).status).toBe(200);
  });

  it('mantém o erro de validação para outros formatos de credenciais', async () => {
    const { login } = setup();
    const response = await login({ email: anaEmail, password: 123 });

    expect(response.status).toBe(400);
    expect(ErrorResponseSchema.parse(await response.json()).error.code).toBe('VALIDATION_FAILED');
  });

  it('responde 400 para JSON malformado', async () => {
    const { app } = setup();
    const response = await app.request('/auth/login', {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: '{',
    });

    expect(response.status).toBe(400);
    expect(ErrorResponseSchema.parse(await response.json()).error.code).toBe('VALIDATION_FAILED');
  });

  it.each([true, false])(
    'rejeita JSON de 20 KiB antes da leitura para parsing (Content-Length: %s)',
    async (hasLength) => {
      const { app, metrics } = setup();
      const body = JSON.stringify({ email: anaEmail, password: '' }).padEnd(20 * 1024);
      const request = new Request('http://localhost/auth/login', {
        method: 'POST',
        headers: {
          Origin: origin,
          'Content-Type': 'application/json',
          ...(hasLength && { 'Content-Length': String(Buffer.byteLength(body)) }),
        },
        body,
      });
      const readText = vi.spyOn(request, 'text');

      const response = await app.fetch(request);

      expect(response.status).toBe(413);
      expect(ErrorResponseSchema.parse(await response.json()).error.code).toBe('PAYLOAD_TOO_LARGE');
      expect(readText).not.toHaveBeenCalled();
      expect(metrics.calls).toEqual([]);
    },
  );

  it('retorna o perfil apenas com uma sessão válida', async () => {
    const { app, clock, login } = setup();
    const { cookie } = readSessionCookie(await login());

    const anonymous = await app.request('/auth/me');
    expect(anonymous.status).toBe(401);
    expect(ErrorResponseSchema.parse(await anonymous.json()).error.code).toBe('UNAUTHORIZED');

    const authenticated = await app.request('/auth/me', { headers: { Cookie: cookie } });
    expect(authenticated.status).toBe(200);
    expect(authenticated.headers.get('Cache-Control')).toBe('no-store');
    expect(await authenticated.json()).toEqual(ana);

    clock.set(new Date('2026-12-10T01:00:00Z'));
    const expired = await app.request('/auth/me', { headers: { Cookie: cookie } });
    expect(expired.status).toBe(401);
    expect(ErrorResponseSchema.parse(await expired.json()).error.code).toBe('UNAUTHORIZED');
  });

  it('o re-seed revoga o cookie existente e permite login com a nova senha', async () => {
    const { app, clock, login, store } = setup();
    const { cookie } = readSessionCookie(await login());
    const me = () => app.request('/auth/me', { headers: { Cookie: cookie } });
    expect((await me()).status).toBe(200);
    const password = `${testPassword}2`;
    await seedApi(store, clock.now(), password, authFixture.passwordHasher);
    expect((await me()).status).toBe(401);
    expect((await login()).status).toBe(401);
    expect((await login({ email: anaEmail, password })).status).toBe(200);
  });

  it('revoga o token no logout e expira o cookie com os mesmos atributos', async () => {
    const { app, login } = setup();
    const { cookie } = readSessionCookie(await login());

    const response = await app.request('/auth/logout', {
      method: 'POST',
      headers: { Origin: origin, Cookie: cookie },
    });
    expect(response.status).toBe(204);
    expect(response.headers.get('Set-Cookie')).toBe(clearedSessionCookie);
    expect((await app.request('/auth/me', { headers: { Cookie: cookie } })).status).toBe(401);

    const repeated = await app.request('/auth/logout', {
      method: 'POST',
      headers: { Origin: origin, Cookie: cookie },
    });
    expect(repeated.status).toBe(204);
    expect(repeated.headers.get('Set-Cookie')).toBe(clearedSessionCookie);
  });

  it('limpa o cookie no logout sem sessão', async () => {
    const { app } = setup();
    const response = await app.request('/auth/logout', {
      method: 'POST',
      headers: { Origin: origin },
    });

    expect(response.status).toBe(204);
    expect(response.headers.get('Set-Cookie')).toBe(clearedSessionCookie);
  });

  it('limpa o cookie e apaga a sessão expirada no logout', async () => {
    const { app, clock, login, store } = setup();
    const { cookie, token } = readSessionCookie(await login());
    const beforeExpiry = clock.now();
    const tokenHash = createHash('sha256').update(token).digest('hex');
    clock.set(new Date('2026-12-10T00:00:00Z'));

    const response = await app.request('/auth/logout', {
      method: 'POST',
      headers: { Origin: origin, Cookie: cookie },
    });

    expect(response.status).toBe(204);
    expect(response.headers.get('Set-Cookie')).toBe(clearedSessionCookie);
    expect(await store.sessions.findValid(tokenHash, beforeExpiry)).toBeUndefined();
  });

  it('recusa logout de outra origem e preserva a sessão', async () => {
    const { app, login } = setup();
    const { cookie } = readSessionCookie(await login());

    const response = await app.request('/auth/logout', {
      method: 'POST',
      headers: { Origin: 'https://outra-origem.example.com', Cookie: cookie },
    });

    expect(response.status).toBe(403);
    expect(response.headers.get('Set-Cookie')).toBeNull();
    expect((await app.request('/auth/me', { headers: { Cookie: cookie } })).status).toBe(200);
  });

  it('troca o token no login e revoga a sessão anterior', async () => {
    const { app, login } = setup();
    const previous = readSessionCookie(await login());
    const current = readSessionCookie(await login(undefined, { Cookie: previous.cookie }));

    expect(current.token).not.toBe(previous.token);
    expect((await app.request('/auth/me', { headers: { Cookie: previous.cookie } })).status).toBe(
      401,
    );
    expect((await app.request('/auth/me', { headers: { Cookie: current.cookie } })).status).toBe(
      200,
    );
  });

  it('preserva a sessão anterior quando a tentativa de rotação é rejeitada', async () => {
    const { app, login } = setup();
    const { cookie } = readSessionCookie(await login());

    const rejected = await login(
      { email: 'desconhecido@example.com', password: testPassword },
      { Cookie: cookie },
    );

    expect(rejected.status).toBe(401);
    expect((await app.request('/auth/me', { headers: { Cookie: cookie } })).status).toBe(200);
  });

  it('conta o login como bem-sucedido apenas depois de concluir a rotação', async () => {
    const { app, store, login, metrics } = setup();
    const { cookie } = readSessionCookie(await login());
    const run = store.run.bind(store);
    vi.spyOn(store, 'run').mockImplementationOnce((work) =>
      run(async (transaction) => {
        await work(transaction);
        throw new Error('Falha na transação');
      }),
    );

    const failed = await login(undefined, { Cookie: cookie });

    expect(failed.status).toBe(500);
    expect(failed.headers.get('Set-Cookie')).toBeNull();
    expect((await app.request('/auth/me', { headers: { Cookie: cookie } })).status).toBe(200);
    expect(metrics.calls.filter(({ method }) => method === 'increment')).toEqual([
      { method: 'increment', name: 'nexo_logins_total', labels: { result: 'success' } },
    ]);
  });

  it('limita a décima primeira tentativa por IP e informa quando tentar novamente', async () => {
    const { clock, login, metrics } = setup();
    const credentials = { email: 'desconhecido@example.com', password: testPassword };
    for (let attempt = 0; attempt < 10; attempt++) {
      expect(
        (await login({ ...credentials, email: `conta${String(attempt)}@example.com` })).status,
      ).toBe(401);
    }

    const limited = await login(credentials);
    expect(limited.status).toBe(429);
    expect(limited.headers.get('Retry-After')).toBe('60');
    expect(ErrorResponseSchema.parse(await limited.json()).error.code).toBe('RATE_LIMITED');
    expect(metrics.calls).toContainEqual({
      method: 'increment',
      name: 'nexo_rate_limited_total',
      labels: { scope: 'login' },
    });

    expect((await login(credentials, { 'X-Forwarded-For': '192.0.2.2' })).status).toBe(401);
    clock.set(new Date('2026-12-09T12:01:00Z'));
    expect((await login(credentials)).status).toBe(401);
  });

  it('recusa outra origem antes de processar as credenciais', async () => {
    const { login, metrics, store } = setup();
    const run = vi.spyOn(store, 'run');
    const response = await login(undefined, { Origin: 'https://outra-origem.example.com' });

    expect(response.status).toBe(403);
    expect(ErrorResponseSchema.parse(await response.json()).error.code).toBe('FORBIDDEN');
    expect(response.headers.get('Set-Cookie')).toBeNull();
    expect(run).not.toHaveBeenCalled();
    expect(metrics.calls).toEqual([]);
  });

  it('responde 401 quando requireRole não encontra usuário no contexto', async () => {
    const { app } = setup();
    app.get('/teste/analistas', requireRole(UserRole.ANALYST), (context) =>
      context.body(null, 204),
    );

    const response = await app.request('/teste/analistas');

    expect(response.status).toBe(401);
    expect(ErrorResponseSchema.parse(await response.json()).error.code).toBe('UNAUTHORIZED');
  });

  it('autoriza somente quem tem a função exigida pela rota', async () => {
    const { app, store, clock, login } = setup();
    app.get(
      '/teste/analistas',
      session({ users: store.users, sessions: store.sessions, clock }),
      requireRole(UserRole.ANALYST),
      (context) => context.body(null, 204),
    );

    const { cookie } = readSessionCookie(await login());
    const denied = await app.request('/teste/analistas', { headers: { Cookie: cookie } });
    expect(denied.status).toBe(403);
    expect(ErrorResponseSchema.parse(await denied.json()).error.code).toBe('FORBIDDEN');

    const analyst = SEED_USERS.find(({ role }) => role === UserRole.ANALYST);
    if (analyst === undefined) {
      throw new Error('Analista ausente no seed');
    }
    const approved = readSessionCookie(
      await login({ email: analyst.email, password: testPassword }),
    );
    expect(
      (await app.request('/teste/analistas', { headers: { Cookie: approved.cookie } })).status,
    ).toBe(204);
  });

  it('registra o identificador da sessão autenticada sem vazar credenciais ou dados pessoais', async () => {
    const { app, logs, login } = setup();
    const { token, cookie } = readSessionCookie(await login());
    const response = await app.request('/auth/me', { headers: { Cookie: cookie } });

    expect(logs).toHaveLength(2);
    const durationMs: unknown = expect.any(Number);
    expect(logs.map((line): unknown => JSON.parse(line))[1]).toEqual({
      level: 30,
      requestId: response.headers.get(REQUEST_ID_HEADER),
      userId: ana.id,
      method: 'GET',
      path: '/auth/me',
      status: 200,
      durationMs,
    });
    expect(logs.join('')).not.toContain(token);
    expect(logs.join('')).not.toContain(testPasswordHash);
    expect(logs.join('')).not.toContain(anaEmail);
    expect(logs.join('')).not.toContain(testPassword);
    expect(logs.join('')).not.toContain(ana.name);
  });
});
