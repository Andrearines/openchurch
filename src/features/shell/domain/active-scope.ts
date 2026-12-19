export const SCOPE_COOKIE_NAME = 'openchurch_scope';

export interface GlobalScope {
  kind: 'global';
}

export interface SedeScope {
  kind: 'sede';
  slug: string;
  sedeId: string;
  name: string;
}

export type ActiveScope = GlobalScope | SedeScope;

export function isActiveScope(value: unknown): value is ActiveScope {
  if (typeof value !== 'object' || value === null) return false;
  const scope = value as Partial<ActiveScope>;
  if (scope.kind === 'global') return true;
  return (
    scope.kind === 'sede' &&
    typeof scope.slug === 'string' &&
    typeof scope.sedeId === 'string' &&
    typeof scope.name === 'string'
  );
}

export function scopeSedeId(scope: ActiveScope): string | null {
  return scope.kind === 'sede' ? scope.sedeId : null;
}

export function scopeLabel(scope: ActiveScope): string {
  return scope.kind === 'global' ? 'Global' : scope.name;
}
