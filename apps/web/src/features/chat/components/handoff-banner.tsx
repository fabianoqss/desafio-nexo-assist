import type { ConversationResponse, HandoffSummary } from '@nexo/contracts';
import { Clock, Hand, Headset, Lock } from 'lucide-react';
import {
  formatShortTime,
  HANDOFF_REASON_LABELS,
  PRIORITY_LABELS,
} from '../../../shared/chat/chat-labels.ts';

interface HandoffBannerProps {
  status: ConversationResponse['status'];
  handoff?: HandoffSummary | undefined;
  assignedAnalystName?: string | undefined;
}

export function HandoffBanner({ status, handoff, assignedAnalystName }: HandoffBannerProps) {
  if (status === 'WITH_AGENT') {
    return null;
  }

  if (status === 'WAITING_ANALYST') {
    const dueTime = handoff ? formatShortTime(handoff.dueAt) : '';

    return (
      <section
        role="status"
        aria-label="Status da transferência"
        className="border-b border-line bg-surface px-4 py-3 sm:px-8"
      >
        <div className="mx-auto flex w-full max-w-[808px] items-start gap-3">
          <div
            aria-hidden
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-warning-soft text-warning-text"
          >
            <Hand className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <p className="text-[14.5px] font-semibold text-ink">Aguardando um analista</p>
              {handoff ? (
                <span className="text-[12.5px] text-muted">
                  Prioridade {PRIORITY_LABELS[handoff.priority]} ·{' '}
                  {HANDOFF_REASON_LABELS[handoff.reason]}
                </span>
              ) : null}
              {handoff?.overdue ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-danger/10 px-2 py-0.5 text-[12px] font-semibold text-danger-text">
                  <Clock aria-hidden className="size-3" />
                  Prazo vencido
                </span>
              ) : dueTime ? (
                <span className="text-[12.5px] text-muted">· até {dueTime}</span>
              ) : null}
            </div>
            <p className="mt-0.5 text-[13px] text-muted">
              {handoff?.summary
                ? `${handoff.summary} O assistente automático está pausado.`
                : 'O assistente automático está pausado. Suas mensagens serão vistas pelo analista assim que ele assumir.'}
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (status === 'WITH_ANALYST') {
    const title = assignedAnalystName
      ? `Em atendimento com ${assignedAnalystName}`
      : 'Em atendimento com um analista';

    return (
      <section
        role="status"
        aria-label="Status da transferência"
        className="border-b border-line bg-surface px-4 py-3 sm:px-8"
      >
        <div className="mx-auto flex w-full max-w-[808px] items-start gap-3">
          <div
            aria-hidden
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-success-soft text-success-text"
          >
            <Headset className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <p className="text-[14.5px] font-semibold text-ink">{title}</p>
              {handoff ? (
                <span className="text-[12.5px] text-muted">
                  Prioridade {PRIORITY_LABELS[handoff.priority]}
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-[13px] text-muted">
              O assistente automático está pausado enquanto o analista atende você.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      role="status"
      aria-label="Status do atendimento"
      className="border-b border-line bg-subtle px-4 py-3 sm:px-8"
    >
      <div className="mx-auto flex w-full max-w-[808px] items-center gap-3">
        <div
          aria-hidden
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy/8 text-muted"
        >
          <Lock className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[14.5px] font-semibold text-ink">Atendimento encerrado</p>
          <p className="text-[13px] text-muted">
            Esta conversa foi finalizada e não aceita novas mensagens.
          </p>
        </div>
      </div>
    </section>
  );
}
