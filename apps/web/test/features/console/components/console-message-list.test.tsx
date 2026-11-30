import type { MessageResponse } from '@nexo/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ConsoleMessageList } from '../../../../src/features/console/components/console-message-list.tsx';

const messages: MessageResponse[] = [
  {
    id: 'm1',
    author: 'EMPLOYEE',
    authorId: '11111111-1111-4111-8111-111111111111',
    content: 'Minha VPN cai com erro 720.',
    createdAt: '2026-11-30T12:50:00.000Z',
  },
  {
    id: 'm2',
    author: 'AGENT',
    content: 'Vou chamar um analista para investigar.',
    createdAt: '2026-11-30T12:51:00.000Z',
  },
  {
    id: 'm3',
    author: 'SYSTEM',
    content: 'Rafael Lima assumiu a conversa',
    createdAt: '2026-11-30T12:52:00.000Z',
  },
  {
    id: 'm4',
    author: 'ANALYST',
    authorId: '22222222-2222-4222-8222-222222222222',
    content: 'Já estou verificando os logs da VPN.',
    createdAt: '2026-11-30T12:53:00.000Z',
  },
];

describe('ConsoleMessageList', () => {
  it('renderiza mensagens em região aria-live e expande o painel de decisão do assistente', async () => {
    const user = userEvent.setup();

    render(
      <ConsoleMessageList
        messages={messages}
        assignedAnalystName="Rafael Lima"
        analystDepartment="Suporte N2"
        messageMeta={{
          m2: {
            steps: ['buscou na central de ajuda'],
            decision: {
              intent: 'VPN_TROUBLESHOOTING',
              action: 'HANDOFF',
              confidence: 0.41,
              confidenceReasons: ['Sem artigo compatível para macOS.'],
              ruleChecks: [{ id: 'threshold', passed: false, label: 'Confiança < 0.60' }],
            },
          },
        }}
      />,
    );

    const log = screen.getByRole('log', { name: 'Mensagens da conversa' });
    expect(log).toHaveAttribute('aria-live', 'polite');

    expect(screen.getByText('Minha VPN cai com erro 720.')).toBeInTheDocument();
    expect(screen.getByText('Vou chamar um analista para investigar.')).toBeInTheDocument();
    expect(screen.getByText(/Rafael Lima assumiu a conversa/)).toBeInTheDocument();
    expect(screen.getByText('Já estou verificando os logs da VPN.')).toBeInTheDocument();
    expect(screen.getByText('Suporte N2')).toBeInTheDocument();

    const decisionToggle = screen.getByRole('button', { name: /Confiança 41%/ });
    expect(decisionToggle).toHaveAttribute('aria-expanded', 'false');

    await user.click(decisionToggle);

    expect(decisionToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Sem artigo compatível para macOS.')).toBeInTheDocument();
    expect(screen.getByText('Confiança < 0.60')).toBeInTheDocument();
  });
});
