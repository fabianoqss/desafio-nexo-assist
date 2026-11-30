import type { TicketResponse } from '@nexo/contracts';
import { Clock } from 'lucide-react';
import {
  CATEGORY_LABELS,
  formatShortDate,
  formatShortTime,
  PRIORITY_LABELS,
  TICKET_STATUS_META,
} from '../../../shared/chat/chat-labels.ts';

interface TicketSummaryItemProps {
  ticket: TicketResponse;
}

export function TicketSummaryItem({ ticket }: TicketSummaryItemProps) {
  const statusMeta = TICKET_STATUS_META[ticket.status];
  const categoryLabel = CATEGORY_LABELS[ticket.category];
  const priorityLabel = PRIORITY_LABELS[ticket.priority].toLowerCase();
  const dueTime = formatShortTime(ticket.dueAt);
  const resolvedDate = ticket.resolvedAt ? formatShortDate(ticket.resolvedAt) : '';

  return (
    <article
      aria-label={`Chamado ${ticket.id}`}
      className="flex flex-col gap-2 rounded-xl border border-line bg-subtle p-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-semibold text-muted">{ticket.id}</span>
        <span
          className={`inline-flex items-center gap-1.5 text-[12px] font-semibold ${statusMeta.textClass}`}
        >
          <span aria-hidden className={`size-1.5 shrink-0 rounded-full ${statusMeta.dotClass}`} />
          <span>{statusMeta.label}</span>
        </span>
      </div>

      <h4 className="text-[14px] leading-[19px] font-semibold text-ink">{ticket.title}</h4>

      <p className="text-[12.5px] text-muted">
        {categoryLabel}
        {ticket.item ? ` › ${ticket.item}` : ''} · prioridade {priorityLabel}
      </p>

      {ticket.status === 'RESOLVED' && resolvedDate ? (
        <p className="border-t border-line pt-2 text-[12px] text-muted">
          Resolvido em {resolvedDate}
        </p>
      ) : ticket.overdue ? (
        <div className="border-t border-line pt-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-danger-soft px-2 py-0.5 text-[11.5px] font-semibold text-danger-text">
            <Clock aria-hidden className="size-3" />
            <span>Prazo vencido</span>
          </span>
        </div>
      ) : dueTime ? (
        <p className="border-t border-line pt-2 text-[12px] text-muted">Prazo até {dueTime}</p>
      ) : null}
    </article>
  );
}
