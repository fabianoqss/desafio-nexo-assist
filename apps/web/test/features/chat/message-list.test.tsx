import type { DraftResponse, MessageResponse } from '@nexo/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MessageList } from '../../../src/features/chat/components/message-list.tsx';

const employeeMessage: MessageResponse = {
  id: 'm1',
  author: 'EMPLOYEE',
  authorId: '11111111-1111-4111-8111-111111111111',
  content: 'Meu notebook não conecta na VPN.',
  createdAt: '2026-11-30T12:10:00.000Z',
};

const agentMessage: MessageResponse = {
  id: 'm2',
  author: 'AGENT',
  content: 'Vou verificar seus chamados abertos.',
  createdAt: '2026-11-30T12:11:00.000Z',
};

const systemMessage: MessageResponse = {
  id: 'm3',
  author: 'SYSTEM',
  content: 'Transferida para Suporte N2',
  createdAt: '2026-11-30T12:12:00.000Z',
};

const analystMessage: MessageResponse = {
  id: 'm4',
  author: 'ANALYST',
  authorId: '22222222-2222-4222-8222-222222222222',
  content: 'Oi! Já estou analisando seu caso.',
  createdAt: '2026-11-30T12:13:00.000Z',
};

const messages: MessageResponse[] = [employeeMessage, agentMessage, systemMessage, analystMessage];

describe('MessageList', () => {
  it('renderiza mensagens de EMPLOYEE, AGENT, SYSTEM e ANALYST em região aria-live', () => {
    render(
      <MessageList
        messages={messages}
        drafts={[]}
        assignedAnalystName="Rafael Lima"
        messageMeta={{
          m2: {
            steps: ['consultou seus chamados'],
            question: 'Quem está sendo afetado?',
            quickReplies: ['Só eu', 'Minha equipe'],
          },
        }}
        onConfirmDraft={vi.fn()}
        onCancelDraft={vi.fn()}
      />,
    );

    const log = screen.getByRole('log', { name: 'Mensagens da conversa' });
    expect(log).toHaveAttribute('aria-live', 'polite');

    expect(screen.getByText('Meu notebook não conecta na VPN.')).toBeInTheDocument();
    expect(screen.getByText('Nexo Assist')).toBeInTheDocument();
    expect(screen.getByText('consultou seus chamados')).toBeInTheDocument();
    expect(screen.getByText('Vou verificar seus chamados abertos.')).toBeInTheDocument();
    expect(screen.getByText(/Transferida para Suporte N2/)).toBeInTheDocument();
    expect(screen.getByText('Rafael Lima')).toBeInTheDocument();
    expect(screen.getByText('Analista')).toBeInTheDocument();
    expect(screen.getByText('Oi! Já estou analisando seu caso.')).toBeInTheDocument();
  });

  it('usa rótulo padrão quando não há nome do analista', () => {
    render(
      <MessageList
        messages={[analystMessage]}
        drafts={[]}
        onConfirmDraft={vi.fn()}
        onCancelDraft={vi.fn()}
      />,
    );

    expect(screen.getByText('Analista de suporte')).toBeInTheDocument();
  });

  it('envia resposta rápida ao clicar em uma opção', async () => {
    const user = userEvent.setup();
    const onQuickReply = vi.fn();

    render(
      <MessageList
        messages={[agentMessage]}
        drafts={[]}
        messageMeta={{
          m2: {
            quickReplies: ['Só eu', 'Minha equipe'],
          },
        }}
        onConfirmDraft={vi.fn()}
        onCancelDraft={vi.fn()}
        onQuickReply={onQuickReply}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Só eu' }));

    expect(onQuickReply).toHaveBeenCalledExactlyOnceWith('Só eu');
  });

  it('renderiza rascunhos junto com as mensagens e estado vazio quando não há itens', () => {
    const draft: DraftResponse = {
      id: 'D-381',
      conversationId: 'conv-1',
      status: 'PENDING',
      payload: {
        kind: 'CREATE',
        ticket: {
          type: 'INC',
          title: 'VPN sem conexão',
          description: 'Erro 809 no Windows 11.',
          category: 'NETWORK_VPN',
          impact: 'SELF',
          urgency: 'BLOCKED',
        },
      },
      createdAt: '2026-11-30T12:14:00.000Z',
    };

    const { rerender } = render(
      <MessageList
        messages={messages}
        drafts={[draft]}
        onConfirmDraft={vi.fn()}
        onCancelDraft={vi.fn()}
      />,
    );

    expect(screen.getByRole('article', { name: 'Rascunho D-381' })).toBeInTheDocument();

    rerender(
      <MessageList messages={[]} drafts={[]} onConfirmDraft={vi.fn()} onCancelDraft={vi.fn()} />,
    );

    expect(screen.getByText('Como posso ajudar hoje?')).toBeInTheDocument();
  });
});
