import type { UserResponse } from '@nexo/contracts';

export const fixtureProfileEmployee: UserResponse = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Ana Souza',
  email: 'ana.souza@nexo.com.br',
  department: 'Financeiro',
  role: 'EMPLOYEE',
};

export const fixtureProfileAnalyst: UserResponse = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Rafael Lima',
  email: 'rafael.lima@nexo.com.br',
  department: 'Suporte N2',
  role: 'ANALYST',
};
