'use client';

import { Menu } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Drawer } from '@/components/ui/drawer';
import { IconButton } from '@/components/ui/icon-button';
import type { ActiveScope } from '../domain/active-scope';
import { isNavItemActive, NAV_ITEMS } from './nav-items';
import { ScopePicker } from './scope-picker';
import { LogoutButton } from '@/features/auth/presentation/logout-button';

interface NavDrawerProps {
  scope: ActiveScope;
  allowedScopes: readonly ActiveScope[];
}

/** Disparador y drawer móvil: mismo inventario de destinos que barra y sidebar,
 *  más la acción de cierre de sesión (no es un destino de navegación). */
export function NavDrawer({ scope, allowedScopes }: NavDrawerProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <>
      <IconButton
        label="Abrir menú de navegación"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="md:hidden"
      >
        <Menu size={20} strokeWidth={1.6} />
      </IconButton>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="Menú de navegación"
        dragToClose
      >
        <div className="flex min-w-0 flex-col gap-gutter-md">
          <div className="min-w-0">
            <ScopePicker scope={scope} allowedScopes={allowedScopes} className="min-h-11" />
          </div>
          <nav aria-label="Navegación del menú" className="flex min-w-0 flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = isNavItemActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-11 min-w-0 items-center gap-gutter-sm rounded px-3 py-2.5 text-body-md transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    active ? 'bg-primary text-on-primary' : 'text-ink-2 hover:bg-surface-2 hover:text-ink'
                  }`}
                >
                  <Icon size={18} strokeWidth={1.6} />
                  <span className="min-w-0 truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
          <section aria-label="Cuenta" className="flex min-w-0 flex-col gap-1 pt-gutter-sm border-t border-line">
            <LogoutButton
              className="min-h-11 w-full justify-start text-label-sm"
              onClose={() => setOpen(false)}
            />
          </section>
        </div>
      </Drawer>
    </>
  );
}
