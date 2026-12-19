'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ActiveScope } from '../domain/active-scope';
import { NAV_ITEMS } from './nav-items';
import { ScopePicker } from './scope-picker';

interface MobileNavProps {
  scope: ActiveScope;
  allowedScopes: readonly ActiveScope[];
}

export function MobileNav({ scope, allowedScopes }: MobileNavProps) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegación principal"
      className="flex gap-gutter-sm overflow-x-auto border-b border-line bg-surface px-gutter-md py-gutter-sm md:hidden"
    >
      <div className="shrink-0">
        <ScopePicker scope={scope} allowedScopes={allowedScopes} />
      </div>
      {NAV_ITEMS.map((item) => {
        const active =
          pathname === item.href || (item.href === '/admin/panel' && pathname === '/admin');
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={`shrink-0 rounded-full px-3 py-1.5 text-label-sm transition-colors duration-state-change ease-state-change ${
              active ? 'bg-primary text-on-primary' : 'bg-surface-2 text-ink-2'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
