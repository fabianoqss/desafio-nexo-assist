import type { ConsoleConversationResponse } from '@nexo/contracts';
import { Bot, CheckCircle2, Headset, PanelRight } from 'lucide-react';
import { getInitials } from '../../../shared/chat/chat-labels.ts';
import { ConversationStatusBadge } from '../../../shared/chat/conversation-status-badge.tsx';
import type { ConsoleActionAvailability } from '../console-actions.ts';

interface ConsoleConversationHeaderProps {
  conversation: ConsoleConversationResponse;
  availability: ConsoleActionAvailability;
  ticketsOpen?: boolean | undefined;
  onAssume: (conversationId: string) => void;
  onReturn: (conversationId: string) => void;
  onClose: (conversationId: string) => void;
  onToggleTickets?: (() => void) | undefined;
}

export function ConsoleConversationHeader({
  conversation,
  availability,
  ticketsOpen = true,
  onAssume,
  onReturn,
  onClose,
  onToggleTickets,
}: ConsoleConversationHeaderProps) {
  const initials = getInitials(conversation.employee.name);

  return (
    <header className="flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-4 py-2.5 sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <div
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-link-soft text-[14px] font-semibold text-link"
        >
          {initials}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-[15.5px] font-semibold text-ink">
              {conversation.employee.name}
            </h2>
            <ConversationStatusBadge status={conversation.status} />
          </div>
          <p className="truncate text-[12.5px] text-muted">{conversation.employee.department}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {availability.canAssume ? (
          <button
            type="button"
            onClick={() => {
              onAssume(conversation.id);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-3.5 text-[13.5px] font-semibold whitespace-nowrap text-white transition hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <Headset aria-hidden className="size-4 shrink-0" />
            <span>Assumir atendimento</span>
          </button>
        ) : null}

        {availability.canReturn ? (
          <button
            type="button"
            onClick={() => {
              onReturn(conversation.id);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-field bg-surface px-3 text-[13.5px] font-medium whitespace-nowrap text-ink-soft transition hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <Bot aria-hidden className="size-4 shrink-0" />
            <span>Devolver ao assistente</span>
          </button>
        ) : null}

        {availability.canClose ? (
          <button
            type="button"
            onClick={() => {
              onClose(conversation.id);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-danger-soft px-3 text-[13.5px] font-semibold whitespace-nowrap text-danger-text transition hover:bg-danger/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <CheckCircle2 aria-hidden className="size-4 shrink-0" />
            <span>Encerrar atendimento</span>
          </button>
        ) : null}

        {onToggleTickets ? (
          <button
            type="button"
            aria-label={ticketsOpen ? 'Ocultar chamados' : 'Mostrar chamados'}
            aria-expanded={ticketsOpen}
            onClick={onToggleTickets}
            className={`inline-flex size-9 items-center justify-center rounded-lg border transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
              ticketsOpen
                ? 'border-accent/40 bg-link-soft text-link'
                : 'border-line bg-surface text-ink-soft hover:bg-subtle'
            }`}
          >
            <PanelRight aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>
    </header>
  );
}
