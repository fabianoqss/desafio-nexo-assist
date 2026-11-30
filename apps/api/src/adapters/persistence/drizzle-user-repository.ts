import { eq, inArray, sql } from 'drizzle-orm';
import type { UserRepository } from '../../application/ports/user-repository.ts';
import type { DatabaseExecutor } from './database.ts';
import { users } from './schema.ts';

const profile = {
  id: users.id,
  name: users.name,
  email: users.email,
  role: users.role,
  department: users.department,
};

export function createDrizzleUserRepository(db: DatabaseExecutor): UserRepository {
  return {
    async findCredentialsByEmail(email) {
      const [row] = await db
        .select({ user: profile, passwordHash: users.passwordHash })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
      return row;
    },
    async findByEmail(email) {
      const [row] = await db.select(profile).from(users).where(eq(users.email, email)).limit(1);
      return row;
    },
    async findById(id) {
      const [row] = await db.select(profile).from(users).where(eq(users.id, id)).limit(1);
      return row;
    },
    async findManyByIds(ids) {
      return db.select(profile).from(users).where(inArray(users.id, ids));
    },
    async upsertMany(entries) {
      if (entries.length === 0) {
        return;
      }
      await db
        .insert(users)
        .values([...entries])
        .onConflictDoUpdate({
          target: users.id,
          set: {
            passwordHash: sql`coalesce(excluded.password_hash, ${users.passwordHash})`,
            name: sql`excluded.name`,
            email: sql`excluded.email`,
            department: sql`excluded.department`,
            role: sql`excluded.role`,
          },
        });
    },
  };
}
