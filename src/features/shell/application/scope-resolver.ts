import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import type { SessionUser } from '@/features/auth/domain/session';
import { PrismaSedeRepository, type SedeRepository } from '@/features/sedes/data/sede-repository';
import type { Sede } from '@/features/sedes/domain/sede';
import { cookies } from 'next/headers';
import {
  SCOPE_COOKIE_NAME,
  type ActiveScope,
  type GlobalScope,
} from '../domain/active-scope';

const GLOBAL: GlobalScope = { kind: 'global' };

export interface ScopeResolution {
  scope: ActiveScope;
  allowed: ActiveScope[];
  error: 'forbidden' | null;
}

function toSedeScope(sede: Sede): ActiveScope {
  return { kind: 'sede', slug: sede.slug, sedeId: sede.id, name: sede.name };
}

export async function resolveActiveScope(
  input: { user: SessionUser | null; cookieSlug: string | null; forcedSlug?: string },
  dependencies: { sedes: SedeRepository },
): Promise<ScopeResolution> {
  const allSedes = await dependencies.sedes.list();
  const allowed: ActiveScope[] = [];

  if (input.user && AuthorizationService.can(input.user, 'viewSedeReports', null)) {
    allowed.push(GLOBAL, ...allSedes.map(toSedeScope));
  } else if (input.user?.sedeId) {
    const own = allSedes.find(
      (sede) =>
        sede.id === input.user?.sedeId &&
        AuthorizationService.can(input.user, 'viewSedeReports', sede.id),
    );
    if (own) allowed.push(toSedeScope(own));
  }

  const fallback = allowed[0] ?? GLOBAL;

  if (input.forcedSlug !== undefined) {
    const requested = allowed.find(
      (scope) => scope.kind === 'sede' && scope.slug === input.forcedSlug,
    );
    return requested
      ? { scope: requested, allowed, error: null }
      : { scope: fallback, allowed, error: 'forbidden' };
  }

  if (input.cookieSlug) {
    const fromCookie = allowed.find(
      (scope) => scope.kind === 'sede' && scope.slug === input.cookieSlug,
    );
    return { scope: fromCookie ?? fallback, allowed, error: null };
  }

  return { scope: fallback, allowed, error: null };
}

export async function resolveScopeFromRequest(
  forcedSlug?: string,
): Promise<ScopeResolution> {
  const store = await cookies();
  const user = await getCurrentUser(store.get(SESSION_COOKIE_NAME)?.value);
  return resolveActiveScope(
    {
      user,
      cookieSlug: store.get(SCOPE_COOKIE_NAME)?.value ?? null,
      forcedSlug,
    },
    { sedes: new PrismaSedeRepository() },
  );
}
