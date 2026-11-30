import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { ConsolePage } from '../../../../src/features/console/pages/console-page.tsx';

function renderConsolePage(props: Parameters<typeof ConsolePage>[0] = {}) {
  return render(
    <MemoryRouter initialEntries={['/console']}>
      <ConsolePage {...props} />
    </MemoryRouter>,
  );
}

describe('ConsolePage', () => {
  it('seleciona conversas, filtra a fila, mostra chamados e aciona callbacks com o id correto', async () => {
    const user = userEvent.setup();
    const onSelectConversation = vi.fn();
    const onFilterChange = vi.fn();
    const onAssume = vi.fn();
    const onReturn = vi.fn();
    const onClose = vi.fn();
    const onReply = vi.fn();

    renderConsolePage({
      onSelectConversation,
      onFilterChange,
      onAssume,
      onReturn,
      onClose,
      onReply,
    });

    const detail = screen.getByRole('region', { name: 'Detalhes da conversa' });
    expect(within(detail).getByRole('heading', { name: 'Ana Souza' })).toBeInTheDocument();
    expect(within(detail).getByText('Prazo vencido')).toBeInTheDocument();

    const ticketsPanel = screen.getByRole('complementary', { name: 'Chamados do funcionário' });
    expect(within(ticketsPanel).getByText('Chamados de Ana Souza')).toBeInTheDocument();
    expect(
      within(ticketsPanel).getByRole('article', { name: 'Chamado INC-20311' }),
    ).toBeInTheDocument();

    expect(screen.getByLabelText('Responder ao funcionário')).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Assumir atendimento' }));
    expect(onAssume).toHaveBeenCalledExactlyOnceWith('conv-201');

    await user.click(screen.getByRole('tab', { name: /Minhas/ }));
    expect(onFilterChange).toHaveBeenCalledExactlyOnceWith('MINE');

    expect(within(detail).getByRole('heading', { name: 'Lucas Ferreira' })).toBeInTheDocument();
    const replyInput = screen.getByLabelText('Responder ao funcionário');
    expect(replyInput).toBeEnabled();

    await user.type(replyInput, '  Vou configurar seu token agora.  ');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(onReply).toHaveBeenCalledExactlyOnceWith('conv-204', 'Vou configurar seu token agora.');

    await user.click(screen.getByRole('button', { name: 'Devolver ao assistente' }));
    expect(onReturn).toHaveBeenCalledExactlyOnceWith('conv-204');

    await user.click(screen.getByRole('button', { name: 'Encerrar atendimento' }));
    expect(onClose).toHaveBeenCalledExactlyOnceWith('conv-204');

    await user.click(screen.getByRole('tab', { name: /Todas/ }));
    await user.click(screen.getByRole('button', { name: /Mariana Costa/ }));
    expect(onSelectConversation).toHaveBeenCalledWith('conv-205');
    expect(within(detail).getByRole('heading', { name: 'Mariana Costa' })).toBeInTheDocument();
    expect(screen.getByLabelText('Responder ao funcionário')).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: 'Devolver ao assistente' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Encerrar atendimento' })).not.toBeInTheDocument();
  });

  it('mostra o item Console ativo na barra lateral do analista', () => {
    renderConsolePage();

    const consoleLink = screen.getByRole('link', { name: 'Console' });
    expect(consoleLink).toHaveAttribute('href', '/console');
    expect(consoleLink).toHaveAttribute('aria-current', 'page');
  });
});
