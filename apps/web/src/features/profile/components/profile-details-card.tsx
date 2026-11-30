import type { UserResponse } from '@nexo/contracts';
import type { UserRole } from '@nexo/domain';
import { Lock } from 'lucide-react';

export interface ProfileDetailsCardProps {
  user: UserResponse;
}

const ROLE_LABELS: Record<UserRole, string> = {
  EMPLOYEE: 'Funcionário',
  ANALYST: 'Analista',
};

export function ProfileDetailsCard({ user }: ProfileDetailsCardProps) {
  const detailRows: readonly { label: string; value: string }[] = [
    { label: 'Departamento', value: user.department },
    { label: 'Perfil de acesso', value: ROLE_LABELS[user.role] },
  ];

  return (
    <section
      aria-label="Dados de acesso"
      className="w-full overflow-hidden rounded-2xl border border-card-border bg-surface shadow-[0_1px_2px_#1b24310d,0_6px_18px_#1b24310a]"
    >
      <dl className="divide-y divide-line">
        <div className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-center sm:gap-4 sm:px-6 sm:py-5">
          <dt className="w-40 shrink-0 text-[13.5px] font-normal text-muted">Nome</dt>
          <dd className="min-w-0 flex-1 text-[14.5px] font-medium text-ink">{user.name}</dd>
        </div>

        <div className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-center sm:gap-4 sm:px-6 sm:py-5">
          <dt className="w-40 shrink-0 text-[13.5px] font-normal text-muted">E-mail corporativo</dt>
          <dd className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <span className="truncate text-[14.5px] font-medium text-ink">{user.email}</span>
            <span className="inline-flex shrink-0 items-center gap-[5px] text-[12.5px] font-normal text-muted">
              <Lock aria-hidden className="size-[13px] shrink-0 text-muted" />
              <span>Gerenciado pela TI</span>
            </span>
          </dd>
        </div>

        {detailRows.map((row) => (
          <div
            key={row.label}
            className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-center sm:gap-4 sm:px-6 sm:py-5"
          >
            <dt className="w-40 shrink-0 text-[13.5px] font-normal text-muted">{row.label}</dt>
            <dd className="min-w-0 flex-1 text-[14.5px] font-medium text-ink">{row.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
