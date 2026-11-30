import { ErrorCode } from '@nexo/contracts';
import { ConversationAction, ConversationStatus, nextConversationStatus } from '@nexo/domain';
import { ConflictError, NotFoundError } from '@nexo/server-kit';
import type { AuthenticatedUser } from '../../auth/authenticated-user.ts';
import type { Clock } from '../../ports/clock.ts';
import type { ConversationEventBus } from '../../ports/conversation-event-bus.ts';
import type { UnitOfWork } from '../../ports/unit-of-work.ts';
import {
  type ConsoleConversationDetail,
  readConsoleConversationDetail,
} from '../../views/console-conversation-view.ts';

interface CloseConversationDependencies {
  unitOfWork: UnitOfWork;
  clock: Clock;
  eventBus: ConversationEventBus;
}

export async function closeConversation(
  { unitOfWork, clock, eventBus }: CloseConversationDependencies,
  analyst: AuthenticatedUser,
  id: string,
): Promise<ConsoleConversationDetail> {
  const view = await unitOfWork.run(async (store) => {
    const conversation = await store.conversations.findByIdForUpdate(id);
    if (!conversation) {
      throw new NotFoundError('Conversa não encontrada');
    }
    const { assignedAnalystId } = conversation;
    const status = nextConversationStatus(conversation.status, ConversationAction.CLOSE);
    if (
      status === undefined ||
      (conversation.status === ConversationStatus.WITH_ANALYST && assignedAnalystId !== analyst.id)
    ) {
      throw new ConflictError(
        ErrorCode.CONVERSATION_STATE_CONFLICT,
        'A conversa não pode ser encerrada',
      );
    }

    const now = clock.now();
    const updated = { ...conversation, status, closedAt: now };
    await store.conversations.update(updated);
    return readConsoleConversationDetail(store, updated, now);
  });

  eventBus.publish({
    type: 'status',
    conversationId: id,
    status: view.status,
    ...(view.assignedAnalystId === undefined ? {} : { assignedAnalystId: view.assignedAnalystId }),
  });
  return view;
}
