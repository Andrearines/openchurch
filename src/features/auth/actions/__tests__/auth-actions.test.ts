import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SESSION_COOKIE_NAME } from '../../domain/session';

const EXPIRES_AT = new Date('2027-01-25T12:00:00.000Z');
const INVALID_CREDENTIALS = 'Correo o contraseña incorrectos';

type SignInResult =
  | {
      status: 'ok';
      token: string;
      expiresAt: Date;
      user: {
        id: string;
        name: string;
        email: string;
        role: 'SUPERADMIN';
        isSuperadmin: boolean;
        sedeId: null;
      };
    }
  | { status: 'invalid' };

const state = vi.hoisted(() => ({
  signInResult: {
    status: 'ok',
    token: 'tok-sesion',
    expiresAt: new Date('2027-01-25T12:00:00.000Z'),
    user: {
      id: 'admin-1',
      name: 'Luis Gómez',
      email: 'admin@gracia.org',
      role: 'SUPERADMIN',
      isSuperadmin: true,
      sedeId: null,
    },
  } as SignInResult,
  cookieToken: undefined as string | undefined,
  headerEntries: [] as [string, string][],
  events: [] as string[],
  get: vi.fn(),
  set: vi.fn(),
  delete: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: state.get, set: state.set, delete: state.delete })),
  headers: vi.fn(async () => new Headers(state.headerEntries)),
}));
vi.mock('next/navigation', () => ({
  redirect: vi.fn((path: string) => {
    state.events.push(`redirect:${path}`);
    throw Object.assign(new Error('NEXT_REDIRECT'), {
      digest: `NEXT_REDIRECT;replace;${path};303;`,
    });
  }),
}));
vi.mock('../../application/sign-in', () => ({
  INVALID_CREDENTIALS: 'Correo o contraseña incorrectos',
  signIn: vi.fn(async () => state.signInResult),
}));
vi.mock('../../application/sign-out', () => ({
  signOut: vi.fn(async () => undefined),
}));
vi.mock('../../data/session-repository', () => ({
  PrismaSessionRepository: class {},
}));
vi.mock('../../data/user-repository', () => ({
  PrismaUserRepository: class {},
}));

import { redirect } from 'next/navigation';
import { signIn } from '../../application/sign-in';
import { signOut } from '../../application/sign-out';
import { signInAction, signOutAction } from '../auth-actions';

function credentialsForm(): FormData {
  const formData = new FormData();
  formData.set('email', 'admin@gracia.org');
  formData.set('password', 'clave-segura-123');
  return formData;
}

describe('auth-actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.signInResult = {
      status: 'ok',
      token: 'tok-sesion',
      expiresAt: new Date(EXPIRES_AT.getTime()),
      user: {
        id: 'admin-1',
        name: 'Luis Gómez',
        email: 'admin@gracia.org',
        role: 'SUPERADMIN',
        isSuperadmin: true,
        sedeId: null,
      },
    };
    state.cookieToken = undefined;
    state.headerEntries = [];
    state.events = [];
    state.get.mockImplementation((name: string) =>
      name === SESSION_COOKIE_NAME && state.cookieToken
        ? { name, value: state.cookieToken }
        : undefined,
    );
    state.set.mockImplementation((name: string) => {
      state.events.push(`cookie:set:${name}`);
    });
    state.delete.mockImplementation((name: string) => {
      state.events.push(`cookie:delete:${name}`);
    });
  });

  afterEach(() => {
    delete process.env.OPENCHURCH_COOKIE_SECURE;
  });

  it('en HTTP directo (sin cabeceras) fija la sesión con secure false y redirige al panel', async () => {
    await expect(signInAction({ error: null }, credentialsForm())).rejects.toMatchObject({
      digest: expect.stringContaining('NEXT_REDIRECT'),
    });

    expect(signIn).toHaveBeenCalledWith(
      { email: 'admin@gracia.org', password: 'clave-segura-123' },
      expect.any(Object),
    );
    expect(state.set).toHaveBeenCalledWith(SESSION_COOKIE_NAME, 'tok-sesion', {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      path: '/',
      expires: EXPIRES_AT,
    });
    expect(redirect).toHaveBeenCalledWith('/admin/panel');
    expect(state.events).toEqual([
      `cookie:set:${SESSION_COOKIE_NAME}`,
      'redirect:/admin/panel',
    ]);
  });

  it('con x-forwarded-proto http fija la sesión con secure false', async () => {
    state.headerEntries = [['x-forwarded-proto', 'http']];

    await expect(signInAction({ error: null }, credentialsForm())).rejects.toMatchObject({
      digest: expect.stringContaining('NEXT_REDIRECT'),
    });

    expect(state.set).toHaveBeenCalledWith(
      SESSION_COOKIE_NAME,
      'tok-sesion',
      expect.objectContaining({ secure: false }),
    );
  });

  it('con x-forwarded-proto https fija la sesión con secure true y redirige al panel', async () => {
    state.headerEntries = [['x-forwarded-proto', 'https']];

    await expect(signInAction({ error: null }, credentialsForm())).rejects.toMatchObject({
      digest: expect.stringContaining('NEXT_REDIRECT'),
    });

    expect(state.set).toHaveBeenCalledWith(SESSION_COOKIE_NAME, 'tok-sesion', {
      httpOnly: true,
      sameSite: 'lax',
      secure: true,
      path: '/',
      expires: EXPIRES_AT,
    });
    expect(redirect).toHaveBeenCalledWith('/admin/panel');
  });

  it('OPENCHURCH_COOKIE_SECURE=false prevalece aunque llegue https', async () => {
    state.headerEntries = [['x-forwarded-proto', 'https']];
    process.env.OPENCHURCH_COOKIE_SECURE = 'false';

    await expect(signInAction({ error: null }, credentialsForm())).rejects.toMatchObject({
      digest: expect.stringContaining('NEXT_REDIRECT'),
    });

    expect(state.set).toHaveBeenCalledWith(
      SESSION_COOKIE_NAME,
      'tok-sesion',
      expect.objectContaining({ secure: false }),
    );
  });

  it('OPENCHURCH_COOKIE_SECURE=true prevalece aunque no haya cabeceras', async () => {
    process.env.OPENCHURCH_COOKIE_SECURE = 'true';

    await expect(signInAction({ error: null }, credentialsForm())).rejects.toMatchObject({
      digest: expect.stringContaining('NEXT_REDIRECT'),
    });

    expect(state.set).toHaveBeenCalledWith(
      SESSION_COOKIE_NAME,
      'tok-sesion',
      expect.objectContaining({ secure: true }),
    );
  });

  it('con credenciales inválidas no escribe cookie y devuelve el error', async () => {
    state.signInResult = { status: 'invalid' };

    const result = await signInAction({ error: null }, credentialsForm());

    expect(result).toEqual({ error: INVALID_CREDENTIALS });
    expect(state.set).not.toHaveBeenCalled();
    expect(state.delete).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('signOutAction borra la cookie de sesión y redirige a /login', async () => {
    state.cookieToken = 'tok-sesion';

    await expect(signOutAction()).rejects.toMatchObject({
      digest: expect.stringContaining('NEXT_REDIRECT'),
    });

    expect(signOut).toHaveBeenCalledWith('tok-sesion', expect.any(Object));
    expect(state.delete).toHaveBeenCalledWith(SESSION_COOKIE_NAME);
    expect(redirect).toHaveBeenCalledWith('/login');
    expect(state.events).toEqual([
      `cookie:delete:${SESSION_COOKIE_NAME}`,
      'redirect:/login',
    ]);
  });

  it('devuelve un error en español si signIn falla sin filtrar el detalle', async () => {
    vi.mocked(signIn).mockRejectedValueOnce(new Error('FATAL: DATABASE_URL=postgres://user:clave@db/openchurch'));

    const result = await signInAction({ error: null }, credentialsForm());

    expect(result).toEqual({ error: 'No se pudo iniciar sesión. Inténtalo de nuevo.' });
    expect(JSON.stringify(result)).not.toContain('DATABASE_URL');
    expect(state.set).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('devuelve un error en español si falla guardar la cookie de sesión', async () => {
    state.set.mockImplementationOnce(() => {
      throw new Error('cookie store no disponible');
    });

    const result = await signInAction({ error: null }, credentialsForm());

    expect(result).toEqual({ error: 'No se pudo iniciar sesión. Inténtalo de nuevo.' });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('conserva la redirección de Next lanzada durante signIn', async () => {
    const redirectError = Object.assign(new Error('NEXT_REDIRECT'), {
      digest: 'NEXT_REDIRECT;replace;/setup;303;',
    });
    vi.mocked(signIn).mockRejectedValueOnce(redirectError);

    await expect(signInAction({ error: null }, credentialsForm())).rejects.toBe(redirectError);
  });

  it('devuelve un error en español si signOut falla al revocar la sesión', async () => {
    state.cookieToken = 'tok-sesion';
    vi.mocked(signOut).mockRejectedValueOnce(new Error('db caída'));

    const result = await signOutAction();

    expect(result).toEqual({ error: 'No se pudo cerrar sesión. Inténtalo de nuevo.' });
    expect(state.delete).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('devuelve un error en español si signOut no puede borrar la cookie', async () => {
    state.cookieToken = 'tok-sesion';
    state.delete.mockImplementationOnce(() => {
      throw new Error('cookie store no disponible');
    });

    const result = await signOutAction();

    expect(result).toEqual({ error: 'No se pudo cerrar sesión. Inténtalo de nuevo.' });
    expect(signOut).toHaveBeenCalledWith('tok-sesion', expect.any(Object));
    expect(redirect).not.toHaveBeenCalled();
  });

  it('no lee NODE_ENV para decidir Secure', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'src/features/auth/actions/auth-actions.ts'),
      'utf8',
    );
    expect(source).not.toContain('NODE_ENV');
  });
});
