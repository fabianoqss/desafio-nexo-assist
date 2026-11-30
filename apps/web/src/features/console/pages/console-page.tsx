import type {
  ConsoleConversationResponse,
  MessageResponse,
  TicketResponse,
  UserResponse,
} from '@nexo/contracts';
import { Headset, UserRound } from 'lucide-react';
import { useState } from 'react';
import type { MessagePresentationMeta } from '../../../shared/chat/message-types.ts';
import { AppShell, type AppNavItem } from '../../../shared/layout/app-shell.tsx';
import { ConsoleConversationHeader } from '../components/console-conversation-header.tsx';
import { ConsoleHandoffBanner } from '../components/console-handoff-banner.tsx';
import { ConsoleMessageList } from '../components/console-message-list.tsx';
import { ConsoleReplyComposer } from '../components/console-reply-composer.tsx';
import { ConversationQueue } from '../components/conversation-queue.tsx';
import { EmployeeTicketsPanel } from '../components/employee-tickets-panel.tsx';
import {
  countConsoleFilters,
  filterConsoleConversations,
  getConsoleActionAvailability,
  type ConsoleFilter,
} from '../console-actions.ts';
import {
  fixtureAnalystNamesById,
  fixtureConsoleAnalyst,
  fixtureConsoleConversations,
  fixtureConsoleMessageMeta,
  fixtureConsoleMessagesByConversation,
  fixtureTicketsByEmployee,
} from '../fixtures/console-fixtures.ts';

export interface ConsolePageProps {
  analyst?: UserResponse;
  conversations?: readonly ConsoleConversationResponse[];
  messagesByConversation?: Readonly<Record<string, readonly MessageResponse[]>>;
  ticketsByEmployee?: Readonly<Record<string, readonly TicketResponse[]>>;
  analystNamesById?: Readonly<Record<string, string>>;
  messageMeta?: Readonly<Record<string, MessagePresentationMeta>>;
  activeFilter?: ConsoleFilter;
  selectedConversationId?: string;
  onSelectConversation?: (conversationId: string) => void;
  onFilterChange?: (filter: ConsoleFilter) => void;
  onAssume?: (conversationId: string) => void;
  onReturn?: (conversationId: string) => void;
  onClose?: (conversationId: string) => void;
  onReply?: (conversationId: string, content: string) => void;
  onLogout?: () => void;
}

const noop = () => undefined;

const NAV_ITEMS: readonly AppNavItem[] = [
  {
    id: 'console',
    label: 'Console',
    icon: Headset,
    to: '/console',
    active: true,
  },
  {
    id: 'profile',
    label: 'Meu perfil',
    icon: UserRound,
    onSelect: noop,
  },
];

export function ConsolePage({
  analyst = fixtureConsoleAnalyst,
  conversations = fixtureConsoleConversations,
  messagesByConversation = fixtureConsoleMessagesByConversation,
  ticketsByEmployee = fixtureTicketsByEmployee,
  analystNamesById = fixtureAnalystNamesById,
  messageMeta = fixtureConsoleMessageMeta,
  activeFilter,
  selectedConversationId,
  onSelectConversation = noop,
  onFilterChange = noop,
  onAssume = noop,
  onReturn = noop,
  onClose = noop,
  onReply = noop,
  onLogout = noop,
}: ConsolePageProps) {
  const [localFilter, setLocalFilter] = useState<ConsoleFilter>('ALL');
  const [localSelectedId, setLocalSelectedId] = useState<string | undefined>(
    () => conversations[0]?.id,
  );
  const [ticketsOpen, setTicketsOpen] = useState(true);

  const currentFilter = activeFilter ?? localFilter;
  const filterCounts = countConsoleFilters(conversations, analyst.id);
  const filteredConversations = filterConsoleConversations(
    conversations,
    currentFilter,
    analyst.id,
  );

  const effectiveSelectedId =
    selectedConversationId ??
    (filteredConversations.some((item) => item.id === localSelectedId)
      ? localSelectedId
      : filteredConversations[0]?.id);

  const selectedConversation =
    filteredConversations.find((item) => item.id === effectiveSelectedId) ??
    conversations.find((item) => item.id === effectiveSelectedId);

  const selectedMessages = selectedConversation
    ? (messagesByConversation[selectedConversation.id] ?? [])
    : [];
  const selectedEmployeeTickets = selectedConversation
    ? (ticketsByEmployee[selectedConversation.employee.id] ?? [])
    : [];

  const assignedAnalystName = selectedConversation?.assignedAnalystId
    ? (analystNamesById[selectedConversation.assignedAnalystId] ??
      (selectedConversation.assignedAnalystId === analyst.id ? analyst.name : undefined))
    : undefined;

  const isAssignedToMe =
    selectedConversation?.status === 'WITH_ANALYST' &&
    selectedConversation.assignedAnalystId === analyst.id;

  const availability = selectedConversation
    ? getConsoleActionAvailability(selectedConversation, analyst)
    : undefined;

  function handleFilterChange(filter: ConsoleFilter) {
    setLocalFilter(filter);
    onFilterChange(filter);
  }

  function handleSelectConversation(conversationId: string) {
    setLocalSelectedId(conversationId);
    onSelectConversation(conversationId);
  }

  return (
    <AppShell
      user={analyst}
      navItems={NAV_ITEMS}
      breadcrumbRoot="Service desk de TI"
      breadcrumbCurrent="Console"
      onLogout={onLogout}
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        <ConversationQueue
          conversations={filteredConversations}
          activeFilter={currentFilter}
          filterCounts={filterCounts}
          selectedConversationId={selectedConversation?.id}
          currentAnalystId={analyst.id}
          analystNamesById={analystNamesById}
          onFilterChange={handleFilterChange}
          onSelectConversation={handleSelectConversation}
        />

        {selectedConversation && availability ? (
          <>
            <section
              aria-label="Detalhes da conversa"
              className="flex min-h-0 min-w-0 flex-1 flex-col bg-canvas"
            >
              <ConsoleConversationHeader
                conversation={selectedConversation}
                availability={availability}
                ticketsOpen={ticketsOpen}
                onAssume={onAssume}
                onReturn={onReturn}
                onClose={onClose}
                onToggleTickets={() => {
                  setTicketsOpen((open) => !open);
                }}
              />
              <ConsoleHandoffBanner
                conversation={selectedConversation}
                isMine={isAssignedToMe}
                assignedAnalystName={assignedAnalystName}
              />
              <ConsoleMessageList
                messages={selectedMessages}
                assignedAnalystName={assignedAnalystName}
                analystDepartment={isAssignedToMe ? analyst.department : undefined}
                messageMeta={messageMeta}
              />
              <ConsoleReplyComposer
                conversationId={selectedConversation.id}
                status={selectedConversation.status}
                canReply={availability.canReply}
                onReply={onReply}
              />
            </section>

            {ticketsOpen ? (
              <EmployeeTicketsPanel
                employee={selectedConversation.employee}
                tickets={selectedEmployeeTickets}
                onClosePanel={() => {
                  setTicketsOpen(false);
                }}
              />
            ) : null}
          </>
        ) : (
          <section
            aria-label="Detalhes da conversa"
            className="flex min-h-0 min-w-0 flex-1 items-center justify-center bg-canvas p-8 text-center"
          >
            <div className="max-w-sm rounded-2xl border border-line bg-surface p-6">
              <p className="text-[15px] font-semibold text-ink">Nenhuma conversa selecionada</p>
              <p className="mt-1 text-[13.5px] text-muted">
                Escolha uma conversa na fila ao lado para visualizar o histórico e responder.
              </p>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
