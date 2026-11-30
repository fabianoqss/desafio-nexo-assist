import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConsoleReplyComposer } from '../../../../src/features/console/components/console-reply-composer.tsx';

describe('ConsoleReplyComposer', () => {
  it('envia resposta sem espaços extras com o id da conversa e limpa o campo', async () => {
    const user = userEvent.setup();
    const onReply = vi.fn();

    render(
      <ConsoleReplyComposer
        conversationId="conv-204"
        status="WITH_ANALYST"
        canReply
        onReply={onReply}
      />,
    );

    const textarea = screen.getByLabelText('Responder ao funcionário');
    const sendButton = screen.getByRole('button', { name: 'Enviar' });

    expect(textarea).toBeEnabled();
    expect(sendButton).toBeDisabled();

    await user.type(textarea, '   ');
    expect(sendButton).toBeDisabled();

    await user.clear(textarea);
    await user.type(textarea, '  Vou iniciar o acesso remoto.  ');
    expect(sendButton).toBeEnabled();

    await user.click(sendButton);

    expect(onReply).toHaveBeenCalledExactlyOnceWith('conv-204', 'Vou iniciar o acesso remoto.');
    expect(textarea).toHaveValue('');
  });

  it('fica desabilitado com orientação contextual quando o analista não pode responder', () => {
    const { rerender } = render(
      <ConsoleReplyComposer
        conversationId="conv-201"
        status="WAITING_ANALYST"
        canReply={false}
        onReply={vi.fn()}
      />,
    );

    const textarea = screen.getByLabelText('Responder ao funcionário');
    expect(textarea).toBeDisabled();
    expect(textarea).toHaveAttribute('placeholder', 'Assuma o atendimento para responder');
    expect(screen.getByRole('button', { name: 'Enviar' })).toBeDisabled();

    rerender(
      <ConsoleReplyComposer
        conversationId="conv-205"
        status="WITH_ANALYST"
        canReply={false}
        onReply={vi.fn()}
      />,
    );

    expect(textarea).toBeDisabled();
    expect(textarea).toHaveAttribute('placeholder', 'Conversa em atendimento por outro analista');

    rerender(
      <ConsoleReplyComposer
        conversationId="conv-207"
        status="CLOSED"
        canReply={false}
        onReply={vi.fn()}
      />,
    );

    expect(textarea).toBeDisabled();
    expect(textarea).toHaveAttribute(
      'placeholder',
      'Atendimento encerrado. Não é possível enviar mensagens.',
    );
  });
});
