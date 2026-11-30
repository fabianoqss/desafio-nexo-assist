import type { ConsoleConversationResponse } from '@nexo/contracts';
import { Clock, Hand, Headset } from 'lucide-react';
import {
  CONSOLE_HANDOFF_REASON_LABELS,
  formatShortTime,
  PRIORITY_DOT_CLASSES,
  PRIORITY_LABELS,
} from '../../../shared/chat/chat-labels.ts';

interface ConsoleHandoffBannerProps {
  conversation: ConsoleConversationResponse;
  isMine: boolean;
  assignedAnalystName?: string | undefined;
}

export function ConsoleHandoffBanner({
  conversation,
  isMine,
  assignedAnalystName,
}: ConsoleHandoffBannerProps) {
  const handoff = conversation.handoff;
  if (!handoff) {
    return null;
  }

  const dueTime = formatShortTime(handoff.dueAt);

  let statusLine: string;
  if (conversation.status === 'WAITING_ANALYST') {
    statusLine = `${conversation.employee.name} aguarda um analista · assistente pausado`;
  } else if (conversation.status === 'WITH_ANALYST') {
    statusLine = isMine
      ? 'Você está atendendo esta conversa · assistente pausado'
      : `Em atendimento por ${assignedAnalystName ?? 'outro analista'} · assistente pausado`;
  } else if (conversation.status === 'WITH_AGENT') {
    statusLine = 'Conversa devolvida ao assistente';
  } else {
    statusLine = 'Atendimento encerrado';
  }

  const isWithAnalyst = conversation.status === 'WITH_ANALYST';

  return (
    <section
      aria-label="Resumo da transferência"
      className="border-b border-line bg-surface px-4 py-3 sm:px-6"
    >
      <div className="mx-auto flex w-full max-w-[780px] items-start gap-3">
        <div
          aria-hidden
          className={`flex size-9 shrink-0 items-center justify-center rounded-full ${
            isWithAnalyst
              ? 'bg-success-soft text-success-text'
              : 'bg-warning-soft text-warning-text'
          }`}
        >
          {isWithAnalyst ? <Headset className="size-4" /> : <Hand className="size-4" />}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <p className="text-[14px] font-semibold text-ink">{statusLine}</p>

            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-ink-soft">
              <span
                aria-hidden
                className={`size-1.5 shrink-0 rounded-full ${PRIORITY_DOT_CLASSES[handoff.priority]}`}
              />
              <span>Prioridade {PRIORITY_LABELS[handoff.priority]}</span>
            </span>

            <span className="text-[12.5px] text-muted">
              · {CONSOLE_HANDOFF_REASON_LABELS[handoff.reason]}
            </span>

            {handoff.overdue ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-danger-soft px-2 py-0.5 text-[12px] font-semibold text-danger-text">
                <Clock aria-hidden className="size-3" />
                <span>Prazo vencido</span>
              </span>
            ) : dueTime ? (
              <span className="text-[12.5px] text-muted">· até {dueTime}</span>
            ) : null}
          </div>

          <p className="mt-1 text-[13px] leading-[18px] text-ink-soft">{handoff.summary}</p>
        </div>
      </div>
    </section>
  );
}
