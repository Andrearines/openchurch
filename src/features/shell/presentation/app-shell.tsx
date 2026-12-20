import type { ReactNode } from 'react';
import type { ActiveScope } from '../domain/active-scope';
import { AppBar } from './app-bar';
import { Breadcrumbs } from './breadcrumbs';
import { MobileNav } from './mobile-nav';
import { Sidebar } from './sidebar';

interface AppShellProps {
  churchName: string;
  logoUrl: string | null;
  userName: string;
  scope: ActiveScope;
  allowedScopes: readonly ActiveScope[];
  children: ReactNode;
}

export function AppShell({
  churchName,
  logoUrl,
  userName,
  scope,
  allowedScopes,
  children,
}: AppShellProps) {
  return (
    <div className="flex min-h-screen bg-background text-ink">
      <a
        href="#contenido-principal"
        className="sr-only focus:not-sr-only focus:absolute focus:left-gutter-lg focus:top-gutter-sm focus:z-[60] focus:min-h-11 focus:rounded focus:bg-primary focus:px-gutter-md focus:py-2 focus:text-on-primary focus:outline-none focus:ring-2 focus:ring-primary"
      >
        Saltar al contenido principal
      </a>
      <Sidebar churchName={churchName} logoUrl={logoUrl} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppBar
          churchName={churchName}
          logoUrl={logoUrl}
          userName={userName}
          scope={scope}
          allowedScopes={allowedScopes}
        />
        <MobileNav scope={scope} allowedScopes={allowedScopes} />
        <Breadcrumbs scope={scope} />
        <main
          id="contenido-principal"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1200px] min-w-0 px-gutter-lg py-gutter-xl focus:outline-none"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
