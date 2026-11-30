import type { ConsoleConversationResponse } from '@nexo/contracts';
import { MessageComposer } from '../../../shared/chat/message-composer.tsx';

interface ConsoleReplyComposerProps {
  conversationId: string;
  status: ConsoleConversationResponse['status'];
  canReply: boolean;
  onReply: (conversationId: string, content: string) => void;
}

function getDisabledReason(status: ConsoleConversationResponse['status']): string {
  switch (status) {
    case 'WAITING_ANALYST':
      return 'Assuma o atendimento para responder';
    case 'WITH_ANALYST':
      return 'Conversa em atendimento por outro analista';
    case 'WITH_AGENT':
      return 'Conversa em atendimento com o assistente';
    case 'CLOSED':
      return 'Atendimento encerrado. Não é possível enviar mensagens.';
  }
}

export function ConsoleReplyComposer({
  conversationId,
  status,
  canReply,
  onReply,
}: ConsoleReplyComposerProps) {
  return (
    <MessageComposer
      label="Responder ao funcionário"
      disabled={!canReply}
      disabledReason={canReply ? undefined : getDisabledReason(status)}
      placeholder="Escreva sua resposta para o funcionário…"
      containerClassName="shrink-0 border-t border-line bg-surface px-4 py-3 sm:px-6"
      innerClassName="mx-auto flex w-full max-w-[780px] flex-col gap-1.5"
      onSend={(content) => {
        onReply(conversationId, content);
      }}
    />
  );
}
