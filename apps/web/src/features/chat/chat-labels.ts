import type {
  ConversationResponse,
  CreateTicketRequest,
  DraftPayload,
  HandoffSummary,
} from '@nexo/contracts';

type Category = CreateTicketRequest['category'];
type Impact = CreateTicketRequest['impact'];
type Priority = HandoffSummary['priority'];
type HandoffReason = HandoffSummary['reason'];
type DraftKind = DraftPayload['kind'];
type ConversationStatus = ConversationResponse['status'];

export const CATEGORY_LABELS: Record<Category, string> = {
  ACCESS: 'Acesso e contas',
  NETWORK_VPN: 'Rede e VPN',
  HARDWARE: 'Hardware',
  SOFTWARE: 'Software',
  EMAIL: 'E-mail',
  OTHER: 'Outros',
};

export const IMPACT_LABELS: Record<Impact, string> = {
  SELF: 'Somente você',
  TEAM: 'Sua equipe',
  COMPANY: 'Toda a empresa',
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  CRITICAL: 'Crítica',
  HIGH: 'Alta',
  MEDIUM: 'Média',
  LOW: 'Baixa',
};

export const PRIORITY_DOT_CLASSES: Record<Priority, string> = {
  CRITICAL: 'bg-danger',
  HIGH: 'bg-warning',
  MEDIUM: 'bg-navy/40',
  LOW: 'bg-success',
};

export const HANDOFF_REASON_LABELS: Record<HandoffReason, string> = {
  EMPLOYEE_REQUEST: 'Solicitado por você',
  CRITICAL_CASE: 'Caso crítico',
  OVERDUE_TICKET: 'Chamado com prazo vencido',
  LOW_CONFIDENCE: 'Encaminhado pelo assistente',
  MESSAGE_LIMIT: 'Limite de mensagens atingido',
};

export const DRAFT_KIND_LABELS: Record<DraftKind, string> = {
  CREATE: 'Novo chamado',
  UPDATE: 'Atualizar chamado',
  REOPEN: 'Reabrir chamado',
};

export interface StatusBadgeMeta {
  label: string;
  containerClass: string;
  dotClass: string;
  textClass: string;
}

export const CONVERSATION_STATUS_META: Record<ConversationStatus, StatusBadgeMeta> = {
  WITH_AGENT: {
    label: 'Assistente online',
    containerClass: 'bg-success-soft',
    dotClass: 'bg-success',
    textClass: 'text-success-text',
  },
  WAITING_ANALYST: {
    label: 'Aguardando analista',
    containerClass: 'bg-warning-soft',
    dotClass: 'bg-warning',
    textClass: 'text-warning-text',
  },
  WITH_ANALYST: {
    label: 'Com analista',
    containerClass: 'bg-success-soft',
    dotClass: 'bg-success',
    textClass: 'text-success-text',
  },
  CLOSED: {
    label: 'Atendimento encerrado',
    containerClass: 'bg-subtle',
    dotClass: 'bg-muted/60',
    textClass: 'text-muted',
  },
};

export function formatShortTime(isoDatetime: string): string {
  const date = new Date(isoDatetime);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function canConversationAcceptMessages(
  conversation: Pick<
    ConversationResponse,
    'status' | 'employeeMessageCount' | 'maxEmployeeMessages'
  >,
): boolean {
  return (
    conversation.status !== 'CLOSED' &&
    conversation.employeeMessageCount < conversation.maxEmployeeMessages
  );
}
