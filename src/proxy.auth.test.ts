import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';

const VALID_TOKEN = 'token-valido';
const state = vi.hoisted(() => ({ installed: true, authenticated: false }));

vi.mock('@/lib/config/install-state', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/config/install-state')>();
  return { ...actual, isInstalled: vi.fn(async () => state.installed) };
});

vi.mock('@/features/auth/application/get-current-user', async (importOriginal) => {
  const actual = await importOriginal<
    typeof import('@/features/auth/application/get-current-user')
  >();
  return {
    ...actual,
    getCurrentUser: vi.fn(async (token: string | null | undefined) =>
      state.authenticated && token === VALID_TOKEN
        ? { id: 'user-1', name: 'Luis', email: 'admin@gracia.org', role: 'SUPERADMIN' as const, isSuperadmin: true, sedeId: null }
        : null,
    ),
  };
});

import { proxy } from './proxy';

function request(path: string, token?: string): NextRequest {
  return new NextRequest(`http://localhost${path}`, {
    headers: token ? { cookie: `${SESSION_COOKIE_NAME}=${token}` } : {},
  });
}

describe('proxy de autenticación', () => {
  beforeEach(() => {
    state.installed = true;
    state.authenticated = false;
  });

  it('redirige /admin/* a /login sin sesión', async () => {
    const response = await proxy(request('/admin/panel'));
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('http://localhost/login');
  });

  it('deja pasar /admin/* con un token vigente', async () => {
    state.authenticated = true;
    const response = await proxy(request('/admin/panel', VALID_TOKEN));
    expect(response.status).toBe(200);
  });

  it('redirige a /admin/panel si un usuario autenticado visita /login', async () => {
    state.authenticated = true;
    const response = await proxy(request('/login', VALID_TOKEN));
    expect(response.headers.get('location')).toBe('http://localhost/admin/panel');
  });

  it('permite /login sin sesión y rechaza un token manipulado en /admin', async () => {
    expect((await proxy(request('/login'))).status).toBe(200);
    const tampered = await proxy(request('/admin/panel', 'token-manipulado'));
    expect(tampered.headers.get('location')).toBe('http://localhost/login');
  });

  it('mantiene /setup y /web fuera del guard de autenticación', async () => {
    expect((await proxy(request('/setup'))).headers.get('location')).toBe(
      'http://localhost/admin/panel',
    );
    expect((await proxy(request('/web/templo-principal'))).status).toBe(200);
  });

  it('conserva la lógica de instalación cuando aún no está instalado', async () => {
    state.installed = false;
    expect((await proxy(request('/admin/panel'))).headers.get('location')).toBe(
      'http://localhost/setup',
    );
    expect((await proxy(request('/login'))).headers.get('location')).toBe('http://localhost/setup');
    expect((await proxy(request('/setup'))).status).toBe(200);
  });
});
