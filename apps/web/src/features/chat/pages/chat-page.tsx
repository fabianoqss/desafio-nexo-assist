import type { ConversationResponse, UserResponse } from '@nexo/contracts';
import { MessageSquare, UserRound } from 'lucide-react';
import { canConversationAcceptMessages } from '../../../shared/chat/chat-labels.ts';
import { ConversationStatusBadge } from '../../../shared/chat/conversation-status-badge.tsx';
import type { MessagePresentationMeta } from '../../../shared/chat/message-types.ts';
import { AppShell, type AppNavItem } from '../../../shared/layout/app-shell.tsx';
import { ChatComposer } from '../components/chat-composer.tsx';
import { HandoffBanner } from '../components/handoff-banner.tsx';
import { MessageList } from '../components/message-list.tsx';
import {
  fixtureEmployee,
  fixtureMessageMeta,
  fixtureNewTicketConversation,
} from '../fixtures/chat-fixtures.ts';

export interface ChatPageProps {
  employee?: UserResponse;
  conversation?: ConversationResponse;
  assignedAnalystName?: string;
  messageMeta?: Readonly<Record<string, MessagePresentationMeta>>;
  onSend?: (content: string) => void;
  onConfirmDraft?: (draftId: string) => void;
  onCancelDraft?: (draftId: string) => void;
  onRequestHandoff?: () => void;
  onLogout?: () => void;
}

const noop = () => undefined;

const NAV_ITEMS: readonly AppNavItem[] = [
  {
    id: 'chat',
    label: 'Atendimento',
    icon: MessageSquare,
    to: '/chat',
    active: true,
  },
  {
    id: 'profile',
    label: 'Meu perfil',
    icon: UserRound,
    onSelect: noop,
  },
];

export function ChatPage({
  employee = fixtureEmployee,
  conversation = fixtureNewTicketConversation,
  assignedAnalystName,
  messageMeta = fixtureMessageMeta,
  onSend = noop,
  onConfirmDraft = noop,
  onCancelDraft = noop,
  onRequestHandoff = noop,
  onLogout = noop,
}: ChatPageProps) {
  const acceptsMessages = canConversationAcceptMessages(conversation);
  const isAtMessageLimit = conversation.employeeMessageCount >= conversation.maxEmployeeMessages;

  let disabledReason: string | undefined;
  if (conversation.status === 'CLOSED') {
    disabledReason = 'Atendimento encerrado. Não é possível enviar mensagens.';
  } else if (isAtMessageLimit) {
    disabledReason = 'Limite de mensagens atingido nesta sessão.';
  }

  const placeholder =
    conversation.status === 'WITH_ANALYST' ? 'Escreva para o analista…' : 'Escreva para o Nexo…';

  return (
    <AppShell
      user={employee}
      navItems={NAV_ITEMS}
      breadcrumbRoot="Service desk de TI"
      breadcrumbCurrent="Atendimento"
      topBarRight={<ConversationStatusBadge status={conversation.status} />}
      onLogout={onLogout}
    >
      <HandoffBanner
        status={conversation.status}
        handoff={conversation.handoff}
        assignedAnalystName={assignedAnalystName}
      />
      <MessageList
        messages={conversation.messages}
        drafts={conversation.pendingDrafts}
        assignedAnalystName={assignedAnalystName}
        messageMeta={messageMeta}
        onConfirmDraft={onConfirmDraft}
        onCancelDraft={onCancelDraft}
        onQuickReply={acceptsMessages ? onSend : undefined}
      />
      <ChatComposer
        disabled={!acceptsMessages}
        disabledReason={disabledReason}
        employeeMessageCount={conversation.employeeMessageCount}
        maxEmployeeMessages={conversation.maxEmployeeMessages}
        placeholder={placeholder}
        canRequestHandoff={conversation.status === 'WITH_AGENT'}
        onSend={onSend}
        onRequestHandoff={onRequestHandoff}
      />
    </AppShell>
  );
}
