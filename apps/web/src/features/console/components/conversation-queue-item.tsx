import type { ConsoleConversationResponse } from '@nexo/contracts';
import { Clock } from 'lucide-react';
import {
  CONSOLE_HANDOFF_REASON_LABELS,
  formatShortTime,
  getInitials,
  PRIORITY_DOT_CLASSES,
  PRIORITY_LABELS,
} from '../../../shared/chat/chat-labels.ts';

interface ConversationQueueItemProps {
  conversation: ConsoleConversationResponse;
  selected: boolean;
  isMine: boolean;
  assignedAnalystName?: string | undefined;
  onSelect: (conversationId: string) => void;
}

function getQueueStatusDisplay(
  conversation: ConsoleConversationResponse,
  isMine: boolean,
  assignedAnalystName?: string,
): { dotClass: string; textClass: string; label: string } {
  switch (conversation.status) {
    case 'WAITING_ANALYST':
      return {
        dotClass: conversation.handoff?.overdue ? 'bg-danger' : 'bg-warning',
        textClass: conversation.handoff?.overdue ? 'text-danger-text' : 'text-warning-text',
        label: 'Transferida',
      };
    case 'WITH_ANALYST':
      if (isMine) {
        return {
          dotClass: 'bg-brand',
          textClass: 'text-link',
          label: 'Você está atendendo',
        };
      }
      return {
        dotClass: 'bg-success',
        textClass: 'text-success-text',
        label: assignedAnalystName ? `Com ${assignedAnalystName}` : 'Com outro analista',
      };
    case 'WITH_AGENT':
      return {
        dotClass: 'bg-success',
        textClass: 'text-muted',
        label: 'Agent atendendo',
      };
    case 'CLOSED':
      return {
        dotClass: 'bg-navy/30',
        textClass: 'text-muted',
        label: 'Encerrada',
      };
  }
}

export function ConversationQueueItem({
  conversation,
  selected,
  isMine,
  assignedAnalystName,
  onSelect,
}: ConversationQueueItemProps) {
  const initials = getInitials(conversation.employee.name);
  const lastMessageTime = formatShortTime(conversation.lastMessageAt);
  const statusDisplay = getQueueStatusDisplay(conversation, isMine, assignedAnalystName);
  const handoff = conversation.handoff;
  const dueTime = handoff ? formatShortTime(handoff.dueAt) : '';

  return (
    <li>
      <button
        type="button"
        aria-current={selected ? 'true' : undefined}
        onClick={() => {
          onSelect(conversation.id);
        }}
        className={`flex w-full items-start gap-3 rounded-xl p-2.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
          selected ? 'bg-subtle' : 'bg-surface hover:bg-subtle/60'
        }`}
      >
        <div
          aria-hidden
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-link-soft text-[14.5px] font-semibold text-link"
        >
          {initials}
        </div>

        <div className={`min-w-0 flex-1 pb-2.5 ${selected ? '' : 'border-b border-line'}`}>
          <div className="flex items-baseline justify-between gap-2">
            <div className="min-w-0 flex-1">
              <span className="truncate text-[15px] font-semibold text-ink">
                {conversation.employee.name}
              </span>
              <span className="ml-1.5 text-[12px] text-muted">
                · {conversation.employee.department}
              </span>
            </div>
            {lastMessageTime ? (
              <time
                dateTime={conversation.lastMessageAt}
                className={`shrink-0 text-[12px] whitespace-nowrap ${
                  conversation.status === 'WAITING_ANALYST'
                    ? 'font-semibold text-brand'
                    : 'text-muted'
                }`}
              >
                {lastMessageTime}
              </time>
            ) : null}
          </div>

          <p className="mt-0.5 truncate text-[13.5px] text-muted">
            {conversation.lastMessagePreview}
          </p>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span
              className={`inline-flex items-center gap-1.5 text-[11.5px] font-medium ${statusDisplay.textClass}`}
            >
              <span
                aria-hidden
                className={`size-1.5 shrink-0 rounded-full ${statusDisplay.dotClass}`}
              />
              <span>{statusDisplay.label}</span>
            </span>

            {handoff ? (
              <>
                <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-ink-soft">
                  <span
                    aria-hidden
                    className={`size-1.5 shrink-0 rounded-full ${PRIORITY_DOT_CLASSES[handoff.priority]}`}
                  />
                  <span>{PRIORITY_LABELS[handoff.priority]}</span>
                </span>

                <span className="text-[11.5px] text-muted">
                  {CONSOLE_HANDOFF_REASON_LABELS[handoff.reason]}
                </span>

                {handoff.overdue ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-danger-soft px-1.5 py-0.5 text-[11px] font-semibold text-danger-text">
                    <Clock aria-hidden className="size-2.5 shrink-0" />
                    <span>Prazo vencido</span>
                  </span>
                ) : dueTime ? (
                  <span className="text-[11.5px] text-muted">até {dueTime}</span>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
      </button>
    </li>
  );
}
