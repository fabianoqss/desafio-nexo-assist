import { StrongPasswordSchema } from '@nexo/contracts';
import { SEED_USERS } from '@nexo/seed-data';
import type { User } from '../application/model/user.ts';
import type { PasswordHasher } from '../application/ports/password-hasher.ts';
import type { UnitOfWork } from '../application/ports/unit-of-work.ts';
import { buildSeedConversations } from './seed-conversations.ts';

export class SeedPasswordError extends Error {}

export async function seedApi(
  unitOfWork: UnitOfWork,
  now: Date,
  password: string | undefined,
  passwordHasher: PasswordHasher,
): Promise<void> {
  if (password?.startsWith('change-me')) {
    throw new SeedPasswordError(
      'SEED_DEMO_PASSWORD deve usar uma senha própria, sem o prefixo de exemplo.',
    );
  }
  const validated = StrongPasswordSchema.safeParse(password ?? '');
  if (!validated.success) {
    const rules = validated.error.issues.map(({ message }) => message);
    throw new SeedPasswordError(
      `SEED_DEMO_PASSWORD é obrigatória. Regras violadas: ${rules.join(', ')}`,
    );
  }

  const accounts: (User & { passwordHash: string })[] = [];
  for (const user of SEED_USERS) {
    accounts.push({ ...user, passwordHash: await passwordHasher.hash(validated.data) });
  }
  const entries = buildSeedConversations(now);

  await unitOfWork.run(async ({ users, sessions, conversations, messages }) => {
    await users.upsertMany(accounts);
    await sessions.deleteByUserIds(accounts.map(({ id }) => id));

    for (const entry of entries) {
      if (await conversations.findOpenByEmployee(entry.conversation.employeeId)) {
        continue;
      }

      await conversations.insert(entry.conversation);
      for (const message of entry.messages) {
        await messages.append(message);
      }
    }
  });
}
