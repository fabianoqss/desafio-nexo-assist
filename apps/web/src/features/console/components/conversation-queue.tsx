import type { ConsoleConversationResponse } from '@nexo/contracts';
import { CONSOLE_FILTER_TABS, type ConsoleFilter } from '../console-actions.ts';
import { ConversationQueueItem } from './conversation-queue-item.tsx';

interface ConversationQueueProps {
  conversations: readonly ConsoleConversationResponse[];
  activeFilter: ConsoleFilter;
  filterCounts: Record<ConsoleFilter, number>;
  selectedConversationId?: string | undefined;
  currentAnalystId: string;
  analystNamesById?: Readonly<Record<string, string>> | undefined;
  onFilterChange: (filter: ConsoleFilter) => void;
  onSelectConversation: (conversationId: string) => void;
}

export function ConversationQueue({
  conversations,
  activeFilter,
  filterCounts,
  selectedConversationId,
  currentAnalystId,
  analystNamesById,
  onFilterChange,
  onSelectConversation,
}: ConversationQueueProps) {
  return (
    <section
      aria-label="Fila de conversas"
      className="flex min-h-0 w-full shrink-0 flex-col border-b border-line bg-surface lg:w-[360px] lg:border-r lg:border-b-0"
    >
      <div className="flex flex-col gap-3 px-4 pt-4 pb-2.5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-[20px] font-bold tracking-[-0.3px] text-ink">Conversas</h1>
        </div>

        <div
          role="tablist"
          aria-label="Filtrar conversas"
          className="flex flex-wrap items-center gap-1"
        >
          {CONSOLE_FILTER_TABS.map((tab) => {
            const isSelected = activeFilter === tab.id;
            const count = filterCounts[tab.id];

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  onFilterChange(tab.id);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[12.5px] font-medium whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                  isSelected ? 'bg-link-soft text-link' : 'bg-subtle text-ink-soft hover:bg-navy/8'
                }`}
              >
                <span>{tab.label}</span>
                {tab.id !== 'ALL' ? (
                  <span className={`font-semibold ${isSelected ? 'text-link' : 'text-muted'}`}>
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {conversations.length === 0 ? (
        <div className="flex flex-1 items-center justify-center p-6 text-center">
          <p className="text-[13.5px] text-muted">Nenhuma conversa nesta fila.</p>
        </div>
      ) : (
        <ul className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-2 pb-3">
          {conversations.map((conversation) => {
            const assignedAnalystName = conversation.assignedAnalystId
              ? analystNamesById?.[conversation.assignedAnalystId]
              : undefined;

            return (
              <ConversationQueueItem
                key={conversation.id}
                conversation={conversation}
                selected={conversation.id === selectedConversationId}
                isMine={
                  conversation.status === 'WITH_ANALYST' &&
                  conversation.assignedAnalystId === currentAnalystId
                }
                assignedAnalystName={assignedAnalystName}
                onSelect={onSelectConversation}
              />
            );
          })}
        </ul>
      )}
    </section>
  );
}
