import type { ConsoleConversationResponse, TicketResponse } from '@nexo/contracts';
import { X } from 'lucide-react';
import { TicketSummaryItem } from './ticket-summary-item.tsx';

interface EmployeeTicketsPanelProps {
  employee: ConsoleConversationResponse['employee'];
  tickets: readonly TicketResponse[];
  onClosePanel?: (() => void) | undefined;
}

export function EmployeeTicketsPanel({
  employee,
  tickets,
  onClosePanel,
}: EmployeeTicketsPanelProps) {
  const openTickets = tickets.filter((ticket) => ticket.status !== 'RESOLVED');
  const resolvedTickets = tickets.filter((ticket) => ticket.status === 'RESOLVED');

  const openLabel = openTickets.length === 1 ? '1 aberto' : `${String(openTickets.length)} abertos`;
  const resolvedLabel =
    resolvedTickets.length === 1 ? '1 encerrado' : `${String(resolvedTickets.length)} encerrados`;

  return (
    <aside
      aria-label="Chamados do funcionário"
      className="flex min-h-0 w-full shrink-0 flex-col border-t border-line bg-surface lg:w-[320px] lg:border-t-0 lg:border-l"
    >
      <header className="flex min-h-16 shrink-0 items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] font-semibold text-ink">
            Chamados de {employee.name}
          </h3>
          <p className="text-[12px] text-muted">
            {openLabel} · {resolvedLabel}
          </p>
        </div>

        {onClosePanel ? (
          <button
            type="button"
            aria-label="Fechar painel de chamados"
            onClick={onClosePanel}
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-ink-soft transition hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : null}
      </header>

      <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-4">
        {tickets.length === 0 ? (
          <p className="rounded-xl border border-line bg-subtle/60 p-4 text-center text-[13px] text-muted">
            Nenhum chamado encontrado para este funcionário.
          </p>
        ) : (
          <>
            {openTickets.length > 0 ? (
              <section aria-label="Chamados em aberto" className="flex flex-col gap-2.5">
                <h4 className="text-[12px] font-semibold text-muted">Em aberto</h4>
                <div className="flex flex-col gap-2.5">
                  {openTickets.map((ticket) => (
                    <TicketSummaryItem key={ticket.id} ticket={ticket} />
                  ))}
                </div>
              </section>
            ) : null}

            {resolvedTickets.length > 0 ? (
              <section aria-label="Chamados resolvidos" className="flex flex-col gap-2.5">
                <h4 className="text-[12px] font-semibold text-muted">Resolvidos</h4>
                <div className="flex flex-col gap-2.5">
                  {resolvedTickets.map((ticket) => (
                    <TicketSummaryItem key={ticket.id} ticket={ticket} />
                  ))}
                </div>
              </section>
            ) : null}
          </>
        )}
      </div>
    </aside>
  );
}
