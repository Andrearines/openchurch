'use server';

import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { PrismaSedeRepository } from '@/features/sedes/data/sede-repository';
import { SlugService } from '@/features/sedes/domain/slug';
import { isNextRedirectError } from '@/features/shell/domain/navigation-error';
import { revalidateAdminLayout } from '@/lib/cache/revalidate-cms';
import { resolveCookieSecure } from '@/lib/http/cookie-secure';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { resolveActiveScope } from '../application/scope-resolver';
import { SCOPE_COOKIE_NAME, type ActiveScope } from '../domain/active-scope';

export type SetActiveScopeResult = { ok: true } | { ok: false; error: string };

type CookieStore = Awaited<ReturnType<typeof cookies>>;

type ScopeCommit =
  | { ok: true; destination: string | null }
  | { ok: false; error: string };

const SCOPE_ERROR = 'No se pudo cambiar el ámbito. Inténtalo de nuevo.';
const NO_SESSION_ERROR = 'No tienes una sesión activa.';
const SCOPE_UNAVAILABLE_ERROR = 'El ámbito solicitado no está disponible.';
const SEDE_DEEP_LINK = /^\/admin\/sedes\/([^/]+)\/?$/;

const slugService = new SlugService();

function scopeCookieOptions(secure: boolean) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure,
    path: '/',
  };
}

function parseRequestedSlug(slug: string): string | null {
  const trimmed = typeof slug === 'string' ? slug.trim() : '';
  if (trimmed === '') return '';
  const normalized = slugService.normalize(trimmed);
  return slugService.isValid(normalized) ? normalized : null;
}

function deepLinkDestination(
  pathname: string | undefined,
  scope: ActiveScope,
  acceptedSlug: string,
): string | null {
  if (typeof pathname !== 'string') return null;
  const match = SEDE_DEEP_LINK.exec(pathname);
  if (!match) return null;
  if (scope.kind === 'global') return '/admin/panel';
  return acceptedSlug === match[1] ? null : `/admin/sedes/${acceptedSlug}`;
}

function restoreScopeCookie(
  store: CookieStore,
  previousValue: string | undefined,
  secure: boolean,
): void {
  try {
    if (previousValue === undefined) {
      store.delete(SCOPE_COOKIE_NAME);
    } else {
      store.set(SCOPE_COOKIE_NAME, previousValue, scopeCookieOptions(secure));
    }
  } catch {
    // La compensación es best-effort: el error original se informa igualmente.
  }
}

async function commitActiveScope(
  slug: string,
  currentPathname: string | undefined,
): Promise<ScopeCommit> {
  try {
    const store = await cookies();
    const user = await getCurrentUser(store.get(SESSION_COOKIE_NAME)?.value);
    if (!user) return { ok: false, error: NO_SESSION_ERROR };

    const requested = parseRequestedSlug(slug);
    if (requested === null) return { ok: false, error: SCOPE_UNAVAILABLE_ERROR };

    const resolution = await resolveActiveScope(
      {
        user,
        cookieSlug: null,
        ...(requested ? { forcedSlug: requested } : {}),
      },
      { sedes: new PrismaSedeRepository() },
    );

    if (resolution.error === 'forbidden') {
      return { ok: false, error: SCOPE_UNAVAILABLE_ERROR };
    }

    const accepted = resolution.scope;
    const acceptedSlug = accepted.kind === 'sede' ? accepted.slug : '';
    if (acceptedSlug !== requested) {
      return { ok: false, error: SCOPE_UNAVAILABLE_ERROR };
    }

    const previousValue = store.get(SCOPE_COOKIE_NAME)?.value;
    const secure = resolveCookieSecure(await headers());
    try {
      if (requested === '') {
        store.delete(SCOPE_COOKIE_NAME);
      } else {
        store.set(SCOPE_COOKIE_NAME, requested, scopeCookieOptions(secure));
      }
    } catch (error) {
      if (isNextRedirectError(error)) throw error;
      return { ok: false, error: SCOPE_ERROR };
    }

    try {
      revalidateAdminLayout();
    } catch (error) {
      if (isNextRedirectError(error)) throw error;
      restoreScopeCookie(store, previousValue, secure);
      return { ok: false, error: SCOPE_ERROR };
    }

    return {
      ok: true,
      destination: deepLinkDestination(currentPathname, accepted, acceptedSlug),
    };
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    return { ok: false, error: SCOPE_ERROR };
  }
}

export async function setActiveScopeAction(
  slug: string,
  currentPathname?: string,
): Promise<SetActiveScopeResult> {
  const result = await commitActiveScope(slug, currentPathname);
  if (!result.ok) return result;
  if (result.destination) redirect(result.destination);
  return { ok: true };
}
