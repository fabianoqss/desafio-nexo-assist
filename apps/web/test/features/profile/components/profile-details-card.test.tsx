import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProfileDetailsCard } from '../../../../src/features/profile/components/profile-details-card.tsx';
import {
  fixtureProfileAnalyst,
  fixtureProfileEmployee,
} from '../../../../src/features/profile/fixtures/profile-fixtures.ts';

describe('ProfileDetailsCard', () => {
  it('renderiza os dados do funcionário em lista de definição somente leitura', () => {
    render(<ProfileDetailsCard user={fixtureProfileEmployee} />);

    const region = screen.getByRole('region', { name: 'Dados de acesso' });
    const terms = within(region).getAllByRole('term');
    expect(terms.map((term) => term.textContent)).toEqual([
      'Nome',
      'E-mail corporativo',
      'Departamento',
      'Perfil de acesso',
    ]);

    expect(within(region).getByText('Ana Souza')).toBeInTheDocument();
    expect(within(region).getByText('ana.souza@nexo.com.br')).toBeInTheDocument();
    expect(within(region).getByText('Gerenciado pela TI')).toBeInTheDocument();
    expect(within(region).getByText('Financeiro')).toBeInTheDocument();
    expect(within(region).getByText('Funcionário')).toBeInTheDocument();
    expect(within(region).queryByRole('textbox')).not.toBeInTheDocument();
    expect(within(region).queryByRole('button', { name: /senha/i })).not.toBeInTheDocument();
  });

  it('renderiza os dados do analista com o perfil correspondente', () => {
    render(<ProfileDetailsCard user={fixtureProfileAnalyst} />);

    const region = screen.getByRole('region', { name: 'Dados de acesso' });
    expect(within(region).getByText('Rafael Lima')).toBeInTheDocument();
    expect(within(region).getByText('rafael.lima@nexo.com.br')).toBeInTheDocument();
    expect(within(region).getByText('Suporte N2')).toBeInTheDocument();
    expect(within(region).getByText('Analista')).toBeInTheDocument();
  });
});
