import type { UserResponse } from '@nexo/contracts';
import { LogOut, Menu, X, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { NexoMark } from '../brand/nexo-mark.tsx';
import { TopBar } from './top-bar.tsx';

export interface AppNavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  to?: string;
  active?: boolean;
  onSelect?: () => void;
}

interface AppShellProps {
  user: Pick<UserResponse, 'name' | 'email'>;
  navItems: readonly AppNavItem[];
  breadcrumbRoot: string;
  breadcrumbCurrent: string;
  topBarRight?: ReactNode;
  onLogout: () => void;
  children: ReactNode;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return 'NX';
  }
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return `${first}${last}`.toUpperCase();
}

function SidebarContent({
  user,
  navItems,
  onLogout,
  onNavigate,
}: {
  user: Pick<UserResponse, 'name' | 'email'>;
  navItems: readonly AppNavItem[];
  onLogout: () => void;
  onNavigate?: () => void;
}) {
  const initials = getInitials(user.name);

  return (
    <div className="flex h-full w-full flex-col px-3.5 pt-5 pb-3.5">
      <div className="flex items-center gap-2.5 px-2">
        <NexoMark className="size-5 shrink-0 text-mark" />
        <span className="text-[16px] font-bold tracking-[-0.2px] whitespace-nowrap text-ink">
          Nexo Assist
        </span>
      </div>

      <nav aria-label="Navegação principal" className="mt-[22px] flex flex-col gap-0.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.active === true;
          const itemClasses = `flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
            isActive
              ? 'bg-link-soft font-semibold text-link'
              : 'font-medium text-ink-soft hover:bg-subtle'
          }`;
          const iconClasses = `size-4 shrink-0 ${isActive ? 'text-link' : 'text-muted'}`;

          if (item.to) {
            return (
              <Link
                key={item.id}
                to={item.to}
                aria-current={isActive ? 'page' : undefined}
                onClick={onNavigate}
                className={itemClasses}
              >
                <Icon aria-hidden className={iconClasses} />
                <span>{item.label}</span>
              </Link>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                item.onSelect?.();
                onNavigate?.();
              }}
              className={itemClasses}
            >
              <Icon aria-hidden className={iconClasses} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="flex-1" />

      <div className="flex items-center gap-2.5 border-t border-line px-2 pt-3.5 pb-1">
        <div
          aria-hidden
          className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-link-soft text-[12.5px] font-bold text-link"
        >
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-semibold text-ink">{user.name}</p>
          <p className="truncate text-[11.5px] text-muted">{user.email}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={onLogout}
        className="mt-0.5 flex h-[34px] w-full items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] font-medium text-ink-soft transition hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <LogOut aria-hidden className="size-4 shrink-0 text-muted" />
        <span>Sair</span>
      </button>
    </div>
  );
}

export function AppShell({
  user,
  navItems,
  breadcrumbRoot,
  breadcrumbCurrent,
  topBarRight,
  onLogout,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-surface">
      <aside
        aria-label="Menu lateral"
        className="hidden w-[232px] shrink-0 border-r border-line bg-surface md:flex"
      >
        <SidebarContent user={user} navItems={navItems} onLogout={onLogout} />
      </aside>

      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={() => {
              setMobileMenuOpen(false);
            }}
            className="fixed inset-0 bg-navy/35"
          />
          <aside
            aria-label="Menu lateral móvel"
            className="relative z-10 flex h-full w-[252px] flex-col border-r border-line bg-surface shadow-lg"
          >
            <div className="flex justify-end px-3 pt-3">
              <button
                type="button"
                aria-label="Fechar menu"
                onClick={() => {
                  setMobileMenuOpen(false);
                }}
                className="flex size-8 items-center justify-center rounded-lg text-muted hover:bg-subtle focus-visible:outline-2 focus-visible:outline-brand"
              >
                <X aria-hidden className="size-4" />
              </button>
            </div>
            <SidebarContent
              user={user}
              navItems={navItems}
              onLogout={onLogout}
              onNavigate={() => {
                setMobileMenuOpen(false);
              }}
            />
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          breadcrumbRoot={breadcrumbRoot}
          breadcrumbCurrent={breadcrumbCurrent}
          leadingSlot={
            <button
              type="button"
              aria-label="Abrir menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => {
                setMobileMenuOpen(true);
              }}
              className="flex size-9 items-center justify-center rounded-lg border border-line text-ink-soft hover:bg-subtle focus-visible:outline-2 focus-visible:outline-brand md:hidden"
            >
              <Menu aria-hidden className="size-4" />
            </button>
          }
          rightSlot={topBarRight}
        />
        <main className="flex min-h-0 flex-1 flex-col">{children}</main>
      </div>
    </div>
  );
}
