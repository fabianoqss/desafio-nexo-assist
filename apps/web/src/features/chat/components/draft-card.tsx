import type { DraftResponse } from '@nexo/contracts';
import { computePriority } from '@nexo/domain';
import { CheckCircle2, XCircle } from 'lucide-react';
import {
  CATEGORY_LABELS,
  DRAFT_KIND_LABELS,
  IMPACT_LABELS,
  PRIORITY_DOT_CLASSES,
  PRIORITY_LABELS,
} from '../../../shared/chat/chat-labels.ts';

interface DraftCardProps {
  draft: DraftResponse;
  onConfirmDraft: (draftId: string) => void;
  onCancelDraft: (draftId: string) => void;
}

interface DraftStatusAppearance {
  label: string;
  dotClass: string;
  textClass: string;
  cardClass: string;
}

const DRAFT_STATUS_APPEARANCE: Record<DraftResponse['status'], DraftStatusAppearance> = {
  PENDING: {
    label: 'Aguardando confirmação',
    dotClass: 'bg-warning',
    textClass: 'text-warning-text',
    cardClass: 'border-card-border bg-surface shadow-[0_1px_2px_#1b24310d,0_6px_18px_#1b24310a]',
  },
  CONFIRMED: {
    label: 'Confirmado',
    dotClass: 'bg-success',
    textClass: 'text-success-text',
    cardClass: 'border-success/25 bg-surface shadow-[0_1px_2px_#1b24310d]',
  },
  CANCELLED: {
    label: 'Cancelado',
    dotClass: 'bg-muted/50',
    textClass: 'text-muted',
    cardClass: 'border-line bg-subtle/60 opacity-80',
  },
};

export function DraftCard({ draft, onConfirmDraft, onCancelDraft }: DraftCardProps) {
  const appearance = DRAFT_STATUS_APPEARANCE[draft.status];
  const kindLabel = DRAFT_KIND_LABELS[draft.payload.kind];

  return (
    <article
      aria-label={`Rascunho ${draft.id}`}
      className={`w-full overflow-hidden rounded-2xl border ${appearance.cardClass}`}
    >
      <div className="flex flex-col gap-1.5 px-[18px] pt-4 pb-3.5">
        <div className="flex flex-wrap items-center gap-2 pb-0.5">
          <span className="text-[12.5px] font-medium whitespace-nowrap text-muted">
            {kindLabel}
          </span>
          <span aria-hidden className="size-[3px] shrink-0 rounded-full bg-line" />
          <span className="text-[12.5px] whitespace-nowrap text-muted">Rascunho {draft.id}</span>
          <div className="flex-1" />
          <div className="flex items-center gap-1.5">
            <span aria-hidden className={`size-1.5 shrink-0 rounded-full ${appearance.dotClass}`} />
            <span className={`text-[12.5px] font-medium whitespace-nowrap ${appearance.textClass}`}>
              {appearance.label}
            </span>
          </div>
        </div>

        {draft.payload.kind === 'CREATE' ? (
          <>
            <h3 className="text-[18px] leading-[23px] font-semibold tracking-[-0.2px] text-ink">
              {draft.payload.ticket.title}
            </h3>
            <p className="text-[13.5px] leading-[20px] text-ink-soft">
              {draft.payload.ticket.description}
            </p>
          </>
        ) : (
          <>
            <h3 className="text-[18px] leading-[23px] font-semibold tracking-[-0.2px] text-ink">
              {kindLabel} · {draft.payload.ticketId}
            </h3>
            <p className="text-[13.5px] leading-[20px] text-ink-soft">{draft.payload.message}</p>
          </>
        )}
      </div>

      <div className="px-[18px] pb-4">
        {draft.payload.kind === 'CREATE' ? (
          <dl className="grid grid-cols-1 gap-4 border-t border-line pt-3 sm:grid-cols-3 sm:gap-6">
            <div className="flex flex-col gap-1">
              <dt className="text-[12.5px] text-muted">Categoria</dt>
              <dd className="text-[14.5px] font-medium text-ink">
                {CATEGORY_LABELS[draft.payload.ticket.category]}
                {draft.payload.ticket.item ? ` › ${draft.payload.ticket.item}` : ''}
              </dd>
            </div>

            <div className="flex flex-col gap-1">
              <dt className="text-[12.5px] text-muted">Prioridade</dt>
              <dd className="flex items-center gap-1.5 text-[14.5px] font-medium text-ink">
                {(() => {
                  const priority = computePriority(
                    draft.payload.ticket.impact,
                    draft.payload.ticket.urgency,
                  );
                  return (
                    <>
                      <span
                        aria-hidden
                        className={`size-1.5 shrink-0 rounded-full ${PRIORITY_DOT_CLASSES[priority]}`}
                      />
                      <span>{PRIORITY_LABELS[priority]}</span>
                    </>
                  );
                })()}
              </dd>
            </div>

            <div className="flex flex-col gap-1">
              <dt className="text-[12.5px] text-muted">Afetados</dt>
              <dd className="text-[14.5px] font-medium text-ink">
                {IMPACT_LABELS[draft.payload.ticket.impact]}
              </dd>
            </div>
          </dl>
        ) : (
          <dl className="grid grid-cols-1 gap-4 border-t border-line pt-3 sm:grid-cols-2 sm:gap-6">
            <div className="flex flex-col gap-1">
              <dt className="text-[12.5px] text-muted">Chamado</dt>
              <dd className="text-[14.5px] font-medium text-ink">{draft.payload.ticketId}</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-[12.5px] text-muted">Tipo</dt>
              <dd className="text-[14.5px] font-medium text-ink">{kindLabel}</dd>
            </div>
          </dl>
        )}
      </div>

      {draft.status === 'PENDING' ? (
        <div className="flex items-center gap-1.5 border-t border-line bg-subtle px-3 py-2">
          <button
            type="button"
            onClick={() => {
              onConfirmDraft(draft.id);
            }}
            className="inline-flex h-9 items-center rounded-lg bg-brand px-3.5 text-[13.5px] font-semibold text-white transition hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Confirmar
          </button>
          <button
            type="button"
            onClick={() => {
              onCancelDraft(draft.id);
            }}
            className="inline-flex h-9 items-center rounded-lg px-3.5 text-[13.5px] font-medium text-ink-soft transition hover:bg-navy/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Cancelar
          </button>
        </div>
      ) : null}

      {draft.status === 'CONFIRMED' ? (
        <div className="flex items-center gap-2 border-t border-line bg-success-soft px-[18px] py-2.5 text-[13px] font-medium text-success-text">
          <CheckCircle2 aria-hidden className="size-4 shrink-0" />
          <span>{draft.ticketId ? `Chamado ${draft.ticketId} criado` : 'Rascunho confirmado'}</span>
        </div>
      ) : null}

      {draft.status === 'CANCELLED' ? (
        <div className="flex items-center gap-2 border-t border-line bg-subtle px-[18px] py-2.5 text-[13px] font-medium text-muted">
          <XCircle aria-hidden className="size-4 shrink-0" />
          <span>Rascunho cancelado</span>
        </div>
      ) : null}
    </article>
  );
}
