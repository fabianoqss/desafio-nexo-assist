import { ArrowUp } from 'lucide-react';
import { useId, useState, type KeyboardEvent, type ReactNode, type SubmitEvent } from 'react';

interface MessageComposerProps {
  label: string;
  disabled: boolean;
  disabledReason?: string | undefined;
  placeholder: string;
  onSend: (content: string) => void;
  footerSlot?: ReactNode;
  containerClassName?: string | undefined;
  innerClassName?: string | undefined;
}

export function MessageComposer({
  label,
  disabled,
  disabledReason,
  placeholder,
  onSend,
  footerSlot,
  containerClassName = 'shrink-0 px-4 pt-2.5 pb-[18px] sm:px-8',
  innerClassName = 'mx-auto flex w-full max-w-[808px] flex-col gap-1.5',
}: MessageComposerProps) {
  const inputId = useId();
  const [text, setText] = useState('');
  const trimmedText = text.trim();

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
    <div className={containerClassName}>
      <div className={innerClassName}>
        <form onSubmit={handleSubmit}>
          <label htmlFor={inputId} className="sr-only">
            {label}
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
        {footerSlot}
      </div>
    </div>
  );
}
