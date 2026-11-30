import type {
  ConsoleConversationResponse,
  ConsoleConversationsQuery,
  UserResponse,
} from '@nexo/contracts';
import { ConversationAction, nextConversationStatus } from '@nexo/domain';

export type ConsoleFilter = ConsoleConversationsQuery['filter'];

export interface ConsoleFilterTab {
  id: ConsoleFilter;
  label: string;
}

export const CONSOLE_FILTER_TABS: readonly ConsoleFilterTab[] = [
  { id: 'ALL', label: 'Todas' },
  { id: 'FOR_YOU', label: 'Para você' },
  { id: 'WITH_AGENT', label: 'Com o agent' },
  { id: 'MINE', label: 'Minhas' },
];

export interface ConsoleActionAvailability {
  canAssume: boolean;
  canReturn: boolean;
  canClose: boolean;
  canReply: boolean;
}

export function getConsoleActionAvailability(
  conversation: Pick<ConsoleConversationResponse, 'status' | 'assignedAnalystId'>,
  currentAnalyst: Pick<UserResponse, 'id'>,
): ConsoleActionAvailability {
  const isAssignedToMe =
    conversation.status === 'WITH_ANALYST' && conversation.assignedAnalystId === currentAnalyst.id;

  const canAssume =
    nextConversationStatus(conversation.status, ConversationAction.ASSUME) !== undefined;

  const canReturn =
    nextConversationStatus(conversation.status, ConversationAction.RETURN_TO_AGENT) !== undefined &&
    isAssignedToMe;

  const canClose =
    nextConversationStatus(conversation.status, ConversationAction.CLOSE) !== undefined &&
    (conversation.status !== 'WITH_ANALYST' || isAssignedToMe);

  return {
    canAssume,
    canReturn,
    canClose,
    canReply: isAssignedToMe,
  };
}

export function filterConsoleConversations(
  conversations: readonly ConsoleConversationResponse[],
  filter: ConsoleFilter,
  analystId: string,
): ConsoleConversationResponse[] {
  switch (filter) {
    case 'ALL':
      return [...conversations];
    case 'FOR_YOU':
      return conversations.filter((conversation) => conversation.status === 'WAITING_ANALYST');
    case 'WITH_AGENT':
      return conversations.filter((conversation) => conversation.status === 'WITH_AGENT');
    case 'MINE':
      return conversations.filter(
        (conversation) =>
          conversation.status === 'WITH_ANALYST' && conversation.assignedAnalystId === analystId,
      );
  }
}

export function countConsoleFilters(
  conversations: readonly ConsoleConversationResponse[],
  analystId: string,
): Record<ConsoleFilter, number> {
  let forYou = 0;
  let withAgent = 0;
  let mine = 0;

  for (const conversation of conversations) {
    if (conversation.status === 'WAITING_ANALYST') {
      forYou += 1;
    } else if (conversation.status === 'WITH_AGENT') {
      withAgent += 1;
    } else if (
      conversation.status === 'WITH_ANALYST' &&
      conversation.assignedAnalystId === analystId
    ) {
      mine += 1;
    }
  }

  return {
    ALL: conversations.length,
    FOR_YOU: forYou,
    WITH_AGENT: withAgent,
    MINE: mine,
  };
}
