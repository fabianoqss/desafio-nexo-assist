import type { UserResponse } from '@nexo/contracts';
import { buildAppNavItems } from '../../../shared/layout/app-nav.ts';
import { AppShell } from '../../../shared/layout/app-shell.tsx';
import { ProfileDetailsCard } from '../components/profile-details-card.tsx';
import { fixtureProfileEmployee } from '../fixtures/profile-fixtures.ts';

export interface ProfilePageProps {
  user?: UserResponse;
  onLogout?: () => void;
}

const noop = () => undefined;

export function ProfilePage({ user = fixtureProfileEmployee, onLogout = noop }: ProfilePageProps) {
  return (
    <AppShell
      user={user}
      navItems={buildAppNavItems(user.role, 'profile')}
      breadcrumbRoot="Service desk de TI"
      breadcrumbCurrent="Meu perfil"
      onLogout={onLogout}
    >
      <div className="flex-1 overflow-y-auto px-5 py-8 sm:px-10 sm:py-12">
        <div className="mx-auto flex w-full max-w-[600px] flex-col gap-8">
          <header className="flex flex-col gap-1.5">
            <h1 className="text-[24px] leading-tight font-bold tracking-[-0.4px] text-ink">
              Meu perfil
            </h1>
            <p className="text-[14.5px] font-normal text-muted">
              Seus dados de acesso ao service desk de TI.
            </p>
          </header>

          <ProfileDetailsCard user={user} />
        </div>
      </div>
    </AppShell>
  );
}
