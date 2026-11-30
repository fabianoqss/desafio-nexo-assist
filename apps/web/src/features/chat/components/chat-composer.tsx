import { Headset } from 'lucide-react';
import { MessageComposer } from '../../../shared/chat/message-composer.tsx';

interface ChatComposerProps {
  disabled: boolean;
  disabledReason?: string | undefined;
  employeeMessageCount: number;
  maxEmployeeMessages: number;
  placeholder?: string | undefined;
  canRequestHandoff?: boolean | undefined;
  onSend: (content: string) => void;
  onRequestHandoff?: (() => void) | undefined;
}

export function ChatComposer({
  disabled,
  disabledReason,
  employeeMessageCount,
  maxEmployeeMessages,
  placeholder = 'Escreva para o Nexo…',
  canRequestHandoff = false,
  onSend,
  onRequestHandoff,
}: ChatComposerProps) {
  const isAtLimit = employeeMessageCount >= maxEmployeeMessages;

  return (
    <MessageComposer
      label="Mensagem para o atendimento"
      disabled={disabled}
      disabledReason={disabledReason}
      placeholder={placeholder}
      onSend={onSend}
      footerSlot={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            {canRequestHandoff && onRequestHandoff ? (
              <button
                type="button"
                onClick={onRequestHandoff}
                className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[12.5px] font-medium text-link transition hover:bg-link-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <Headset aria-hidden className="size-3.5 shrink-0" />
                <span>Falar com um analista</span>
              </button>
            ) : null}
          </div>
          <p
            className={`text-[12.5px] whitespace-nowrap ${
              isAtLimit ? 'font-medium text-warning-text' : 'text-muted'
            }`}
          >
            {employeeMessageCount}/{maxEmployeeMessages} mensagens nesta sessão
          </p>
        </div>
      }
    />
  );
}
