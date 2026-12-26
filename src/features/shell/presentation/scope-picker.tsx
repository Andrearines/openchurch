'use client';

import { useEffect, useState, useTransition } from 'react';
import { usePathname } from 'next/navigation';
import { setActiveScopeAction } from '../actions/set-active-scope-action';
import {
  scopeLabel,
  type ActiveScope,
  type SedeScope,
} from '../domain/active-scope';
import { isNextRedirectError } from '../domain/navigation-error';

interface ScopePickerProps {
  scope: ActiveScope;
  allowedScopes: readonly ActiveScope[];
  className?: string;
}

const ERROR_ALERT_ID = 'scope-picker-alert';
const SEDE_DEEP_LINK = /^\/admin\/sedes\/([^/]+)\/?$/;

function isSedeScope(scope: ActiveScope): scope is SedeScope {
  return scope.kind === 'sede';
}

/** Cuando hay un deep-link /admin/sedes/<slug>, el select parte de esa sede
 * aunque el scope recibido por props sea global. */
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

export function ScopePicker({ scope, allowedScopes, className = '' }: ScopePickerProps) {
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [tempScope, setTempScope] = useState<ActiveScope | null>(null);
  const [prevScopeKey, setPrevScopeKey] = useState<string | null>(null);

  const baseScope = resolveBaseScope(scope, allowedScopes, pathname);
  const currentKey =
    baseScope.kind === 'global' ? 'global' : `sede:${baseScope.slug}`;

  // Cuando las props de scope cambian (p. ej. el servidor notifica un nuevo ámbito),
  // resetear el valor optimista y sincronizar con el valor real.
  useEffect(() => {
    if (prevScopeKey !== currentKey) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTempScope(null);
      setError(null);
      setPrevScopeKey(currentKey);
    }
  }, [scope, baseScope, currentKey, prevScopeKey, pathname]);

  const displayScope = tempScope ?? baseScope;

  function handleChange(value: string) {
    const target: ActiveScope =
      value === ''
        ? { kind: 'global' }
        : allowedScopes.find(
            (s) => s.kind === 'sede' && s.slug === value,
          ) ?? baseScope;

    setError(null);
    setTempScope(target);
    startTransition(async () => {
      try {
        const result = await setActiveScopeAction(value, pathname);
        if (!result.ok) {
          setTempScope(null);
          setError(result.error);
        }
      } catch (nextError) {
        if (isNextRedirectError(nextError)) return;
        setTempScope(null);
        setError('No se pudo cambiar el ámbito. Inténtalo de nuevo.');
      }
    });
  }

  const isChanging =
    isPending && tempScope !== null;

  if (allowedScopes.length <= 1) return null;

  return (
    <div className="flex min-w-0 flex-col gap-gutter-xs">
      <select
        aria-label="Ámbito activo"
        aria-busy={isChanging}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? ERROR_ALERT_ID : undefined}
        value={displayScope.kind === 'global' ? '' : displayScope.slug}
        disabled={isChanging}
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
        <p id={ERROR_ALERT_ID} role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
