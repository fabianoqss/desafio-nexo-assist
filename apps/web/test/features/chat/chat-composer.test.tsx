import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ChatComposer } from '../../../src/features/chat/components/chat-composer.tsx';

describe('ChatComposer', () => {
  it('envia o texto sem espaços extras, limpa o campo e não envia texto vazio', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();

    render(
      <ChatComposer
        disabled={false}
        employeeMessageCount={18}
        maxEmployeeMessages={30}
        onSend={onSend}
      />,
    );

    const textarea = screen.getByLabelText('Mensagem para o atendimento');
    const sendButton = screen.getByRole('button', { name: 'Enviar' });

    expect(sendButton).toBeDisabled();
    expect(screen.getByText('18/30 mensagens nesta sessão')).toBeInTheDocument();

    await user.type(textarea, '   ');
    expect(sendButton).toBeDisabled();
    await user.keyboard('{Enter}');
    expect(onSend).not.toHaveBeenCalled();

    await user.clear(textarea);
    await user.type(textarea, '  Preciso de acesso à VPN  ');
    expect(sendButton).toBeEnabled();

    await user.click(sendButton);

    expect(onSend).toHaveBeenCalledExactlyOnceWith('Preciso de acesso à VPN');
    expect(textarea).toHaveValue('');
  });

  it('envia ao pressionar Enter e permite quebra de linha com Shift+Enter', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();

    render(
      <ChatComposer
        disabled={false}
        employeeMessageCount={2}
        maxEmployeeMessages={30}
        onSend={onSend}
      />,
    );

    const textarea = screen.getByLabelText('Mensagem para o atendimento');
    await user.type(textarea, 'Linha 1{Shift>}{Enter}{/Shift}Linha 2');
    expect(onSend).not.toHaveBeenCalled();

    await user.keyboard('{Enter}');
    expect(onSend).toHaveBeenCalledExactlyOnceWith('Linha 1\nLinha 2');
  });

  it('desabilita campo e botão quando disabled é verdadeiro e exibe motivo', () => {
    render(
      <ChatComposer
        disabled
        disabledReason="Atendimento encerrado. Não é possível enviar mensagens."
        employeeMessageCount={30}
        maxEmployeeMessages={30}
        onSend={vi.fn()}
      />,
    );

    const textarea = screen.getByLabelText('Mensagem para o atendimento');
    expect(textarea).toBeDisabled();
    expect(textarea).toHaveAttribute(
      'placeholder',
      'Atendimento encerrado. Não é possível enviar mensagens.',
    );
    expect(screen.getByRole('button', { name: 'Enviar' })).toBeDisabled();
    expect(screen.getByText('30/30 mensagens nesta sessão')).toBeInTheDocument();
  });

  it('aciona onRequestHandoff ao clicar em Falar com um analista', async () => {
    const user = userEvent.setup();
    const onRequestHandoff = vi.fn();

    render(
      <ChatComposer
        disabled={false}
        employeeMessageCount={5}
        maxEmployeeMessages={30}
        canRequestHandoff
        onSend={vi.fn()}
        onRequestHandoff={onRequestHandoff}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Falar com um analista' }));
    expect(onRequestHandoff).toHaveBeenCalledOnce();
  });
});
