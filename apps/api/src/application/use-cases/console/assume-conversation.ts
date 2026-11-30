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

interface AssumeConversationDependencies {
  unitOfWork: UnitOfWork;
  clock: Clock;
  metrics: Metrics;
  eventBus: ConversationEventBus;
}

export async function assumeConversation(
  { unitOfWork, clock, metrics, eventBus }: AssumeConversationDependencies,
  analyst: AuthenticatedUser,
  id: string,
): Promise<ConsoleConversationDetail> {
  const { view, assumedAt, requestedAt } = await unitOfWork.run(async (store) => {
    const conversation = await store.conversations.findByIdForUpdate(id);
    if (!conversation) {
      throw new NotFoundError('Conversa não encontrada');
    }
    const status = nextConversationStatus(conversation.status, ConversationAction.ASSUME);
    if (status === undefined) {
      throw new ConflictError(
        ErrorCode.CONVERSATION_STATE_CONFLICT,
        'A conversa não pode ser assumida',
      );
    }

    const now = clock.now();
    const updated = {
      ...conversation,
      status,
      assignedAnalystId: analyst.id,
      assumedAt: now,
      lastMessageAt: now,
    };
    await store.conversations.update(updated);
    await store.messages.append({
      conversationId: id,
      author: MessageAuthor.SYSTEM,
      content: `${analyst.name} assumiu a conversa.`,
      createdAt: now,
    });
    const view = await readConsoleConversationDetail(store, updated, now);
    return { view, assumedAt: now, requestedAt: conversation.handoff?.requestedAt };
  });

  eventBus.publish({
    type: 'status',
    conversationId: id,
    status: view.status,
    assignedAnalystId: analyst.id,
  });
  metrics.increment('nexo_messages_total', { author: MessageAuthor.SYSTEM });
  if (requestedAt !== undefined) {
    metrics.observe(
      'nexo_handoff_wait_seconds',
      (assumedAt.getTime() - requestedAt.getTime()) / 1_000,
    );
  }
  return view;
}
