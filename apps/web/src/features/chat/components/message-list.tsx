import type { DraftResponse, MessageResponse } from '@nexo/contracts';
import { MessageBubble } from '../../../shared/chat/message-bubble.tsx';
import type { MessagePresentationMeta } from '../../../shared/chat/message-types.ts';
import { DraftCard } from './draft-card.tsx';

interface MessageListProps {
  messages: readonly MessageResponse[];
  drafts: readonly DraftResponse[];
  assignedAnalystName?: string | undefined;
  messageMeta?: Readonly<Record<string, MessagePresentationMeta>> | undefined;
  onConfirmDraft: (draftId: string) => void;
  onCancelDraft: (draftId: string) => void;
  onQuickReply?: ((reply: string) => void) | undefined;
}

type TimelineItem =
  | { kind: 'message'; key: string; timestamp: number; order: number; message: MessageResponse }
  | { kind: 'draft'; key: string; timestamp: number; order: number; draft: DraftResponse };

function buildTimeline(
  messages: readonly MessageResponse[],
  drafts: readonly DraftResponse[],
): TimelineItem[] {
  const items: TimelineItem[] = [
    ...messages.map((message, index) => ({
      kind: 'message' as const,
      key: `msg-${message.id}`,
      timestamp: Date.parse(message.createdAt) || 0,
      order: index,
      message,
    })),
    ...drafts.map((draft, index) => ({
      kind: 'draft' as const,
      key: `draft-${draft.id}`,
      timestamp: Date.parse(draft.createdAt) || 0,
      order: messages.length + index,
      draft,
    })),
  ];

  return items.sort((a, b) => {
    if (a.timestamp !== b.timestamp) {
      return a.timestamp - b.timestamp;
    }
    if (a.kind !== b.kind) {
      return a.kind === 'message' ? -1 : 1;
    }
    return a.order - b.order;
  });
}

export function MessageList({
  messages,
  drafts,
  assignedAnalystName,
  messageMeta,
  onConfirmDraft,
  onCancelDraft,
  onQuickReply,
}: MessageListProps) {
  const timeline = buildTimeline(messages, drafts);

  return (
    <div
      role="log"
      aria-label="Mensagens da conversa"
      aria-live="polite"
      className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-7 pb-2 sm:px-8"
    >
      <div className="mx-auto mt-auto flex w-full max-w-[808px] flex-col gap-5">
        {timeline.length === 0 ? (
          <div className="rounded-2xl border border-line bg-subtle/60 px-6 py-8 text-center">
            <p className="text-[15px] font-semibold text-ink">Como posso ajudar hoje?</p>
            <p className="mt-1 text-[13.5px] text-muted">
              Descreva seu problema de TI ou pergunte sobre seus chamados abertos.
            </p>
          </div>
        ) : (
          timeline.map((item) =>
            item.kind === 'message' ? (
              <MessageBubble
                key={item.key}
                message={item.message}
                analystName={assignedAnalystName}
                meta={messageMeta?.[item.message.id]}
                onQuickReply={onQuickReply}
              />
            ) : (
              <DraftCard
                key={item.key}
                draft={item.draft}
                onConfirmDraft={onConfirmDraft}
                onCancelDraft={onCancelDraft}
              />
            ),
          )
        )}
      </div>
    </div>
  );
}
