import type { MessageResponse } from '@nexo/contracts';
import { ArrowRightLeft, Check } from 'lucide-react';
import { formatShortTime } from '../chat-labels.ts';
import type { MessagePresentationMeta } from '../fixtures/chat-fixtures.ts';

interface MessageBubbleProps {
  message: MessageResponse;
  analystName?: string | undefined;
  meta?: MessagePresentationMeta | undefined;
  onQuickReply?: ((reply: string) => void) | undefined;
}

export function MessageBubble({ message, analystName, meta, onQuickReply }: MessageBubbleProps) {
  const timeLabel = formatShortTime(message.createdAt);

  if (message.author === 'EMPLOYEE') {
    return (
      <div className="flex w-full justify-end">
        <div className="max-w-[520px] rounded-[12px_12px_4px_12px] bg-navy px-4 py-[11px] text-white">
          <p className="text-[14.5px] leading-[21px] whitespace-pre-wrap">{message.content}</p>
          {timeLabel ? (
            <time dateTime={message.createdAt} className="sr-only">
              {timeLabel}
            </time>
          ) : null}
        </div>
      </div>
    );
  }

  if (message.author === 'SYSTEM') {
    return (
      <div className="flex w-full items-center gap-3 py-1">
        <span aria-hidden className="h-px flex-1 bg-line" />
        <div className="flex items-center gap-1.5 text-[12px] font-medium text-muted">
          <ArrowRightLeft aria-hidden className="size-3.5 shrink-0" />
          <span>
            {message.content}
            {timeLabel ? ` · ${timeLabel}` : ''}
          </span>
        </div>
        <span aria-hidden className="h-px flex-1 bg-line" />
      </div>
    );
  }

  if (message.author === 'ANALYST') {
    const senderName = analystName ?? 'Analista de suporte';

    return (
      <div className="flex w-full flex-col items-start gap-1.5">
        <div className="flex items-center gap-2">
          <span className="text-[12.5px] font-semibold text-ink">{senderName}</span>
          <span className="rounded-md bg-success-soft px-1.5 py-0.5 text-[11px] font-semibold text-success-text">
            Analista
          </span>
        </div>
        <div className="max-w-[600px] rounded-[4px_12px_12px_12px] border border-success/20 bg-analyst-surface px-4 py-3 text-ink shadow-[0_1px_2px_#1b24310a]">
          <p className="text-[14.5px] leading-[22px] whitespace-pre-wrap">{message.content}</p>
          {timeLabel ? (
            <div className="mt-1 flex justify-end">
              <time dateTime={message.createdAt} className="text-[11px] text-muted">
                {timeLabel}
              </time>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  const steps = meta?.steps ?? [];
  const quickReplies = meta?.quickReplies ?? [];

  return (
    <div className="flex w-full flex-col items-start gap-1.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-[12.5px] font-semibold whitespace-nowrap text-ink">Nexo Assist</span>
        {steps.map((step) => (
          <span
            key={step}
            className="inline-flex items-center gap-1 text-[12.5px] whitespace-nowrap text-muted"
          >
            <Check aria-hidden className="size-3 shrink-0" />
            {step}
          </span>
        ))}
      </div>

      <div className="flex w-full max-w-[600px] flex-col gap-3 rounded-[4px_12px_12px_12px] border border-line bg-surface px-4 py-3 text-ink">
        <p className="text-[14.5px] leading-[22px] whitespace-pre-wrap">{message.content}</p>

        {meta?.question ? (
          <p className="text-[14.5px] font-semibold text-ink">{meta.question}</p>
        ) : null}

        {quickReplies.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {quickReplies.map((reply) => {
              const isSelected = meta?.selectedReply === reply;
              return (
                <button
                  key={reply}
                  type="button"
                  onClick={() => {
                    onQuickReply?.(reply);
                  }}
                  className={`rounded-lg border px-3 py-[7px] text-[13.5px] font-medium whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                    isSelected
                      ? 'border-accent bg-link-soft text-link'
                      : 'border-line bg-surface text-ink hover:border-accent/60 hover:bg-subtle'
                  }`}
                >
                  {reply}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}
