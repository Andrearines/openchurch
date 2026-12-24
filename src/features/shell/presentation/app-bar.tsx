import { ThemeToggle } from '@/components/ui/theme-toggle';
import { scopeLabel, type ActiveScope } from '../domain/active-scope';
import { BrandMark } from './brand-mark';
import { NavDrawer } from './nav-drawer';
import { ScopePicker } from './scope-picker';
import { UserMenu } from './user-menu';

interface AppBarProps {
  churchName: string;
  logoUrl: string | null;
  userName: string;
  scope: ActiveScope;
  allowedScopes: readonly ActiveScope[];
}

/** Cabecera de administración sin barra horizontal de navegación.
 *
 * D-068: en rutas /admin/* el sidebar persistente y el drawer móvil son la
 * única navegación. El AppBar conserva únicamente marca, ámbito,
 * selector de ámbito, tema y menú de usuario. El cierre de sesión vive en
 * el menú de usuario (y en el drawer móvil), nunca duplicado en la barra.
 */
export function AppBar({ churchName, logoUrl, userName, scope, allowedScopes }: AppBarProps) {
  return (
    <header className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-sm border-b border-line bg-surface px-gutter-lg py-gutter-sm">
      <div className="flex min-w-0 flex-1 items-center gap-gutter-sm">
        <div className="min-w-0 md:hidden">
          <BrandMark name={churchName} logoUrl={logoUrl} size={28} />
        </div>
        <div className="hidden min-w-0 md:block">
          <p className="truncate text-label-sm uppercase tracking-wide text-ink-2">
            {scopeLabel(scope)}
          </p>
          <p className="text-body-sm text-ink">Bienvenida de nuevo</p>
        </div>
      </div>
      <div className="flex min-w-0 shrink-0 flex-wrap items-center justify-end gap-gutter-sm">
        <NavDrawer scope={scope} allowedScopes={allowedScopes} />
        <ScopePicker scope={scope} allowedScopes={allowedScopes} className="min-h-11" />
        <UserMenu userName={userName} />
        <ThemeToggle />
      </div>
    </header>
  );
}
