import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';

interface TopBarProps {
  breadcrumbRoot: string;
  breadcrumbCurrent: string;
  leadingSlot?: ReactNode;
  rightSlot?: ReactNode;
}

export function TopBar({ breadcrumbRoot, breadcrumbCurrent, leadingSlot, rightSlot }: TopBarProps) {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-4 sm:px-8">
      <div className="flex min-w-0 items-center gap-3">
        {leadingSlot}
        <nav aria-label="Localização" className="flex min-w-0 items-center gap-2 text-[13.5px]">
          <span className="truncate text-muted">{breadcrumbRoot}</span>
          <ChevronRight aria-hidden className="size-3.5 shrink-0 text-muted" />
          <span className="truncate font-semibold text-ink">{breadcrumbCurrent}</span>
        </nav>
      </div>
      {rightSlot ? <div className="flex shrink-0 items-center gap-2.5">{rightSlot}</div> : null}
    </header>
  );
}
