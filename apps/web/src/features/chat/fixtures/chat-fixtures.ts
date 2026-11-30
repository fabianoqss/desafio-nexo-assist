import type { ConversationResponse, UserResponse } from '@nexo/contracts';

export interface MessagePresentationMeta {
  steps?: string[];
  question?: string;
  quickReplies?: string[];
  selectedReply?: string;
}

export const fixtureEmployee: UserResponse = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Ana Souza',
  email: 'ana.souza@nexo.com.br',
  department: 'Financeiro',
  role: 'EMPLOYEE',
};

export const fixtureAnalyst: Pick<UserResponse, 'id' | 'name' | 'department'> = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Rafael Lima',
  department: 'Suporte N2',
};

export const fixtureNewTicketConversation: ConversationResponse = {
  id: 'conv-101',
  status: 'WITH_AGENT',
  employeeMessageCount: 18,
  maxEmployeeMessages: 30,
  messages: [
    {
      id: 'msg-1',
      author: 'EMPLOYEE',
      authorId: fixtureEmployee.id,
      content: 'Meu notebook não conecta na VPN desde ontem. Aparece o erro 809.',
      createdAt: '2026-11-30T12:10:00.000Z',
    },
    {
      id: 'msg-2',
      author: 'AGENT',
      content:
        'Não há chamado aberto sobre VPN, e o artigo do erro 809 vale só para Windows 10 — o seu é Windows 11. Vou abrir um chamado.',
      createdAt: '2026-11-30T12:10:15.000Z',
    },
    {
      id: 'msg-3',
      author: 'EMPLOYEE',
      authorId: fixtureEmployee.id,
      content: 'Só eu. Tenho reunião com um cliente às 14h e preciso da VPN funcionando.',
      createdAt: '2026-11-30T12:11:00.000Z',
    },
    {
      id: 'msg-4',
      author: 'AGENT',
      content:
        'Coloquei prioridade alta por causa da reunião — a resposta chega antes das 14h. Confira antes de eu criar:',
      createdAt: '2026-11-30T12:11:20.000Z',
    },
  ],
  pendingDrafts: [
    {
      id: 'D-381',
      conversationId: 'conv-101',
      status: 'PENDING',
      payload: {
        kind: 'CREATE',
        ticket: {
          type: 'INC',
          title: 'VPN não conecta no notebook — erro 809',
          description:
            'Desde ontem o notebook (Windows 11) não conecta na VPN e mostra o erro 809. Precisa dela para a reunião das 14h.',
          category: 'NETWORK_VPN',
          impact: 'SELF',
          urgency: 'SAME_DAY_COMMITMENT',
        },
      },
      createdAt: '2026-11-30T12:11:21.000Z',
    },
  ],
};

export const fixtureMessageMeta: Record<string, MessagePresentationMeta> = {
  'msg-2': {
    steps: ['consultou seus chamados', 'buscou na central de ajuda'],
    question: 'Quem está sendo afetado?',
    quickReplies: ['Só eu', 'Minha equipe', 'Toda a empresa', 'Não sei'],
    selectedReply: 'Só eu',
  },
  'msg-4': {
    steps: ['classificou a prioridade', 'consultou o SLA', 'montou o rascunho'],
  },
};

export const fixtureHandoffConversation: ConversationResponse = {
  id: 'conv-102',
  status: 'WITH_ANALYST',
  employeeMessageCount: 16,
  maxEmployeeMessages: 30,
  messages: [
    {
      id: 'h-msg-1',
      author: 'EMPLOYEE',
      authorId: fixtureEmployee.id,
      content: 'Qual o status do meu chamado INC-20311? Está parado há 5 dias.',
      createdAt: '2026-11-30T13:01:00.000Z',
    },
    {
      id: 'h-msg-2',
      author: 'AGENT',
      content:
        'O chamado INC-20311 está sem atualização há 5 dias, acima do prazo de 3 dias úteis para prioridade média. Vou chamar um analista para assumir.',
      createdAt: '2026-11-30T13:02:00.000Z',
    },
    {
      id: 'h-msg-3',
      author: 'SYSTEM',
      content: 'Transferida para Suporte N2',
      createdAt: '2026-11-30T13:05:00.000Z',
    },
    {
      id: 'h-msg-4',
      author: 'SYSTEM',
      content: 'Rafael Lima assumiu · assistente pausado',
      createdAt: '2026-11-30T13:12:00.000Z',
    },
    {
      id: 'h-msg-5',
      author: 'ANALYST',
      authorId: fixtureAnalyst.id,
      content:
        'Oi, Ana! Aqui é o Rafael. Já li o histórico do INC-20311 e vou verificar o driver remotamente.',
      createdAt: '2026-11-30T13:12:30.000Z',
    },
  ],
  pendingDrafts: [],
  handoff: {
    reason: 'OVERDUE_TICKET',
    summary: 'INC-20311 sem atualização há 5 dias úteis.',
    priority: 'MEDIUM',
    requestedAt: '2026-11-30T13:05:00.000Z',
    dueAt: '2026-11-30T15:05:00.000Z',
    overdue: false,
  },
};
