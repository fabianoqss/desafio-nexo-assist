import type { ConversationResponse } from '@nexo/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import {
  fixtureHandoffConversation,
  fixtureNewTicketConversation,
} from '../../../src/features/chat/fixtures/chat-fixtures.ts';
import { ChatPage } from '../../../src/features/chat/pages/chat-page.tsx';

function renderChatPage(props: Parameters<typeof ChatPage>[0] = {}) {
  return render(
    <MemoryRouter initialEntries={['/chat']}>
      <ChatPage {...props} />
    </MemoryRouter>,
  );
}

describe('ChatPage', () => {
  it('renderiza a estrutura do protótipo com dados iniciais e aciona callbacks', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    const onConfirmDraft = vi.fn();
    const onCancelDraft = vi.fn();
    const onRequestHandoff = vi.fn();

    renderChatPage({
      onSend,
      onConfirmDraft,
      onCancelDraft,
      onRequestHandoff,
    });

    expect(screen.getByText('Ana Souza')).toBeInTheDocument();
    expect(screen.getByText('Assistente online')).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Rascunho D-381' })).toBeInTheDocument();
    expect(screen.getByText('18/30 mensagens nesta sessão')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(onConfirmDraft).toHaveBeenCalledExactlyOnceWith('D-381');

    await user.click(screen.getByRole('button', { name: 'Falar com um analista' }));
    expect(onRequestHandoff).toHaveBeenCalledOnce();

    await user.type(screen.getByLabelText('Mensagem para o atendimento'), 'Olá{Enter}');
    expect(onSend).toHaveBeenCalledExactlyOnceWith('Olá');
  });

  it('mantém o compositor habilitado durante atendimento com analista e bloqueia ao encerrar ou atingir o limite', () => {
    const { rerender } = render(
      <MemoryRouter initialEntries={['/chat']}>
        <ChatPage conversation={fixtureHandoffConversation} assignedAnalystName="Rafael Lima" />
      </MemoryRouter>,
    );

    expect(screen.getByText('Em atendimento com Rafael Lima')).toBeInTheDocument();
    expect(screen.getByLabelText('Mensagem para o atendimento')).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Falar com um analista' })).not.toBeInTheDocument();

    const closedConversation: ConversationResponse = {
      ...fixtureNewTicketConversation,
      status: 'CLOSED',
    };

    rerender(
      <MemoryRouter initialEntries={['/chat']}>
        <ChatPage conversation={closedConversation} />
      </MemoryRouter>,
    );

    expect(screen.getByLabelText('Mensagem para o atendimento')).toBeDisabled();

    const limitConversation: ConversationResponse = {
      ...fixtureNewTicketConversation,
      status: 'WITH_AGENT',
      employeeMessageCount: 30,
      maxEmployeeMessages: 30,
    };

    rerender(
      <MemoryRouter initialEntries={['/chat']}>
        <ChatPage conversation={limitConversation} />
      </MemoryRouter>,
    );

    expect(screen.getByLabelText('Mensagem para o atendimento')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Falar com um analista' })).toBeInTheDocument();
  });
});
