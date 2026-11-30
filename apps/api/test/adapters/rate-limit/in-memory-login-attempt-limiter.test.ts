import { describe, expect, it } from 'vitest';
import { createInMemoryLoginAttemptLimiter } from '../../../src/adapters/rate-limit/in-memory-login-attempt-limiter.ts';
import type { LoginAttemptLimiter } from '../../../src/application/ports/login-attempt-limiter.ts';

const start = new Date(0);
const nextWindow = new Date(900_000);

function reserve(limiter: LoginAttemptLimiter, email: string, now = start) {
  const attempt = limiter.begin(email, now);
  if (attempt.blocked) throw new Error('Reserva recusada');
  return attempt;
}

describe('limite de tentativas de login', () => {
  it('limita verificações globais e devolve a vaga assim que uma verificação termina', () => {
    const limiter = createInMemoryLoginAttemptLimiter({ maxInFlight: 2 });
    const first = reserve(limiter, 'a');
    const second = reserve(limiter, 'b');
    expect(limiter.begin('c', start)).toEqual({ blocked: true, retryAfterSeconds: 1 });
    first.succeed();
    reserve(limiter, 'c').fail(start);
    second.fail(start);
    reserve(limiter, 'd').succeed();
  });

  it('preserva a conta com quatro falhas quando há outra com menos falhas', () => {
    const limiter = createInMemoryLoginAttemptLimiter({ maxEmails: 2 });
    for (let i = 0; i < 4; i++) reserve(limiter, 'a').fail(start);
    reserve(limiter, 'b').fail(start);
    reserve(limiter, 'c').fail(start);
    reserve(limiter, 'a').fail(start);
    expect(limiter.begin('a', start)).toEqual({ blocked: true, retryAfterSeconds: 900 });
  });

  it('descarta janelas expiradas antes de escolher uma conta ativa para remoção', () => {
    const limiter = createInMemoryLoginAttemptLimiter({ maxEmails: 2 });
    const later = new Date(10_000);
    for (let i = 0; i < 5; i++) reserve(limiter, 'antiga').fail(start);
    for (let i = 0; i < 4; i++) reserve(limiter, 'ativa', later).fail(later);
    reserve(limiter, 'nova', nextWindow).fail(nextWindow);
    reserve(limiter, 'ativa', nextWindow).fail(nextWindow);
    expect(limiter.begin('ativa', nextWindow)).toEqual({ blocked: true, retryAfterSeconds: 10 });
  });

  it('mantém a reserva através da expiração e só recusa por capacidade enquanto ela está em uso', () => {
    const limiter = createInMemoryLoginAttemptLimiter({ maxEmails: 1 });
    reserve(limiter, 'a').fail(start);
    const pending = reserve(limiter, 'a');
    expect(limiter.begin('b', nextWindow)).toEqual({ blocked: true, retryAfterSeconds: 1 });
    for (let i = 0; i < 4; i++) reserve(limiter, 'a', nextWindow).fail(nextWindow);
    expect(limiter.begin('a', nextWindow).blocked).toBe(true);
    pending.fail(nextWindow);
    expect(limiter.begin('a', nextWindow)).toEqual({ blocked: true, retryAfterSeconds: 900 });
    reserve(limiter, 'b', nextWindow).fail(nextWindow);
  });
});
