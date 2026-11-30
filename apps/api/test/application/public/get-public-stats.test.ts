import { randomUUID } from 'node:crypto';
import { ConversationStatus } from '@nexo/domain';
import { SEED_USERS } from '@nexo/seed-data';
import { describe, expect, it, vi } from 'vitest';
import type { Conversation } from '../../../src/application/model/conversation.ts';
import { createPublicStatsService } from '../../../src/application/use-cases/public/get-public-stats.ts';
import { FixedClock } from '../../support/fixed-clock.ts';
import { InMemoryApiStore } from '../../support/in-memory-api-store.ts';

const now = new Date('2026-12-09T12:00:00Z');
const windowStart = new Date('2026-11-09T12:00:00Z');
const [ana] = SEED_USERS;

function setup() {
  const { conversations } = new InMemoryApiStore();
  const clock = new FixedClock(now);
  const statsSince = vi.spyOn(conversations, 'statsSince');
  const service = createPublicStatsService({ conversations, clock, cacheTtlMs: 60_000 });
  return { conversations, clock, statsSince, service };
}

function conversation(overrides: Partial<Conversation> = {}): Conversation {
  return {
    id: randomUUID(),
    employeeId: ana.id,
    status: ConversationStatus.CLOSED,
    employeeMessageCount: 0,
    createdAt: windowStart,
    lastMessageAt: now,
    closedAt: now,
    ...overrides,
  };
}

describe('estatísticas públicas', () => {
  it('agrega os últimos 30 dias e arredonda a espera média em minutos', async () => {
    const { conversations, service } = setup();
    for (let index = 0; index < 3; index++) {
      await conversations.insert(conversation());
    }
    await conversations.insert(
      conversation({
        handoff: {
          reason: 'EMPLOYEE_REQUEST',
          summary: 'Resumo privado',
          priority: 'MEDIUM',
          requestedAt: new Date('2026-12-09T11:58:44Z'),
          dueAt: now,
        },
        assumedAt: now,
      }),
    );
    await conversations.insert({
      id: randomUUID(),
      employeeId: ana.id,
      status: ConversationStatus.WITH_AGENT,
      employeeMessageCount: 0,
      createdAt: windowStart,
      lastMessageAt: now,
    });
    await conversations.insert(conversation({ createdAt: new Date('2026-10-30T12:00:00Z') }));

    expect(await service.get()).toStrictEqual({
      conversationsLast30Days: 5,
      resolvedWithoutHandoffRate: 0.75,
      averageHandoffWaitMinutes: 1.3,
      generatedAt: '2026-12-09T12:00:00.000Z',
    });
  });

  it('retorna taxa zero e espera nula quando não há conversas', async () => {
    const { service } = setup();

    expect(await service.get()).toStrictEqual({
      conversationsLast30Days: 0,
      resolvedWithoutHandoffRate: 0,
      averageHandoffWaitMinutes: null,
      generatedAt: '2026-12-09T12:00:00.000Z',
    });
  });

  it('compartilha a consulta em andamento e renova o cache após 60 segundos', async () => {
    const { clock, statsSince, service } = setup();

    const [first, concurrent] = await Promise.all([service.get(), service.get()]);
    clock.set(new Date('2026-12-09T12:00:59Z'));
    expect(concurrent).toStrictEqual(first);
    expect(await service.get()).toStrictEqual(first);
    expect(statsSince).toHaveBeenCalledExactlyOnceWith(windowStart);

    clock.set(new Date('2026-12-09T12:01:01Z'));
    expect((await service.get()).generatedAt).toBe('2026-12-09T12:01:01.000Z');
    expect(statsSince).toHaveBeenCalledTimes(2);
  });

  it('permite nova consulta após uma falha compartilhada', async () => {
    const { statsSince, service } = setup();
    const error = new Error('Banco indisponível');
    statsSince.mockRejectedValueOnce(error);

    expect(await Promise.allSettled([service.get(), service.get()])).toStrictEqual([
      { status: 'rejected', reason: error },
      { status: 'rejected', reason: error },
    ]);
    await expect(service.get()).resolves.toMatchObject({ conversationsLast30Days: 0 });
    expect(statsSince).toHaveBeenCalledTimes(2);
  });
});
