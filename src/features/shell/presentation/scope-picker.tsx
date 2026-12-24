'use client';

import { useId, useOptimistic, useState, useTransition } from 'react';
import { usePathname } from 'next/navigation';
import { setActiveScopeAction } from '../actions/set-active-scope-action';
import { scopeLabel, type ActiveScope } from '../domain/active-scope';
import { isNextRedirectError } from '../domain/navigation-error';

interface ScopePickerProps {
  scope: ActiveScope;
  allowedScopes: readonly ActiveScope[];
  className?: string;
}

const SCOPE_ERROR = 'No se pudo cambiar el ámbito. Inténtalo de nuevo.';
const SEDE_DEEP_LINK = /^\/admin\/sedes\/([^/]+)\/?$/;

function scopeKey(scope: ActiveScope): string {
  return scope.kind === 'global' ? 'global' : `sede:${scope.slug}`;
}

function resolveBaseScope(
  scope: ActiveScope,
  allowedScopes: readonly ActiveScope[],
  pathname: string | null,
): ActiveScope {
  if (!pathname) return scope;
  const match = SEDE_DEEP_LINK.exec(pathname);
  if (!match) return scope;
  return (
    allowedScopes.find(
      (option) => option.kind === 'sede' && option.slug === match[1],
    ) ?? scope
  );
}

function scopeOptionByValue(
  value: string,
  allowedScopes: readonly ActiveScope[],
  fallback: ActiveScope,
): ActiveScope {
  if (value === '') return { kind: 'global' };
  return (
    allowedScopes.find((option) => option.kind === 'sede' && option.slug === value) ?? fallback
  );
}

export function ScopePicker({ scope, allowedScopes, className = '' }: ScopePickerProps) {
  const pathname = usePathname();
  const alertId = useId();
  const baseScope = resolveBaseScope(scope, allowedScopes, pathname);
  const baseKey = scopeKey(baseScope);

  const [optimisticScope, setOptimisticScope] = useOptimistic(
    baseScope,
    (_current: ActiveScope, next: ActiveScope) => next,
  );
  const [isPending, startTransition] = useTransition();
  const [failure, setFailure] = useState<{ base: string; message: string } | null>(null);
  const [syncedBase, setSyncedBase] = useState(baseKey);

  if (syncedBase !== baseKey) {
    setSyncedBase(baseKey);
    setFailure(null);
  }

  const error = failure !== null && failure.base === baseKey ? failure.message : null;

  function handleChange(value: string) {
    const attemptBase = baseKey;
    const target = scopeOptionByValue(value, allowedScopes, baseScope);

    setFailure(null);
    startTransition(async () => {
      setOptimisticScope(target);
      try {
        const result = await setActiveScopeAction(value, pathname ?? undefined);
        if (!result.ok) {
          setFailure({ base: attemptBase, message: result.error });
        }
      } catch (nextError) {
        if (isNextRedirectError(nextError)) return;
        setFailure({ base: attemptBase, message: SCOPE_ERROR });
      }
    });
  }

  if (allowedScopes.length <= 1) return null;

  return (
    <div className="flex min-w-0 flex-col gap-gutter-xs">
      <select
        aria-label="Ámbito activo"
        aria-busy={isPending}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? alertId : undefined}
        value={optimisticScope.kind === 'global' ? '' : optimisticScope.slug}
        disabled={isPending}
        onChange={(event) => handleChange(event.currentTarget.value)}
        className={`max-w-[11rem] min-w-0 truncate rounded-full border border-line bg-primary-soft px-3 py-1.5 text-label-sm text-primary transition-colors duration-state-change ease-state-change focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60 ${className}`}
      >
        {allowedScopes.map((option) => (
          <option
            key={option.kind === 'global' ? 'global' : option.slug}
            value={option.kind === 'global' ? '' : option.slug}
          >
            {scopeLabel(option)}
          </option>
        ))}
      </select>
      {error ? (
        <p id={alertId} role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
