'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isNavItemActive, NAV_ITEMS } from './nav-items';

/** Barra horizontal de escritorio: mismos destinos y activo que el sidebar. */
export function NavBar() {
  const pathname = usePathname();

  return (
    <nav aria-label="Navegación superior" className="hidden min-w-0 flex-1 md:flex">
      <ul className="flex min-w-0 items-center gap-1 overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const active = isNavItemActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-11 items-center gap-gutter-xs rounded px-3 text-label-sm whitespace-nowrap transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  active
                    ? 'bg-primary text-on-primary'
                    : 'text-ink-2 hover:bg-surface-2 hover:text-ink'
                }`}
              >
                <Icon size={16} strokeWidth={1.6} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
