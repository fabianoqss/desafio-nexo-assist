import type { DraftResponse } from '@nexo/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DraftCard } from '../../../src/features/chat/components/draft-card.tsx';

const pendingCreateDraft: DraftResponse = {
  id: 'D-381',
  conversationId: 'conv-101',
  status: 'PENDING',
  payload: {
    kind: 'CREATE',
    ticket: {
      type: 'INC',
      title: 'VPN não conecta no notebook — erro 809',
      description: 'Desde ontem o notebook não conecta na VPN.',
      category: 'NETWORK_VPN',
      impact: 'SELF',
      urgency: 'SAME_DAY_COMMITMENT',
    },
  },
  createdAt: '2026-11-30T12:11:21.000Z',
};

describe('DraftCard', () => {
  it('renderiza rascunho PENDING e aciona callbacks com o id do rascunho', async () => {
    const user = userEvent.setup();
    const onConfirmDraft = vi.fn();
    const onCancelDraft = vi.fn();

    render(
      <DraftCard
        draft={pendingCreateDraft}
        onConfirmDraft={onConfirmDraft}
        onCancelDraft={onCancelDraft}
      />,
    );

    expect(screen.getByText('Aguardando confirmação')).toBeInTheDocument();
    expect(screen.getByText('Rascunho D-381')).toBeInTheDocument();
    expect(screen.getByText('VPN não conecta no notebook — erro 809')).toBeInTheDocument();
    expect(screen.getByText('Rede e VPN')).toBeInTheDocument();
    expect(screen.getByText('Alta')).toBeInTheDocument();
    expect(screen.getByText('Somente você')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(onConfirmDraft).toHaveBeenCalledExactlyOnceWith('D-381');

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancelDraft).toHaveBeenCalledExactlyOnceWith('D-381');
  });

  it('renderiza rascunho CONFIRMED com o código do chamado e sem botões de ação', () => {
    const confirmedDraft: DraftResponse = {
      ...pendingCreateDraft,
      status: 'CONFIRMED',
      ticketId: 'INC-20517',
    };

    render(<DraftCard draft={confirmedDraft} onConfirmDraft={vi.fn()} onCancelDraft={vi.fn()} />);

    expect(screen.getByText('Confirmado')).toBeInTheDocument();
    expect(screen.getByText('Chamado INC-20517 criado')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirmar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancelar' })).not.toBeInTheDocument();
  });

  it('renderiza rascunho CANCELLED sem botões de ação', () => {
    const cancelledDraft: DraftResponse = {
      ...pendingCreateDraft,
      status: 'CANCELLED',
    };

    render(<DraftCard draft={cancelledDraft} onConfirmDraft={vi.fn()} onCancelDraft={vi.fn()} />);

    expect(screen.getByText('Cancelado')).toBeInTheDocument();
    expect(screen.getByText('Rascunho cancelado')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirmar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancelar' })).not.toBeInTheDocument();
  });

  it('renderiza rascunho de atualização de chamado', () => {
    const updateDraft: DraftResponse = {
      id: 'D-402',
      conversationId: 'conv-102',
      status: 'PENDING',
      payload: {
        kind: 'UPDATE',
        ticketId: 'INC-20311',
        message: 'Notebook continua lento mesmo após reiniciar.',
      },
      createdAt: '2026-11-30T13:00:00.000Z',
    };

    render(<DraftCard draft={updateDraft} onConfirmDraft={vi.fn()} onCancelDraft={vi.fn()} />);

    expect(screen.getByText('Atualizar chamado · INC-20311')).toBeInTheDocument();
    expect(screen.getByText('Notebook continua lento mesmo após reiniciar.')).toBeInTheDocument();
    expect(screen.getByText('INC-20311')).toBeInTheDocument();
  });
});
