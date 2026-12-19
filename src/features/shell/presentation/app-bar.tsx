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
    <header className="flex min-w-0 items-center justify-between gap-gutter-md overflow-hidden border-b border-line bg-surface px-gutter-lg py-gutter-md">
      <div className="min-w-0 md:hidden">
        <BrandMark name={churchName} logoUrl={logoUrl} size={28} />
      </div>
      <div className="hidden min-w-0 md:block">
        <p className="truncate text-label-sm uppercase tracking-wide text-ink-2">
          {scopeLabel(scope)}
        </p>
        <p className="text-body-sm text-ink">Bienvenida de nuevo</p>
      </div>
      <div className="flex min-w-0 items-center gap-gutter-sm">
        <ScopePicker scope={scope} allowedScopes={allowedScopes} />
        <span
          className="max-w-[14rem] truncate rounded-full bg-primary-soft px-3 py-1.5 text-label-sm text-primary"
          title={userName}
        >
          {userName}
        </span>
        <span
          aria-hidden="true"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-tertiary text-on-tertiary font-label text-label-md"
        >
          {userName.trim().charAt(0).toUpperCase() || 'A'}
        </span>
        <LogoutButton />
      </div>
    </header>
  );
}
