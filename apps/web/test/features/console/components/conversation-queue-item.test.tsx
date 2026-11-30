import type { ConsoleConversationResponse } from '@nexo/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConversationQueueItem } from '../../../../src/features/console/components/conversation-queue-item.tsx';

const baseConversation: ConsoleConversationResponse = {
  id: 'conv-1',
  status: 'WAITING_ANALYST',
  employee: {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Ana Souza',
    department: 'Financeiro',
  },
  handoff: {
    reason: 'OVERDUE_TICKET',
    summary: 'INC-20311 parado há 5 dias.',
    priority: 'HIGH',
    requestedAt: '2026-11-30T13:05:00.000Z',
    dueAt: '2020-01-01T10:00:00.000Z',
    overdue: false,
  },
  lastMessageAt: '2026-11-30T13:05:00.000Z',
  lastMessagePreview: 'Quero falar com um analista.',
};

describe('ConversationQueueItem', () => {
  it('exibe nome, departamento, prévia, prioridade, motivo e indicador de prazo vencido vindo da API', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    const { rerender } = render(
      <ul>
        <ConversationQueueItem
          conversation={baseConversation}
          selected={false}
          isMine={false}
          onSelect={onSelect}
        />
      </ul>,
    );

    expect(screen.getByText('Ana Souza')).toBeInTheDocument();
    expect(screen.getByText(/Financeiro/)).toBeInTheDocument();
    expect(screen.getByText('Quero falar com um analista.')).toBeInTheDocument();
    expect(screen.getByText('Alta')).toBeInTheDocument();
    expect(screen.getByText('Chamado vencido')).toBeInTheDocument();
    expect(screen.queryByText('Prazo vencido')).not.toBeInTheDocument();

    rerender(
      <ul>
        <ConversationQueueItem
          conversation={{
            ...baseConversation,
            handoff: {
              ...baseConversation.handoff,
              reason: 'OVERDUE_TICKET',
              summary: 'INC-20311 parado há 5 dias.',
              priority: 'HIGH',
              requestedAt: '2026-11-30T13:05:00.000Z',
              dueAt: '2026-11-30T18:00:00.000Z',
              overdue: true,
            },
          }}
          selected
          isMine={false}
          onSelect={onSelect}
        />
      </ul>,
    );

    expect(screen.getByText('Prazo vencido')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Ana Souza/ }));
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('conv-1');
  });
});
