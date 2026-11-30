import type { ConsoleConversationsQuery } from '@nexo/contracts';
import type { AuthenticatedUser } from '../../auth/authenticated-user.ts';
import type { Clock } from '../../ports/clock.ts';
import type { UnitOfWork } from '../../ports/unit-of-work.ts';
import {
  type ConsoleConversationView,
  toConsoleConversationView,
} from '../../views/console-conversation-view.ts';

interface ListConsoleConversationsDependencies {
  unitOfWork: UnitOfWork;
  clock: Clock;
}

export function listConsoleConversations(
  { unitOfWork, clock }: ListConsoleConversationsDependencies,
  analyst: AuthenticatedUser,
  { filter }: ConsoleConversationsQuery,
): Promise<ConsoleConversationView[]> {
  return unitOfWork.run(async ({ conversations, users, messages }) => {
    const listed = await conversations.listForConsole(filter, analyst.id, 100);
    if (listed.length === 0) {
      return [];
    }

    const employeeIds = [...new Set(listed.map(({ employeeId }) => employeeId))];
    const employees = await users.findManyByIds(employeeIds);
    const byId = new Map(employees.map((employee) => [employee.id, employee]));
    const latest = await messages.lastByConversations(listed.map(({ id }) => id));
    const now = clock.now();
    return listed.map((conversation) => {
      const employee = byId.get(conversation.employeeId);
      if (!employee) {
        throw new Error('Funcionário associado à conversa não encontrado');
      }
      return toConsoleConversationView(conversation, employee, latest.get(conversation.id), now);
    });
  });
}
