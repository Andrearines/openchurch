import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionUser } from '@/features/auth/domain/session';
import { makeSede } from '@/features/sedes/__tests__/fixtures';
import type { Sede } from '@/features/sedes/domain/sede';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';
import { SCOPE_COOKIE_NAME } from '../../domain/active-scope';

const SCOPE_ERROR = 'No se pudo cambiar el ámbito. Inténtalo de nuevo.';
const UNAVAILABLE_ERROR = 'El ámbito solicitado no está disponible.';
const NO_SESSION_ERROR = 'No tienes una sesión activa.';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  sessionToken: 'tok' as string | undefined,
  scopeCookie: undefined as string | undefined,
  cookieReadError: null as Error | null,
  sessionError: null as Error | null,
  repoError: null as Error | null,
  setError: null as Error | null,
  revalidateError: null as Error | null,
  sedes: null as Sede[] | null,
  events: [] as string[],
  headerEntries: [] as [string, string][],
  get: vi.fn(),
  set: vi.fn(),
  delete: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: state.get, set: state.set, delete: state.delete })),
  headers: vi.fn(async () => new Headers(state.headerEntries)),
}));
vi.mock('next/cache', () => ({
  revalidatePath: vi.fn((path: string, type?: string) => {
    state.events.push(`revalidate:${path}:${type ?? ''}`);
    if (state.revalidateError) throw state.revalidateError;
  }),
}));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => {
    if (state.sessionError) throw state.sessionError;
    return state.user;
  }),
}));
vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    sede: {
      findMany: async () => {
        if (state.repoError) throw state.repoError;
        return (state.sedes ?? []).map((sede) => ({ ...sede }));
      },
    },
  },
}));
vi.mock('next/navigation', () => ({
  redirect: vi.fn((path: string) => {
    state.events.push(`redirect:${path}`);
    throw Object.assign(new Error('NEXT_REDIRECT'), {
      digest: `NEXT_REDIRECT;push;${path};307;`,
    });
  }),
}));

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { cookies } from 'next/headers';
import { setActiveScopeAction } from '../set-active-scope-action';

const INITIAL_PATHNAME = '/admin/panel';

describe('setActiveScopeAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.user = superadmin;
    state.sessionToken = 'tok';
    state.scopeCookie = undefined;
    state.cookieReadError = null;
    state.sessionError = null;
    state.repoError = null;
    state.setError = null;
    state.revalidateError = null;
    state.sedes = [
      makeSede({ id: 'sede-1', slug: 'sede-a', name: 'Sede A' }),
      makeSede({ id: 'sede-2', slug: 'sede-b', name: 'Sede B', isMain: false }),
    ];
    state.events = [];
    state.headerEntries = [];

    state.get.mockImplementation((name: string) => {
      if (state.cookieReadError) throw state.cookieReadError;
      if (name === 'openchurch_session') {
        return state.sessionToken ? { name, value: state.sessionToken } : undefined;
      }
      if (name === SCOPE_COOKIE_NAME) {
        return state.scopeCookie === undefined
          ? undefined
          : { name, value: state.scopeCookie };
      }
      return undefined;
    });
    state.set.mockImplementation((name: string, value: string) => {
      state.events.push(`cookie:set:${name}`);
      if (state.setError) throw state.setError;
      if (name === SCOPE_COOKIE_NAME) state.scopeCookie = value;
    });
    state.delete.mockImplementation((name: string) => {
      state.events.push(`cookie:delete:${name}`);
      if (name === SCOPE_COOKIE_NAME) state.scopeCookie = undefined;
    });
  });

  afterEach(() => {
    delete process.env.OPENCHURCH_COOKIE_SECURE;
  });

  it('el superadmin elige una sede en un módulo: escribe cookie, revalida layout admin y no redirige', async () => {
    const result = await setActiveScopeAction('sede-b', '/admin/proyectos');

    expect(result).toEqual({ ok: true });
    expect(state.set).toHaveBeenCalledWith(SCOPE_COOKIE_NAME, 'sede-b', {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      path: '/',
    });
    expect(revalidatePath).toHaveBeenCalledTimes(1);
    expect(revalidatePath).toHaveBeenCalledWith('/(admin)/admin', 'layout');
    expect(redirect).not.toHaveBeenCalled();
    expect(state.events).toEqual([
      `cookie:set:${SCOPE_COOKIE_NAME}`,
      'revalidate:/(admin)/admin:layout',
    ]);
  });

  it('con X-Forwarded-Proto https fija la cookie de ámbito con secure true', async () => {
    state.headerEntries = [['x-forwarded-proto', 'https']];

    const result = await setActiveScopeAction('sede-b', '/admin/proyectos');

    expect(result).toEqual({ ok: true });
    expect(state.set).toHaveBeenCalledWith(SCOPE_COOKIE_NAME, 'sede-b', {
      httpOnly: true,
      sameSite: 'lax',
      secure: true,
      path: '/',
    });
    expect(revalidatePath).toHaveBeenCalledWith('/(admin)/admin', 'layout');
    expect(redirect).not.toHaveBeenCalled();
  });

  it('respeta OPENCHURCH_COOKIE_SECURE=false aunque llegue https', async () => {
    state.headerEntries = [['x-forwarded-proto', 'https']];
    process.env.OPENCHURCH_COOKIE_SECURE = 'false';

    const result = await setActiveScopeAction('sede-b', '/admin/proyectos');

    expect(result).toEqual({ ok: true });
    expect(state.set).toHaveBeenCalledWith(SCOPE_COOKIE_NAME, 'sede-b', {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      path: '/',
    });
  });

  it('respeta OPENCHURCH_COOKIE_SECURE=true sin cabeceras de protocolo', async () => {
    process.env.OPENCHURCH_COOKIE_SECURE = 'true';

    const result = await setActiveScopeAction('sede-b', '/admin/proyectos');

    expect(result).toEqual({ ok: true });
    expect(state.set).toHaveBeenCalledWith(SCOPE_COOKIE_NAME, 'sede-b', {
      httpOnly: true,
      sameSite: 'lax',
      secure: true,
      path: '/',
    });
  });

  it('al restaurar la cookie tras fallo de revalidación conserva el secure resuelto', async () => {
    state.scopeCookie = 'sede-a';
    state.headerEntries = [['x-forwarded-proto', 'https']];
    state.revalidateError = new Error('revalidación caída');

    const result = await setActiveScopeAction('sede-b', '/admin/sedes/sede-a');

    expect(result).toEqual({ ok: false, error: SCOPE_ERROR });
    expect(state.scopeCookie).toBe('sede-a');
    expect(state.set).toHaveBeenNthCalledWith(1, SCOPE_COOKIE_NAME, 'sede-b', {
      httpOnly: true,
      sameSite: 'lax',
      secure: true,
      path: '/',
    });
    expect(state.set).toHaveBeenNthCalledWith(2, SCOPE_COOKIE_NAME, 'sede-a', {
      httpOnly: true,
      sameSite: 'lax',
      secure: true,
      path: '/',
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('el superadmin vuelve a Global: borra la cookie, revalida y no redirige en un módulo', async () => {
    state.scopeCookie = 'sede-a';

    const result = await setActiveScopeAction('', INITIAL_PATHNAME);

    expect(result).toEqual({ ok: true });
    expect(state.delete).toHaveBeenCalledWith(SCOPE_COOKIE_NAME);
    expect(state.set).not.toHaveBeenCalled();
    expect(state.scopeCookie).toBeUndefined();
    expect(revalidatePath).toHaveBeenCalledWith('/(admin)/admin', 'layout');
    expect(redirect).not.toHaveBeenCalled();
  });

  it('normaliza el slug con SlugService antes de validarlo y guardarlo', async () => {
    const result = await setActiveScopeAction('  SEDE-B  ', INITIAL_PATHNAME);

    expect(result).toEqual({ ok: true });
    expect(state.set).toHaveBeenCalledWith(
      SCOPE_COOKIE_NAME,
      'sede-b',
      expect.any(Object),
    );
  });

  it('rechaza un slug inexistente sin tocar la cookie previa ni revalidar', async () => {
    state.scopeCookie = 'sede-a';

    const result = await setActiveScopeAction('no-existe', INITIAL_PATHNAME);

    expect(result).toEqual({ ok: false, error: UNAVAILABLE_ERROR });
    expect(state.set).not.toHaveBeenCalled();
    expect(state.delete).not.toHaveBeenCalled();
    expect(state.scopeCookie).toBe('sede-a');
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('rechaza un slug con formato inválido sin tratarlo como Global', async () => {
    state.scopeCookie = 'sede-a';

    const result = await setActiveScopeAction('!!!', '/admin/sedes/sede-a');

    expect(result).toEqual({ ok: false, error: UNAVAILABLE_ERROR });
    expect(state.set).not.toHaveBeenCalled();
    expect(state.delete).not.toHaveBeenCalled();
    expect(state.scopeCookie).toBe('sede-a');
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('un usuario de sede no puede cambiar a otra sede ni a Global', async () => {
    state.user = sedeAdmin;
    state.scopeCookie = 'sede-a';

    const toOtherSede = await setActiveScopeAction('sede-b', INITIAL_PATHNAME);
    const toGlobal = await setActiveScopeAction('', INITIAL_PATHNAME);

    expect(toOtherSede).toEqual({ ok: false, error: UNAVAILABLE_ERROR });
    expect(toGlobal).toEqual({ ok: false, error: UNAVAILABLE_ERROR });
    expect(state.set).not.toHaveBeenCalled();
    expect(state.delete).not.toHaveBeenCalled();
    expect(state.scopeCookie).toBe('sede-a');
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('sin sesión devuelve error explícito sin escribir cookie, revalidar ni redirigir', async () => {
    state.user = null;
    state.scopeCookie = 'sede-a';

    const result = await setActiveScopeAction('sede-b', INITIAL_PATHNAME);

    expect(result).toEqual({ ok: false, error: NO_SESSION_ERROR });
    expect(cookies).toHaveBeenCalledTimes(1);
    expect(getCurrentUser).toHaveBeenCalledWith('tok');
    expect(state.set).not.toHaveBeenCalled();
    expect(state.delete).not.toHaveBeenCalled();
    expect(state.scopeCookie).toBe('sede-a');
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('rechazo del repositorio devuelve error genérico sin filtrar la causa ni mutar', async () => {
    state.scopeCookie = 'sede-a';
    state.repoError = new Error('Prisma falló: secreto-interno-123');

    const result = await setActiveScopeAction('sede-b', INITIAL_PATHNAME);

    expect(result).toEqual({ ok: false, error: SCOPE_ERROR });
    expect(JSON.stringify(result)).not.toContain('secreto-interno-123');
    expect(state.set).not.toHaveBeenCalled();
    expect(state.delete).not.toHaveBeenCalled();
    expect(state.scopeCookie).toBe('sede-a');
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('excepción al leer sesión/cookies devuelve error genérico sin mutar', async () => {
    state.cookieReadError = new Error('cookies caídas');

    const result = await setActiveScopeAction('sede-b', INITIAL_PATHNAME);

    expect(result).toEqual({ ok: false, error: SCOPE_ERROR });
    expect(state.set).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('excepción de getCurrentUser devuelve error genérico sin mutar', async () => {
    state.sessionError = new Error('sesión caída');

    const result = await setActiveScopeAction('sede-b', INITIAL_PATHNAME);

    expect(result).toEqual({ ok: false, error: SCOPE_ERROR });
    expect(state.set).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('si falla revalidación compensa la cookie anterior, devuelve error y no redirige', async () => {
    state.scopeCookie = 'sede-a';
    state.revalidateError = new Error('revalidación caída: secreto');

    const result = await setActiveScopeAction('sede-b', '/admin/sedes/sede-a');

    expect(result).toEqual({ ok: false, error: SCOPE_ERROR });
    expect(state.scopeCookie).toBe('sede-a');
    expect(state.events).toEqual([
      `cookie:set:${SCOPE_COOKIE_NAME}`,
      'revalidate:/(admin)/admin:layout',
      `cookie:set:${SCOPE_COOKIE_NAME}`,
    ]);
    expect(state.set).toHaveBeenLastCalledWith(
      SCOPE_COOKIE_NAME,
      'sede-a',
      expect.any(Object),
    );
    expect(redirect).not.toHaveBeenCalled();
  });

  it('si falla revalidación y no había cookie previa, borra la cookie recién escrita', async () => {
    state.revalidateError = new Error('revalidación caída');

    const result = await setActiveScopeAction('sede-b', INITIAL_PATHNAME);

    expect(result).toEqual({ ok: false, error: SCOPE_ERROR });
    expect(state.scopeCookie).toBeUndefined();
    expect(state.events).toEqual([
      `cookie:set:${SCOPE_COOKIE_NAME}`,
      'revalidate:/(admin)/admin:layout',
      `cookie:delete:${SCOPE_COOKIE_NAME}`,
    ]);
    expect(redirect).not.toHaveBeenCalled();
  });

  it('si falla la escritura de cookie devuelve error sin revalidar ni redirigir', async () => {
    state.scopeCookie = 'sede-a';
    state.setError = new Error('cookie bloqueada');

    const result = await setActiveScopeAction('sede-b', '/admin/sedes/sede-a');

    expect(result).toEqual({ ok: false, error: SCOPE_ERROR });
    expect(state.scopeCookie).toBe('sede-a');
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('deep-link /admin/sedes/sede-a elige B: cookie → revalidación → redirect a /admin/sedes/sede-b', async () => {
    state.scopeCookie = undefined;

    await expect(
      setActiveScopeAction('sede-b', '/admin/sedes/sede-a'),
    ).rejects.toMatchObject({ digest: expect.stringContaining('NEXT_REDIRECT') });

    expect(state.scopeCookie).toBe('sede-b');
    expect(state.events).toEqual([
      `cookie:set:${SCOPE_COOKIE_NAME}`,
      'revalidate:/(admin)/admin:layout',
      'redirect:/admin/sedes/sede-b',
    ]);
    expect(redirect).toHaveBeenCalledTimes(1);
    expect(redirect).toHaveBeenCalledWith('/admin/sedes/sede-b');
  });

  it('deep-link /admin/sedes/sede-a elige Global: borra cookie, revalida y navega a /admin/panel', async () => {
    state.scopeCookie = 'sede-a';

    await expect(
      setActiveScopeAction('', '/admin/sedes/sede-a'),
    ).rejects.toMatchObject({ digest: expect.stringContaining('NEXT_REDIRECT') });

    expect(state.scopeCookie).toBeUndefined();
    expect(state.events).toEqual([
      `cookie:delete:${SCOPE_COOKIE_NAME}`,
      'revalidate:/(admin)/admin:layout',
      'redirect:/admin/panel',
    ]);
    expect(redirect).toHaveBeenCalledTimes(1);
    expect(redirect).toHaveBeenCalledWith('/admin/panel');
  });

  it('deep-link /admin/sedes/sede-a elige la misma sede: guarda y revalida sin redirigir', async () => {
    const result = await setActiveScopeAction('sede-a', '/admin/sedes/sede-a');

    expect(result).toEqual({ ok: true });
    expect(state.scopeCookie).toBe('sede-a');
    expect(revalidatePath).toHaveBeenCalledWith('/(admin)/admin', 'layout');
    expect(redirect).not.toHaveBeenCalled();
  });

  it('solo el deep-link exacto de sede redirige; rutas hijas o inexistentes no navegan', async () => {
    const nested = await setActiveScopeAction('sede-b', '/admin/sedes/sede-a/extra');
    const publicPath = await setActiveScopeAction('sede-b', '/web');

    expect(nested).toEqual({ ok: true });
    expect(publicPath).toEqual({ ok: true });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('errores de validación en deep-link no revalidan ni redirigen', async () => {
    state.scopeCookie = 'sede-a';

    await expect(
      setActiveScopeAction('no-existe', '/admin/sedes/sede-a'),
    ).resolves.toEqual({ ok: false, error: UNAVAILABLE_ERROR });

    expect(state.scopeCookie).toBe('sede-a');
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('recorrido conectado superadmin Global → sede → Global con PrismaSedeRepository real sobre fake Prisma', async () => {
    const toSede = await setActiveScopeAction('sede-b', '/admin/personalizar');

    expect(toSede).toEqual({ ok: true });
    expect(state.scopeCookie).toBe('sede-b');
    expect(state.set).toHaveBeenCalledWith(SCOPE_COOKIE_NAME, 'sede-b', {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      path: '/',
    });

    const toGlobal = await setActiveScopeAction('', '/admin/personalizar');

    expect(toGlobal).toEqual({ ok: true });
    expect(state.scopeCookie).toBeUndefined();
    expect(state.delete).toHaveBeenCalledWith(SCOPE_COOKIE_NAME);
    expect(revalidatePath).toHaveBeenCalledTimes(2);
    expect(revalidatePath).toHaveBeenNthCalledWith(1, '/(admin)/admin', 'layout');
    expect(revalidatePath).toHaveBeenNthCalledWith(2, '/(admin)/admin', 'layout');
    expect(redirect).not.toHaveBeenCalled();
  });

  it('recorrido conectado Global → sede con fallo de revalidación: error en español y cookie restaurada', async () => {
    state.revalidateError = new Error('revalidación caída: secreto');

    const result = await setActiveScopeAction('sede-b', '/admin/personalizar');

    expect(result).toEqual({ ok: false, error: SCOPE_ERROR });
    expect(JSON.stringify(result)).not.toContain('secreto');
    expect(state.scopeCookie).toBeUndefined();
    expect(state.events).toEqual([
      `cookie:set:${SCOPE_COOKIE_NAME}`,
      'revalidate:/(admin)/admin:layout',
      `cookie:delete:${SCOPE_COOKIE_NAME}`,
    ]);
    expect(redirect).not.toHaveBeenCalled();
  });

  it('no lee NODE_ENV para decidir Secure', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'src/features/shell/actions/set-active-scope-action.ts'),
      'utf8',
    );
    expect(source).not.toContain('NODE_ENV');
  });
});
