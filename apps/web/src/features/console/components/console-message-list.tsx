import type { MessageResponse } from '@nexo/contracts';
import { MessageBubble } from '../../../shared/chat/message-bubble.tsx';
import type { MessagePresentationMeta } from '../../../shared/chat/message-types.ts';

interface ConsoleMessageListProps {
  messages: readonly MessageResponse[];
  assignedAnalystName?: string | undefined;
  analystDepartment?: string | undefined;
  messageMeta?: Readonly<Record<string, MessagePresentationMeta>> | undefined;
}

export function ConsoleMessageList({
  messages,
  assignedAnalystName,
  analystDepartment,
  messageMeta,
}: ConsoleMessageListProps) {
  return (
    <div
      role="log"
      aria-label="Mensagens da conversa"
      aria-live="polite"
      className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-5 sm:px-8"
    >
      <div className="mx-auto mt-auto flex w-full max-w-[780px] flex-col gap-4">
        {messages.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface px-6 py-8 text-center">
            <p className="text-[14.5px] font-semibold text-ink">Nenhuma mensagem registrada</p>
            <p className="mt-1 text-[13px] text-muted">
              O histórico da conversa aparecerá aqui assim que houver interações.
            </p>
          </div>
        ) : (
          messages.map((message) => (
            <MessageBubble
              key={message.id}
              message={message}
              perspective="analyst"
              analystName={assignedAnalystName}
              analystDepartment={analystDepartment}
              meta={messageMeta?.[message.id]}
            />
          ))
        )}
      </div>
    </div>
  );
}
