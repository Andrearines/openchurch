'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BrandMark } from './brand-mark';
import { NAV_ITEMS } from './nav-items';

interface SidebarProps {
  churchName: string;
  logoUrl: string | null;
}

export function Sidebar({ churchName, logoUrl }: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-surface md:flex">
      <div className="border-b border-line px-gutter-lg py-gutter-lg">
        <BrandMark name={churchName} logoUrl={logoUrl} />
      </div>
      <nav aria-label="Navegación principal" className="flex min-w-0 flex-col gap-1 overflow-y-auto p-gutter-md">
        {NAV_ITEMS.map((item) => {
          const active =
            pathname === item.href || (item.href === '/admin/panel' && pathname === '/admin');
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`flex min-w-0 items-center gap-gutter-sm rounded px-3 py-2.5 text-body-md transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                active
                  ? 'bg-primary text-on-primary'
                  : 'text-ink-2 hover:bg-surface-2 hover:text-ink'
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={item.iconPath} />
              </svg>
              <span className="min-w-0 truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <p className="mt-auto break-words border-t border-line px-gutter-lg py-gutter-md text-body-sm text-ink-2">
        OpenChurch · Panel de administración
      </p>
    </aside>
  );
}
