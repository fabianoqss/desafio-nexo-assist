import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { appRoutes } from '../../src/app/router.tsx';

function renderAt(path: string) {
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

describe('appRoutes', () => {
  it('renders the login page at /login', () => {
    renderAt('/login');

    expect(screen.getByRole('main')).toBeInTheDocument();
  });

  it('redirects the root path to /login', () => {
    const router = renderAt('/');

    expect(router.state.location.pathname).toBe('/login');
  });

  it('renders the chat page at /chat', () => {
    renderAt('/chat');

    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('log', { name: 'Mensagens da conversa' })).toBeInTheDocument();
  });

  it('renders the analyst console page at /console', () => {
    renderAt('/console');

    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Console' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('region', { name: 'Fila de conversas' })).toBeInTheDocument();
  });

  it('renders the profile page at /perfil', () => {
    renderAt('/perfil');

    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Meu perfil' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Meu perfil' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Dados de acesso' })).toBeInTheDocument();
  });
});
