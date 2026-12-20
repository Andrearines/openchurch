'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ActiveScope } from '../domain/active-scope';
import { buildBreadcrumbs } from './breadcrumb-builder';

/** Migas visibles en todas las páginas admin, derivadas de usePathname y del ámbito. */
export function Breadcrumbs({ scope }: { scope: ActiveScope }) {
  const pathname = usePathname();
  const crumbs = buildBreadcrumbs(pathname, scope);

  if (crumbs.length === 0) return null;

  return (
    <nav aria-label="Migas de pan" className="min-w-0 border-b border-line px-gutter-lg py-gutter-xs">
      <ol className="flex min-w-0 flex-wrap items-center gap-gutter-xs">
        {crumbs.map((crumb, index) => (
          <li key={`${crumb.href ?? crumb.label}-${index}`} className="flex min-w-0 items-center gap-gutter-xs">
            {index > 0 ? (
              <ChevronRight size={14} strokeWidth={1.6} aria-hidden="true" className="shrink-0 text-ink-2" />
            ) : null}
            {crumb.href ? (
              <Link
                href={crumb.href}
                className="inline-flex min-h-11 min-w-0 items-center rounded px-1 text-body-sm text-ink-2 transition-colors duration-state-change ease-state-change hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {crumb.label}
              </Link>
            ) : (
              <span aria-current="page" className="min-w-0 truncate px-1 text-body-sm text-ink">
                {crumb.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
