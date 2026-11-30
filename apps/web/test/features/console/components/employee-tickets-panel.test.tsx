import type { TicketResponse } from '@nexo/contracts';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EmployeeTicketsPanel } from '../../../../src/features/console/components/employee-tickets-panel.tsx';

const employee = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Ana Souza',
  department: 'Financeiro',
};

const tickets: TicketResponse[] = [
  {
    id: 'INC-20311',
    type: 'INC',
    title: 'Notebook lento após atualização',
    description: 'Desempenho degradado.',
    category: 'HARDWARE',
    item: 'Notebook',
    impact: 'SELF',
    urgency: 'HAS_WORKAROUND',
    priority: 'MEDIUM',
    status: 'WAITING_ANALYST',
    requesterId: employee.id,
    createdAt: '2026-11-23T12:00:00.000Z',
    lastUpdateAt: '2026-11-25T14:00:00.000Z',
    dueAt: '2026-11-28T14:00:00.000Z',
    overdue: true,
  },
  {
    id: 'INC-19877',
    type: 'INC',
    title: 'Outlook não sincroniza no celular',
    description: 'Erro de autenticação.',
    category: 'EMAIL',
    impact: 'SELF',
    urgency: 'HAS_WORKAROUND',
    priority: 'MEDIUM',
    status: 'RESOLVED',
    requesterId: employee.id,
    createdAt: '2026-09-01T10:00:00.000Z',
    lastUpdateAt: '2026-09-02T15:00:00.000Z',
    resolvedAt: '2026-09-02T15:00:00.000Z',
    dueAt: '2026-09-04T15:00:00.000Z',
    overdue: false,
  },
];

describe('EmployeeTicketsPanel', () => {
  it('exibe os chamados em aberto e resolvidos do funcionário sem ações de edição', () => {
    render(<EmployeeTicketsPanel employee={employee} tickets={tickets} />);

    expect(
      screen.getByRole('complementary', { name: 'Chamados do funcionário' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Chamados de Ana Souza')).toBeInTheDocument();
    expect(screen.getByText('1 aberto · 1 encerrado')).toBeInTheDocument();

    expect(screen.getByRole('article', { name: 'Chamado INC-20311' })).toBeInTheDocument();
    expect(screen.getByText('Notebook lento após atualização')).toBeInTheDocument();
    expect(screen.getByText('Prazo vencido')).toBeInTheDocument();

    expect(screen.getByRole('article', { name: 'Chamado INC-19877' })).toBeInTheDocument();
    expect(screen.getByText('Outlook não sincroniza no celular')).toBeInTheDocument();
  });

  it('exibe mensagem vazia quando o funcionário não possui chamados', () => {
    render(<EmployeeTicketsPanel employee={employee} tickets={[]} />);

    expect(screen.getByText('0 abertos · 0 encerrados')).toBeInTheDocument();
    expect(
      screen.getByText('Nenhum chamado encontrado para este funcionário.'),
    ).toBeInTheDocument();
  });
});
