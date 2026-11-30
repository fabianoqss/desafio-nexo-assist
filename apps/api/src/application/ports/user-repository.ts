import type { User, UserCredentials } from '../model/user.ts';

export interface UserRepository {
  findCredentialsByEmail(email: string): Promise<UserCredentials | undefined>;
  findByEmail(email: string): Promise<User | undefined>;
  findById(id: string): Promise<User | undefined>;
  findManyByIds(ids: readonly string[]): Promise<User[]>;
  upsertMany(users: readonly (User & { passwordHash?: string })[]): Promise<void>;
}
