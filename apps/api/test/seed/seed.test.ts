import { StrongPasswordSchema } from '@nexo/contracts';
import { inArray } from 'drizzle-orm';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { parseEnv } from 'node:util';
import { computeDueAt, Priority } from '@nexo/domain';
import { SEED_USERS } from '@nexo/seed-data';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDatabase } from '../../src/adapters/persistence/database.ts';
import { createDrizzleUnitOfWork } from '../../src/adapters/persistence/drizzle-unit-of-work.ts';
import { conversations, messages, users } from '../../src/adapters/persistence/schema.ts';
import type { UnitOfWork } from '../../src/application/ports/unit-of-work.ts';
import { seedApi } from '../../src/seed/seed.ts';
import { InMemoryApiStore } from '../support/in-memory-api-store.ts';
import { authFixture, testPassword } from '../support/password-fixture.ts';
import { startPostgres } from '../support/postgres-container.ts';

const now = new Date('2026-11-23T15:00:00Z');
const tomorrow = new Date('2026-11-24T15:00:00Z');
const [, bruno, carla] = SEED_USERS;
const requestedAt = new Date('2026-11-23T14:40:00Z');

async function expectSeed(unitOfWork: UnitOfWork) {
  await unitOfWork.run(async ({ users, conversations, messages }) => {
    const seededUsers = await users.findManyByIds(SEED_USERS.map(({ id }) => id));
    expect(seededUsers).toHaveLength(8);
    expect(seededUsers).toEqual(expect.arrayContaining([...SEED_USERS]));

    const credentials = await users.findCredentialsByEmail(bruno.email);
    expect(credentials?.user).toEqual(bruno);
    expect(credentials?.passwordHash).toMatch(/^\$argon2id\$/);
    expect(
      await authFixture.passwordHasher.verify(testPassword, credentials?.passwordHash ?? ''),
    ).toBe(true);
    const brunoConversation = await conversations.findOpenByEmployee(bruno.id);
    const carlaConversation = await conversations.findOpenByEmployee(carla.id);
    expect(brunoConversation).toMatchObject({
      status: 'WAITING_ANALYST',
      handoff: {
        reason: 'CRITICAL_CASE',
        summary: 'VPN caiu para o time comercial; INC-20320 crítico',
        priority: 'CRITICAL',
        requestedAt,
        dueAt: computeDueAt(Priority.CRITICAL, requestedAt),
      },
    });
    expect(carlaConversation).toMatchObject({ status: 'WITH_AGENT' });
    if (!brunoConversation || !carlaConversation) {
      throw new Error('Conversas de demonstração ausentes');
    }

    for (const [conversation, count] of [
      [brunoConversation, 3],
      [carlaConversation, 2],
    ] as const) {
      const history = await messages.listByConversation(conversation.id, 10);
      expect(history).toHaveLength(count);
      expect(history[0]?.createdAt).toEqual(conversation.createdAt);
      expect(history.at(-1)?.createdAt).toEqual(conversation.lastMessageAt);
      expect(history.filter(({ author }) => author === 'EMPLOYEE')).toHaveLength(
        conversation.employeeMessageCount,
      );
    }
  });
}

describe('seed da API em memória', () => {
  it.each([undefined, 'segredo'])('recusa configuração inválida antes de gravar', async (value) => {
    const store = new InMemoryApiStore();
    const result = seedApi(store, now, value, authFixture.passwordHasher);
    await expect(result).rejects.toThrow('SEED_DEMO_PASSWORD');
    if (value !== undefined) {
      await expect(result).rejects.toThrow(
        /PASSWORD_TOO_SHORT.*PASSWORD_MISSING_UPPERCASE.*PASSWORD_MISSING_DIGIT.*PASSWORD_MISSING_SPECIAL/,
      );
      await expect(result).rejects.not.toThrow(value);
    }
    expect(await store.users.findByEmail(bruno.email)).toBeUndefined();
  });

  it('o exemplo distribui uma senha que falha na política de composição', async () => {
    const example = await readFile(new URL('../../../../.env.example', import.meta.url), 'utf8');
    const password = parseEnv(example).SEED_DEMO_PASSWORD;
    expect(password).toBeTruthy();
    expect(StrongPasswordSchema.safeParse(password).success).toBe(false);
  });

  it('recusa o prefixo reservado mesmo em uma senha forte sem expor o valor', async () => {
    const value = `change-me${testPassword}`;
    const store = new InMemoryApiStore();
    const result = seedApi(store, now, value, authFixture.passwordHasher);
    await expect(result).rejects.toThrow(/SEED_DEMO_PASSWORD.*exemplo/);
    await expect(result).rejects.not.toThrow(value);
    expect(await store.users.findByEmail(bruno.email)).toBeUndefined();
  });

  it('restaura o cadastro dos usuários e preserva as conversas abertas e mensagens', async () => {
    const store = new InMemoryApiStore();
    await seedApi(store, now, testPassword, authFixture.passwordHasher);
    const first = await store.conversations.listForConsole('ALL', '', 10);
    await store.users.upsertMany([{ ...bruno, name: 'Nome alterado' }]);

    await seedApi(store, tomorrow, testPassword, authFixture.passwordHasher);

    expect(await store.conversations.listForConsole('ALL', '', 10)).toStrictEqual(first);
    await expectSeed(store);
  });
});

describe('seed da API com PostgreSQL', () => {
  let postgres: Awaited<ReturnType<typeof startPostgres>> | undefined;

  beforeAll(async () => {
    postgres = await startPostgres();
  }, 120_000);

  afterAll(async () => {
    await postgres?.stop();
  }, 120_000);

  it('preserva os dados e revoga somente as sessões dos usuários do seed na reexecução', async () => {
    if (!postgres) {
      throw new Error('PostgreSQL não inicializado');
    }

    const { db, pool } = createDatabase(postgres.url);
    const unitOfWork = createDrizzleUnitOfWork(db);
    try {
      await seedApi(unitOfWork, now, testPassword, authFixture.passwordHasher);
      const otherUser = { ...bruno, id: randomUUID(), email: 'externo@example.com' };
      const lifetime = { createdAt: now, expiresAt: new Date(tomorrow.getTime() + 60_000) };
      await unitOfWork.run(async ({ users, sessions }) => {
        await users.upsertMany([otherUser]);
        for (const user of [bruno, otherUser]) {
          await sessions.insert({ userId: user.id, tokenHash: user.id, ...lifetime });
        }
      });
      await seedApi(unitOfWork, tomorrow, testPassword, authFixture.passwordHasher);

      await unitOfWork.run(async ({ sessions }) => {
        expect(await sessions.findValid(bruno.id, tomorrow)).toBeUndefined();
        expect(await sessions.findValid(otherUser.id, tomorrow)).toBeDefined();
      });
      const rows = await db
        .select({ hash: users.passwordHash })
        .from(users)
        .where(
          inArray(
            users.id,
            SEED_USERS.map(({ id }) => id),
          ),
        );
      expect(rows).toHaveLength(8);
      expect(new Set(rows.map(({ hash }) => hash)).size).toBe(8);
      expect(rows.every(({ hash }) => hash?.startsWith('$argon2id$'))).toBe(true);
      expect(await db.$count(conversations)).toBe(2);
      expect(await db.$count(messages)).toBe(5);
      await expectSeed(unitOfWork);
    } finally {
      await pool.end();
    }
  });
});
