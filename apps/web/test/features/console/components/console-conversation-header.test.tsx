import type { ConsoleConversationResponse } from '@nexo/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConsoleConversationHeader } from '../../../../src/features/console/components/console-conversation-header.tsx';
import { getConsoleActionAvailability } from '../../../../src/features/console/console-actions.ts';

const analyst = { id: '22222222-2222-4222-8222-222222222222' };
const otherAnalystId = '33333333-3333-4333-8333-333333333333';

const waitingConversation: ConsoleConversationResponse = {
  id: 'conv-501',
  status: 'WAITING_ANALYST',
  employee: {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Ana Souza',
    department: 'Financeiro',
  },
  lastMessageAt: '2026-11-30T13:05:00.000Z',
  lastMessagePreview: 'Quero falar com um analista.',
};

describe('ConsoleConversationHeader', () => {
  it('exibe Assumir e Encerrar para WAITING_ANALYST e passa o id aos callbacks', async () => {
    const user = userEvent.setup();
    const onAssume = vi.fn();
    const onReturn = vi.fn();
    const onClose = vi.fn();

    render(
      <ConsoleConversationHeader
        conversation={waitingConversation}
        availability={getConsoleActionAvailability(waitingConversation, analyst)}
        onAssume={onAssume}
        onReturn={onReturn}
        onClose={onClose}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Assumir atendimento' }));
    expect(onAssume).toHaveBeenCalledExactlyOnceWith('conv-501');

    await user.click(screen.getByRole('button', { name: 'Encerrar atendimento' }));
    expect(onClose).toHaveBeenCalledExactlyOnceWith('conv-501');

    expect(
      screen.queryByRole('button', { name: 'Devolver ao assistente' }),
    ).not.toBeInTheDocument();
  });

  it('exibe Devolver e Encerrar apenas quando WITH_ANALYST está atribuída ao analista atual', async () => {
    const user = userEvent.setup();
    const onAssume = vi.fn();
    const onReturn = vi.fn();
    const onClose = vi.fn();

    const myConversation: ConsoleConversationResponse = {
      ...waitingConversation,
      status: 'WITH_ANALYST',
      assignedAnalystId: analyst.id,
    };

    const { rerender } = render(
      <ConsoleConversationHeader
        conversation={myConversation}
        availability={getConsoleActionAvailability(myConversation, analyst)}
        onAssume={onAssume}
        onReturn={onReturn}
        onClose={onClose}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Assumir atendimento' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Devolver ao assistente' }));
    expect(onReturn).toHaveBeenCalledExactlyOnceWith('conv-501');

    await user.click(screen.getByRole('button', { name: 'Encerrar atendimento' }));
    expect(onClose).toHaveBeenCalledExactlyOnceWith('conv-501');

    const otherConversation: ConsoleConversationResponse = {
      ...waitingConversation,
      status: 'WITH_ANALYST',
      assignedAnalystId: otherAnalystId,
    };

    rerender(
      <ConsoleConversationHeader
        conversation={otherConversation}
        availability={getConsoleActionAvailability(otherConversation, analyst)}
        onAssume={onAssume}
        onReturn={onReturn}
        onClose={onClose}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Assumir atendimento' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Devolver ao assistente' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Encerrar atendimento' })).not.toBeInTheDocument();
  });

  it('exibe apenas Encerrar para WITH_AGENT e nenhuma ação para CLOSED', () => {
    const agentConversation: ConsoleConversationResponse = {
      ...waitingConversation,
      status: 'WITH_AGENT',
    };

    const { rerender } = render(
      <ConsoleConversationHeader
        conversation={agentConversation}
        availability={getConsoleActionAvailability(agentConversation, analyst)}
        onAssume={vi.fn()}
        onReturn={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Assumir atendimento' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Devolver ao assistente' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Encerrar atendimento' })).toBeInTheDocument();

    const closedConversation: ConsoleConversationResponse = {
      ...waitingConversation,
      status: 'CLOSED',
    };

    rerender(
      <ConsoleConversationHeader
        conversation={closedConversation}
        availability={getConsoleActionAvailability(closedConversation, analyst)}
        onAssume={vi.fn()}
        onReturn={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Assumir atendimento' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Devolver ao assistente' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Encerrar atendimento' })).not.toBeInTheDocument();
  });
});
