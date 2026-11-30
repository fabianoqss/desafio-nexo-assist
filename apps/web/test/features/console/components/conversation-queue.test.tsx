import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConversationQueue } from '../../../../src/features/console/components/conversation-queue.tsx';
import {
  fixtureConsoleAnalyst,
  fixtureConsoleConversations,
} from '../../../../src/features/console/fixtures/console-fixtures.ts';

describe('ConversationQueue', () => {
  it('renderiza as quatro abas de filtro com papéis acessíveis e chama onFilterChange e onSelectConversation', async () => {
    const user = userEvent.setup();
    const onFilterChange = vi.fn();
    const onSelectConversation = vi.fn();

    render(
      <ConversationQueue
        conversations={fixtureConsoleConversations}
        activeFilter="FOR_YOU"
        filterCounts={{ ALL: 7, FOR_YOU: 3, WITH_AGENT: 1, MINE: 1 }}
        selectedConversationId="conv-201"
        currentAnalystId={fixtureConsoleAnalyst.id}
        onFilterChange={onFilterChange}
        onSelectConversation={onSelectConversation}
      />,
    );

    expect(screen.getByRole('tablist', { name: 'Filtrar conversas' })).toBeInTheDocument();

    const tabAll = screen.getByRole('tab', { name: /Todas/ });
    const tabForYou = screen.getByRole('tab', { name: /Para você/ });
    const tabWithAgent = screen.getByRole('tab', { name: /Com o agent/ });
    const tabMine = screen.getByRole('tab', { name: /Minhas/ });

    expect(tabAll).toHaveAttribute('aria-selected', 'false');
    expect(tabForYou).toHaveAttribute('aria-selected', 'true');
    expect(tabWithAgent).toHaveAttribute('aria-selected', 'false');
    expect(tabMine).toHaveAttribute('aria-selected', 'false');

    await user.click(tabAll);
    await user.click(tabWithAgent);
    await user.click(tabMine);
    await user.click(tabForYou);

    expect(onFilterChange).toHaveBeenNthCalledWith(1, 'ALL');
    expect(onFilterChange).toHaveBeenNthCalledWith(2, 'WITH_AGENT');
    expect(onFilterChange).toHaveBeenNthCalledWith(3, 'MINE');
    expect(onFilterChange).toHaveBeenNthCalledWith(4, 'FOR_YOU');

    await user.click(screen.getByRole('button', { name: /Carla Mendes/ }));
    expect(onSelectConversation).toHaveBeenCalledExactlyOnceWith('conv-202');
  });

  it('exibe estado vazio quando não há conversas na fila', () => {
    render(
      <ConversationQueue
        conversations={[]}
        activeFilter="MINE"
        filterCounts={{ ALL: 0, FOR_YOU: 0, WITH_AGENT: 0, MINE: 0 }}
        currentAnalystId={fixtureConsoleAnalyst.id}
        onFilterChange={vi.fn()}
        onSelectConversation={vi.fn()}
      />,
    );

    expect(screen.getByText('Nenhuma conversa nesta fila.')).toBeInTheDocument();
  });
});
