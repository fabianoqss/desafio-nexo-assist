import type { MessageResponse } from '@nexo/contracts';
import {
  ArrowRightLeft,
  Check,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { formatShortTime } from './chat-labels.ts';
import type { MessagePresentationMeta } from './message-types.ts';

interface MessageBubbleProps {
  message: MessageResponse;
  perspective?: 'employee' | 'analyst' | undefined;
  analystName?: string | undefined;
  analystDepartment?: string | undefined;
  meta?: MessagePresentationMeta | undefined;
  onQuickReply?: ((reply: string) => void) | undefined;
}

export function MessageBubble({
  message,
  perspective = 'employee',
  analystName,
  analystDepartment,
  meta,
  onQuickReply,
}: MessageBubbleProps) {
  const [decisionOpen, setDecisionOpen] = useState(false);
  const timeLabel = formatShortTime(message.createdAt);
  const isAnalystView = perspective === 'analyst';

  if (message.author === 'EMPLOYEE') {
    if (isAnalystView) {
      return (
        <div className="flex w-full justify-start">
          <div className="max-w-[520px] rounded-[4px_12px_12px_12px] bg-surface px-3.5 py-2.5 text-ink shadow-[0_1px_2px_#1b243112]">
            <p className="text-[14.5px] leading-[21px] whitespace-pre-wrap">{message.content}</p>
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
    const badgeLabel = isAnalystView && analystDepartment ? analystDepartment : 'Analista';

    return (
      <div
        className={`flex w-full flex-col gap-1.5 ${isAnalystView ? 'items-end' : 'items-start'}`}
      >
        <div className="flex items-center gap-2 px-1">
          <span className="text-[12.5px] font-semibold text-ink">{senderName}</span>
          <span className="rounded-md bg-success-soft px-1.5 py-0.5 text-[11px] font-semibold text-success-text">
            {badgeLabel}
          </span>
        </div>
        <div
          className={`max-w-[600px] border border-success/20 bg-analyst-surface px-4 py-3 text-ink shadow-[0_1px_2px_#1b24310a] ${
            isAnalystView ? 'rounded-[12px_4px_12px_12px]' : 'rounded-[4px_12px_12px_12px]'
          }`}
        >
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
  const decision = meta?.decision;
  const confidencePercent = decision ? Math.round(decision.confidence * 100) : undefined;

  return (
    <div className={`flex w-full flex-col gap-1.5 ${isAnalystView ? 'items-end' : 'items-start'}`}>
      <div
        className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 ${isAnalystView ? 'justify-end px-1' : ''}`}
      >
        <span className="text-[12.5px] font-semibold whitespace-nowrap text-ink">Nexo Assist</span>
        {isAnalystView ? (
          <span className="rounded-md bg-link-soft px-1.5 py-0.5 text-[11px] font-semibold text-link">
            IA
          </span>
        ) : null}
        {steps.map((step) => (
          <span
            key={step}
            className="inline-flex items-center gap-1 text-[12px] whitespace-nowrap text-muted"
          >
            <Check aria-hidden className="size-3 shrink-0" />
            {step}
          </span>
        ))}
        {decision ? (
          <button
            type="button"
            aria-expanded={decisionOpen}
            onClick={() => {
              setDecisionOpen((open) => !open);
            }}
            className="inline-flex items-center gap-1 rounded-full bg-surface/90 px-2 py-0.5 text-[11.5px] font-medium text-link transition hover:bg-link-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <span>Confiança {confidencePercent}%</span>
            {decisionOpen ? (
              <ChevronUp aria-hidden className="size-3" />
            ) : (
              <ChevronDown aria-hidden className="size-3" />
            )}
          </button>
        ) : null}
      </div>

      <div
        className={`flex w-full max-w-[600px] flex-col gap-3 px-4 py-3 text-ink ${
          isAnalystView
            ? 'rounded-[12px_4px_12px_12px] bg-agent-surface shadow-[0_1px_2px_#1b243112]'
            : 'rounded-[4px_12px_12px_12px] border border-line bg-surface'
        }`}
      >
        <p className="text-[14.5px] leading-[22px] whitespace-pre-wrap">{message.content}</p>

        {isAnalystView && timeLabel ? (
          <div className="flex justify-end">
            <time dateTime={message.createdAt} className="text-[11px] text-muted">
              {timeLabel}
            </time>
          </div>
        ) : null}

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

        {decision && decisionOpen ? (
          <div className="rounded-lg border border-line bg-surface p-3 text-[12.5px] text-ink-soft">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
              <div>
                <span className="font-semibold text-ink">Decisão do assistente</span>
                <span className="ml-2 text-muted">
                  {decision.intent} · {decision.action}
                </span>
              </div>
              {decision.model ? (
                <span className="text-[11.5px] text-muted">
                  {decision.model}
                  {decision.latencyMs !== undefined ? ` · ${String(decision.latencyMs)} ms` : ''}
                </span>
              ) : null}
            </div>

            {decision.confidenceReasons.length > 0 ? (
              <div className="mt-2">
                <p className="font-medium text-ink">Motivos da confiança ({confidencePercent}%):</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted">
                  {decision.confidenceReasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {decision.ruleChecks && decision.ruleChecks.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {decision.ruleChecks.map((check) => (
                  <span
                    key={check.id}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11.5px] font-medium ${
                      check.passed
                        ? 'bg-success-soft text-success-text'
                        : 'bg-warning-soft text-warning-text'
                    }`}
                  >
                    {check.passed ? (
                      <ShieldCheck aria-hidden className="size-3" />
                    ) : (
                      <ShieldAlert aria-hidden className="size-3" />
                    )}
                    {check.label}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
