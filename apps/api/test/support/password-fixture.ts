import { randomUUID } from 'node:crypto';
import { SEED_USERS } from '@nexo/seed-data';
import { Argon2PasswordHasher } from '../../src/adapters/crypto/argon2-password-hasher.ts';

export const testPassword = `Teste9!${randomUUID()}`;
const passwordHasher = new Argon2PasswordHasher();
export const authFixture = {
  passwordHasher,
  dummyPasswordHash: await passwordHasher.hash(randomUUID()),
};
export const testPasswordHash = await passwordHasher.hash(testPassword);
export const usersWithPasswords = SEED_USERS.map((user) => ({
  ...user,
  passwordHash: testPasswordHash,
}));
