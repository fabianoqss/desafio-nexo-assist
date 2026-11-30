import type { UserRole } from '@nexo/domain';

export interface User {
  id: string;
  name: string;
  email: string;
  department: string;
  role: UserRole;
}

export interface UserCredentials {
  user: User;
  passwordHash: string | null;
}
