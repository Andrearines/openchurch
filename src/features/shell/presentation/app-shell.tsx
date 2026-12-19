import type { ReactNode } from 'react';
import type { ActiveScope } from '../domain/active-scope';
import { AppBar } from './app-bar';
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
        <main className="mx-auto w-full max-w-[1200px] px-gutter-lg py-gutter-xl">{children}</main>
      </div>
    </div>
  );
}
