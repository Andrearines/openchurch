'use client';

import { useTransition } from 'react';
import { setActiveScopeAction } from '../actions/set-active-scope-action';
import { scopeLabel, type ActiveScope } from '../domain/active-scope';

interface ScopePickerProps {
  scope: ActiveScope;
  allowedScopes: readonly ActiveScope[];
  className?: string;
}

export function ScopePicker({ scope, allowedScopes, className = '' }: ScopePickerProps) {
  const [pending, startTransition] = useTransition();

  if (allowedScopes.length <= 1) return null;

  return (
    <select
      aria-label="Ámbito activo"
      defaultValue={scope.kind === 'global' ? '' : scope.slug}
      disabled={pending}
      onChange={(event) => {
        const value = event.currentTarget.value;
        startTransition(() => setActiveScopeAction(value));
      }}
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
  );
}
