import type { TicketResponse } from '@nexo/contracts';
import { UserRole } from '@nexo/domain';
import { NotFoundError } from '@nexo/server-kit';
import type { AuthenticatedUser } from '../../auth/authenticated-user.ts';
import type { TicketGateway } from '../../ports/ticket-gateway.ts';
import type { UserRepository } from '../../ports/user-repository.ts';

interface ListEmployeeTicketsDependencies {
  users: UserRepository;
  ticketGateway: TicketGateway;
}

export async function listEmployeeTickets(
  { users, ticketGateway }: ListEmployeeTicketsDependencies,
  analyst: AuthenticatedUser,
  employeeId: string,
): Promise<TicketResponse[]> {
  const employee = await users.findById(employeeId);
  if (employee?.role !== UserRole.EMPLOYEE) {
    throw new NotFoundError('Funcionário não encontrado');
  }
  return ticketGateway.list(
    { id: analyst.id, role: UserRole.ANALYST },
    { requesterId: employeeId, limit: 50 },
  );
}
