import type { UserRole } from '@nexo/domain';
import { Headset, MessageSquare, UserRound } from 'lucide-react';
import type { AppNavItem } from './app-shell.tsx';

export type AppSection = 'chat' | 'console' | 'profile';

export function buildAppNavItems(role: UserRole, activeSection: AppSection): readonly AppNavItem[] {
  const primaryItem: AppNavItem =
    role === 'ANALYST'
      ? {
          id: 'console',
          label: 'Console',
          icon: Headset,
          to: '/console',
          active: activeSection === 'console',
        }
      : {
          id: 'chat',
          label: 'Atendimento',
          icon: MessageSquare,
          to: '/chat',
          active: activeSection === 'chat',
        };

  return [
    primaryItem,
    {
      id: 'profile',
      label: 'Meu perfil',
      icon: UserRound,
      to: '/perfil',
      active: activeSection === 'profile',
    },
  ];
}
