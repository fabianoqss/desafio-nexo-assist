import { type AnalystMessageRequest, ErrorCode, type MessageResponse } from '@nexo/contracts';
import { ConversationStatus, MessageAuthor } from '@nexo/domain';
import { ConflictError, NotFoundError } from '@nexo/server-kit';
import type { AuthenticatedUser } from '../../auth/authenticated-user.ts';
import type { Clock } from '../../ports/clock.ts';
import type { ConversationEventBus } from '../../ports/conversation-event-bus.ts';
import type { Metrics } from '../../ports/metrics.ts';
import type { UnitOfWork } from '../../ports/unit-of-work.ts';
import { toMessageView } from '../../views/message-view.ts';

interface PostAnalystMessageDependencies {
  unitOfWork: UnitOfWork;
  clock: Clock;
  metrics: Metrics;
  eventBus: ConversationEventBus;
}

export async function postAnalystMessage(
  { unitOfWork, clock, metrics, eventBus }: PostAnalystMessageDependencies,
  analyst: AuthenticatedUser,
  id: string,
  { content }: AnalystMessageRequest,
): Promise<MessageResponse> {
  const stored = await unitOfWork.run(async ({ conversations, messages }) => {
    const conversation = await conversations.findByIdForUpdate(id);
    if (!conversation) {
      throw new NotFoundError('Conversa não encontrada');
    }
    if (
      conversation.status !== ConversationStatus.WITH_ANALYST ||
      conversation.assignedAnalystId !== analyst.id
    ) {
      throw new ConflictError(
        ErrorCode.CONVERSATION_STATE_CONFLICT,
        'A conversa não está atribuída ao analista',
      );
    }

    const createdAt = clock.now();
    const message = await messages.append({
      conversationId: id,
      author: MessageAuthor.ANALYST,
      authorId: analyst.id,
      content,
      createdAt,
    });
    await conversations.update({ ...conversation, lastMessageAt: createdAt });
    return message;
  });

  const message = toMessageView(stored);
  eventBus.publish({ type: 'message', conversationId: id, message });
  metrics.increment('nexo_messages_total', { author: MessageAuthor.ANALYST });
  return message;
}
