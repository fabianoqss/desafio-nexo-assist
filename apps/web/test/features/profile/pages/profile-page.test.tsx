import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { appRoutes } from '../../../../src/app/router.tsx';
import {
  fixtureProfileAnalyst,
  fixtureProfileEmployee,
} from '../../../../src/features/profile/fixtures/profile-fixtures.ts';
import { ProfilePage } from '../../../../src/features/profile/pages/profile-page.tsx';

function renderProfilePage(props: Parameters<typeof ProfilePage>[0] = {}) {
  return render(
    <MemoryRouter initialEntries={['/perfil']}>
      <ProfilePage {...props} />
    </MemoryRouter>,
  );
}

describe('ProfilePage', () => {
  it('renderiza o perfil do funcionário com Atendimento na barra lateral e Meu perfil ativo', () => {
    renderProfilePage({ user: fixtureProfileEmployee });

    expect(screen.getByRole('heading', { level: 1, name: 'Meu perfil' })).toBeInTheDocument();
    expect(screen.getByText('Seus dados de acesso ao service desk de TI.')).toBeInTheDocument();

    const sidebar = screen.getByRole('complementary', { name: 'Menu lateral' });
    const chatLink = within(sidebar).getByRole('link', { name: 'Atendimento' });
    expect(chatLink).toHaveAttribute('href', '/chat');
    expect(chatLink).not.toHaveAttribute('aria-current');
    expect(within(sidebar).queryByRole('link', { name: 'Console' })).not.toBeInTheDocument();

    const profileLink = within(sidebar).getByRole('link', { name: 'Meu perfil' });
    expect(profileLink).toHaveAttribute('href', '/perfil');
    expect(profileLink).toHaveAttribute('aria-current', 'page');

    const details = screen.getByRole('region', { name: 'Dados de acesso' });
    expect(within(details).getByText('Ana Souza')).toBeInTheDocument();
    expect(within(details).getByText('ana.souza@nexo.com.br')).toBeInTheDocument();
    expect(within(details).getByText('Financeiro')).toBeInTheDocument();
    expect(within(details).getByText('Funcionário')).toBeInTheDocument();
  });

  it('renderiza o perfil do analista com Console na barra lateral e Meu perfil ativo', () => {
    renderProfilePage({ user: fixtureProfileAnalyst });

    const sidebar = screen.getByRole('complementary', { name: 'Menu lateral' });
    const consoleLink = within(sidebar).getByRole('link', { name: 'Console' });
    expect(consoleLink).toHaveAttribute('href', '/console');
    expect(consoleLink).not.toHaveAttribute('aria-current');
    expect(within(sidebar).queryByRole('link', { name: 'Atendimento' })).not.toBeInTheDocument();

    const profileLink = within(sidebar).getByRole('link', { name: 'Meu perfil' });
    expect(profileLink).toHaveAttribute('href', '/perfil');
    expect(profileLink).toHaveAttribute('aria-current', 'page');

    const details = screen.getByRole('region', { name: 'Dados de acesso' });
    expect(within(details).getByText('Rafael Lima')).toBeInTheDocument();
    expect(within(details).getByText('rafael.lima@nexo.com.br')).toBeInTheDocument();
    expect(within(details).getByText('Suporte N2')).toBeInTheDocument();
    expect(within(details).getByText('Analista')).toBeInTheDocument();
  });

  it('aciona o callback onLogout ao clicar em Sair', async () => {
    const user = userEvent.setup();
    const onLogout = vi.fn();

    renderProfilePage({ onLogout });

    await user.click(screen.getByRole('button', { name: 'Sair' }));
    expect(onLogout).toHaveBeenCalledOnce();
  });

  it('navega para /perfil pela barra lateral a partir do atendimento e do console', async () => {
    const user = userEvent.setup();

    const chatRouter = createMemoryRouter(appRoutes, { initialEntries: ['/chat'] });
    const { unmount } = render(<RouterProvider router={chatRouter} />);

    await user.click(screen.getByRole('link', { name: 'Meu perfil' }));
    expect(chatRouter.state.location.pathname).toBe('/perfil');
    expect(screen.getByRole('heading', { level: 1, name: 'Meu perfil' })).toBeInTheDocument();

    unmount();

    const consoleRouter = createMemoryRouter(appRoutes, { initialEntries: ['/console'] });
    render(<RouterProvider router={consoleRouter} />);

    await user.click(screen.getByRole('link', { name: 'Meu perfil' }));
    expect(consoleRouter.state.location.pathname).toBe('/perfil');
    expect(screen.getByRole('heading', { level: 1, name: 'Meu perfil' })).toBeInTheDocument();
  });
});
