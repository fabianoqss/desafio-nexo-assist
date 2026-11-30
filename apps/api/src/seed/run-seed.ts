import { describeError, readDatabaseUrl } from '@nexo/server-kit';
import { Argon2PasswordHasher } from '../adapters/crypto/argon2-password-hasher.ts';
import { createDatabase } from '../adapters/persistence/database.ts';
import { createDrizzleUnitOfWork } from '../adapters/persistence/drizzle-unit-of-work.ts';
import { seedApi, SeedPasswordError } from './seed.ts';

const { db, pool } = createDatabase(readDatabaseUrl(process.env));
try {
  await seedApi(
    createDrizzleUnitOfWork(db),
    new Date(),
    process.env.SEED_DEMO_PASSWORD,
    new Argon2PasswordHasher(),
  );
} catch (error) {
  console.error(error instanceof SeedPasswordError ? error.message : describeError(error));
  process.exitCode = 1;
} finally {
  await pool.end();
}
