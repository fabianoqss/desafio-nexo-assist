import { ErrorCode } from '@nexo/contracts';
import { ConversationAction, MessageAuthor, nextConversationStatus } from '@nexo/domain';
import { ConflictError, NotFoundError } from '@nexo/server-kit';
import type { AuthenticatedUser } from '../../auth/authenticated-user.ts';
import type { Clock } from '../../ports/clock.ts';
import type { ConversationEventBus } from '../../ports/conversation-event-bus.ts';
import type { Metrics } from '../../ports/metrics.ts';
import type { UnitOfWork } from '../../ports/unit-of-work.ts';
import {
  type ConsoleConversationDetail,
  readConsoleConversationDetail,
} from '../../views/console-conversation-view.ts';

interface ReturnConversationDependencies {
  unitOfWork: UnitOfWork;
  clock: Clock;
  metrics: Metrics;
  eventBus: ConversationEventBus;
}

export async function returnConversation(
  { unitOfWork, clock, metrics, eventBus }: ReturnConversationDependencies,
  analyst: AuthenticatedUser,
  id: string,
): Promise<ConsoleConversationDetail> {
  const view = await unitOfWork.run(async (store) => {
    const conversation = await store.conversations.findByIdForUpdate(id);
    if (!conversation) {
      throw new NotFoundError('Conversa não encontrada');
    }
    const { assignedAnalystId, ...unassigned } = conversation;
    const status = nextConversationStatus(conversation.status, ConversationAction.RETURN_TO_AGENT);
    if (status === undefined || assignedAnalystId !== analyst.id) {
      throw new ConflictError(
        ErrorCode.CONVERSATION_STATE_CONFLICT,
        'A conversa não pode ser devolvida',
      );
    }

    const now = clock.now();
    const updated = { ...unassigned, status, lastMessageAt: now };
    await store.conversations.update(updated);
    await store.messages.append({
      conversationId: id,
      author: MessageAuthor.SYSTEM,
      content: 'Conversa devolvida ao assistente.',
      createdAt: now,
    });
    return readConsoleConversationDetail(store, updated, now);
  });

  eventBus.publish({ type: 'status', conversationId: id, status: view.status });
  metrics.increment('nexo_messages_total', { author: MessageAuthor.SYSTEM });
  return view;
}
