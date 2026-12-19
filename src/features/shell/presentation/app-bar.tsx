import { ThemeToggle } from '@/components/ui/theme-toggle';
import { LogoutButton } from '@/features/auth/presentation/logout-button';
import { scopeLabel, type ActiveScope } from '../domain/active-scope';
import { BrandMark } from './brand-mark';
import { ScopePicker } from './scope-picker';

interface AppBarProps {
  churchName: string;
  logoUrl: string | null;
  userName: string;
  scope: ActiveScope;
  allowedScopes: readonly ActiveScope[];
}

export function AppBar({ churchName, logoUrl, userName, scope, allowedScopes }: AppBarProps) {
  return (
    <header className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-sm border-b border-line bg-surface px-gutter-lg py-gutter-sm">
      <div className="min-w-0 md:hidden">
        <BrandMark name={churchName} logoUrl={logoUrl} size={28} />
      </div>
      <div className="hidden min-w-0 md:block">
        <p className="truncate text-label-sm uppercase tracking-wide text-ink-2">
          {scopeLabel(scope)}
        </p>
        <p className="text-body-sm text-ink">Bienvenida de nuevo</p>
      </div>
      <div className="flex min-w-0 shrink-0 flex-wrap items-center justify-end gap-gutter-sm">
        <ScopePicker scope={scope} allowedScopes={allowedScopes} className="min-h-11" />
        <span
          className="hidden max-w-[14rem] truncate rounded-full bg-primary-soft px-3 py-1.5 text-label-sm text-primary sm:inline-block"
          title={userName}
        >
          {userName}
        </span>
        <span
          aria-hidden="true"
          className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tertiary text-on-tertiary font-label text-label-md sm:flex"
        >
          {userName.trim().charAt(0).toUpperCase() || 'A'}
        </span>
        <ThemeToggle />
        <LogoutButton />
      </div>
    </header>
  );
}
