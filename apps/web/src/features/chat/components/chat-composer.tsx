import { ArrowUp, Headset } from 'lucide-react';
import { useId, useState, type KeyboardEvent, type SubmitEvent } from 'react';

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
  const inputId = useId();
  const [text, setText] = useState('');
  const trimmedText = text.trim();
  const isAtLimit = employeeMessageCount >= maxEmployeeMessages;

  function submitMessage() {
    if (disabled || trimmedText.length === 0) {
      return;
    }
    onSend(trimmedText);
    setText('');
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    submitMessage();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submitMessage();
    }
  }

  return (
    <div className="shrink-0 px-4 pt-2.5 pb-[18px] sm:px-8">
      <div className="mx-auto flex w-full max-w-[808px] flex-col gap-1.5">
        <form onSubmit={handleSubmit}>
          <label htmlFor={inputId} className="sr-only">
            Mensagem para o atendimento
          </label>
          <div
            className={`flex min-h-12 items-center gap-2 rounded-xl border p-1.5 pl-4 transition ${
              disabled
                ? 'border-line bg-subtle opacity-75'
                : 'border-field bg-surface focus-within:border-brand focus-within:ring-[0.5px] focus-within:ring-brand'
            }`}
          >
            <textarea
              id={inputId}
              name="message"
              rows={1}
              value={text}
              disabled={disabled}
              placeholder={disabled && disabledReason ? disabledReason : placeholder}
              onChange={(event) => {
                setText(event.target.value);
              }}
              onKeyDown={handleKeyDown}
              className="max-h-32 w-full min-w-0 resize-none bg-transparent py-1.5 text-[14.5px] leading-[21px] text-ink placeholder:text-muted focus:outline-none disabled:cursor-not-allowed"
            />
            <button
              type="submit"
              disabled={disabled || trimmedText.length === 0}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-brand px-3 text-[13.5px] font-semibold whitespace-nowrap text-white transition hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ArrowUp aria-hidden className="size-3.5 shrink-0" />
              <span>Enviar</span>
            </button>
          </div>
        </form>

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
      </div>
    </div>
  );
}
