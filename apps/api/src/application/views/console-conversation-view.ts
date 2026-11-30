import type { ConsoleConversationResponse, MessageResponse } from '@nexo/contracts';
import { isHandoffOverdue } from '@nexo/domain';
import type { Conversation } from '../model/conversation.ts';
import type { Message } from '../model/message.ts';
import type { User } from '../model/user.ts';
import type { ApiStore } from '../ports/unit-of-work.ts';
import { MESSAGE_HISTORY_LIMIT } from './conversation-view.ts';
import { toMessageView } from './message-view.ts';

export type ConsoleConversationView = ConsoleConversationResponse;

export interface ConsoleConversationDetail extends ConsoleConversationView {
  messages: MessageResponse[];
}

export function toConsoleConversationView(
  { id, status, assignedAnalystId, handoff, lastMessageAt }: Conversation,
  { id: employeeId, name, department }: User,
  lastMessage: Message | undefined,
  now: Date,
): ConsoleConversationView {
  return {
    id,
    status,
    employee: { id: employeeId, name, department },
    ...(assignedAnalystId === undefined ? {} : { assignedAnalystId }),
    ...(handoff === undefined
      ? {}
      : {
          handoff: {
            ...handoff,
            requestedAt: handoff.requestedAt.toISOString(),
            dueAt: handoff.dueAt.toISOString(),
            overdue: isHandoffOverdue({ status, handoffDueAt: handoff.dueAt }, now),
          },
        }),
    lastMessageAt: lastMessageAt.toISOString(),
    lastMessagePreview: lastMessage?.content.slice(0, 120).replace(/[\uD800-\uDBFF]$/u, '') ?? '',
  };
}

export async function readConsoleConversationDetail(
  { users, messages }: ApiStore,
  conversation: Conversation,
  now: Date,
): Promise<ConsoleConversationDetail> {
  const employee = await users.findById(conversation.employeeId);
  if (!employee) {
    throw new Error('Funcionário associado à conversa não encontrado');
  }
  const history = await messages.listByConversation(conversation.id, MESSAGE_HISTORY_LIMIT);
  return {
    ...toConsoleConversationView(conversation, employee, history.at(-1), now),
    messages: history.map(toMessageView),
  };
}
