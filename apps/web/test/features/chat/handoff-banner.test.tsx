import type { HandoffSummary } from '@nexo/contracts';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HandoffBanner } from '../../../src/features/chat/components/handoff-banner.tsx';

const handoff: HandoffSummary = {
  reason: 'EMPLOYEE_REQUEST',
  summary: 'Colaboradora solicitou falar com um analista sobre a VPN.',
  priority: 'HIGH',
  requestedAt: '2026-11-30T13:00:00.000Z',
  dueAt: '2026-11-30T17:00:00.000Z',
  overdue: false,
};

describe('HandoffBanner', () => {
  it('não renderiza banner quando a conversa está com o assistente', () => {
    const { container } = render(<HandoffBanner status="WITH_AGENT" />);

    expect(container).toBeEmptyDOMElement();
  });

  it('renderiza estado de espera por analista e indicador de prazo vencido', () => {
    const { rerender } = render(<HandoffBanner status="WAITING_ANALYST" handoff={handoff} />);

    expect(screen.getByRole('status', { name: 'Status da transferência' })).toBeInTheDocument();
    expect(screen.getByText('Aguardando um analista')).toBeInTheDocument();
    expect(screen.getByText(/Prioridade Alta/)).toBeInTheDocument();
    expect(screen.getByText(/Solicitado por você/)).toBeInTheDocument();
    expect(screen.queryByText('Prazo vencido')).not.toBeInTheDocument();

    rerender(<HandoffBanner status="WAITING_ANALYST" handoff={{ ...handoff, overdue: true }} />);

    expect(screen.getByText('Prazo vencido')).toBeInTheDocument();
  });

  it('renderiza estado com analista atribuído e fallback sem nome', () => {
    const { rerender } = render(
      <HandoffBanner status="WITH_ANALYST" handoff={handoff} assignedAnalystName="Rafael Lima" />,
    );

    expect(screen.getByText('Em atendimento com Rafael Lima')).toBeInTheDocument();

    rerender(<HandoffBanner status="WITH_ANALYST" handoff={handoff} />);

    expect(screen.getByText('Em atendimento com um analista')).toBeInTheDocument();
  });

  it('renderiza banner de conversa encerrada', () => {
    render(<HandoffBanner status="CLOSED" />);

    expect(screen.getByText('Atendimento encerrado')).toBeInTheDocument();
    expect(
      screen.getByText('Esta conversa foi finalizada e não aceita novas mensagens.'),
    ).toBeInTheDocument();
  });
});
