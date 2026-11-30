import { ErrorCode } from '@nexo/contracts';
import {
  ConversationAction,
  ConversationStatus,
  DraftStatus,
  nextConversationStatus,
} from '@nexo/domain';
import { ConflictError, NotFoundError } from '@nexo/server-kit';
import type { AuthenticatedUser } from '../../auth/authenticated-user.ts';
import type { Draft } from '../../model/draft.ts';
import type { Clock } from '../../ports/clock.ts';
import type { ConversationEventBus } from '../../ports/conversation-event-bus.ts';
import type { Metrics } from '../../ports/metrics.ts';
import type { UnitOfWork } from '../../ports/unit-of-work.ts';
import { toDraftView } from '../../views/conversation-view.ts';
import {
  type ConsoleConversationDetail,
  readConsoleConversationDetail,
} from '../../views/console-conversation-view.ts';

interface CloseConversationDependencies {
  unitOfWork: UnitOfWork;
  clock: Clock;
  metrics: Metrics;
  eventBus: ConversationEventBus;
}

export async function closeConversation(
  { unitOfWork, clock, metrics, eventBus }: CloseConversationDependencies,
  analyst: AuthenticatedUser,
  id: string,
): Promise<ConsoleConversationDetail> {
  const { view, cancelledDrafts } = await unitOfWork.run(async (store) => {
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

    const pending = await store.drafts.listPendingForUpdate(id);
    const cancelled = pending.map((draft): Draft => ({
      ...draft,
      status: DraftStatus.CANCELLED,
      decidedAt: now,
    }));
    for (const draft of cancelled) {
      await store.drafts.update(draft);
    }

    return {
      view: await readConsoleConversationDetail(store, updated, now),
      cancelledDrafts: cancelled,
    };
  });

  for (const draft of cancelledDrafts) {
    eventBus.publish({ type: 'draft', conversationId: id, draft: toDraftView(draft) });
    metrics.increment('nexo_drafts_total', {
      kind: draft.payload.kind,
      outcome: 'cancelled_on_close',
    });
  }
  eventBus.publish({
    type: 'status',
    conversationId: id,
    status: view.status,
    ...(view.assignedAnalystId === undefined ? {} : { assignedAnalystId: view.assignedAnalystId }),
  });
  return view;
}
