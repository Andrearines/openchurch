'use client';

import { Menu } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useState } from 'react';
import { Drawer } from '@/components/ui/drawer';
import { IconButton } from '@/components/ui/icon-button';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { BrandMark } from '@/features/shell/presentation/brand-mark';

interface PublicNavBarProps {
  name: string;
  logoUrl: string | null;
}

const PUBLIC_NAV_ITEMS: readonly { label: string; href: string }[] = [
  { label: 'Inicio', href: '/web' },
  { label: 'Prédicas', href: '/web/predicas' },
  { label: 'Eventos', href: '/web/eventos' },
  { label: 'Blog', href: '/web/blog' },
  { label: 'Proyectos', href: '/web/proyectos' },
  { label: 'Sedes', href: '/web#sedes' },
  { label: 'Ofrendar', href: '/web/ofrendar' },
];

const SEDE_ROUTE = /^\/web\/[^/]+$/;

function isPublicNavItemActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  const clean = href.replace(/#.*$/, '');
  if (clean === '/web') {
    return href.includes('#') ? SEDE_ROUTE.test(pathname) : pathname === '/web';
  }
  if (pathname === clean) return true;
  return pathname.startsWith(`${clean}/`);
}

export function PublicNavBar({ name, logoUrl }: PublicNavBarProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <nav aria-label="Navegación del sitio" className="sticky top-0 z-20 border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-gutter-md px-gutter-lg py-gutter-sm">
          <Link
            href="/web"
            aria-label={`Inicio de ${name}`}
            className="inline-flex min-h-11 min-w-0 items-center rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <BrandMark name={name} logoUrl={logoUrl} />
          </Link>
          <div className="flex min-w-0 flex-wrap items-center gap-gutter-xs">
            <div className="hidden md:flex flex-wrap items-center gap-gutter-xs">
              {PUBLIC_NAV_ITEMS.map((item) => {
                const active = isPublicNavItemActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`inline-flex min-h-11 min-w-0 items-center rounded px-2 text-body-md text-ink-2 transition-colors duration-state-change ease-state-change hover:text-primary ${active ? 'text-primary font-medium' : ''} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Abrir menú de navegación"
              aria-expanded={open}
              className="md:hidden inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded border border-line bg-surface text-ink-2 transition-colors duration-state-change ease-state-change hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Menu size={20} strokeWidth={1.6} aria-hidden="true" />
              <span className="sr-only">Abrir menú de navegación</span>
            </button>
          </div>
        </div>
      </nav>
      <Drawer
        open={open}
        onClose={close}
        title="Menú del sitio"
        footer={<ThemeToggle className="mt-gutter-md" />}
      >
        {PUBLIC_NAV_ITEMS.map((item) => {
          const active = isPublicNavItemActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              onClick={close}
              className="block min-w-0 break-words rounded border border-line bg-surface-2 px-gutter-md py-gutter-md text-body-md text-ink transition-colors duration-state-change ease-state-change hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {item.label}
            </Link>
          );
        })}
      </Drawer>
    </>
  );
}
