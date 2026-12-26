import { cleanup, render, screen } from '@testing-library/react';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import nextConfig from '../../../../next.config';
import { isInstalled } from '@/lib/config/install-state';
import { proxy } from '@/proxy';
import type { SetupActionState } from '../actions/setup-action';
import { MAX_LOGO_BYTES, validateLogo } from '../domain/logo';

const boundaries = vi.hoisted(() => {
  const state = {
    appSettings: { id: 1, installed: false },
    churchSettings: [] as Array<Record<string, unknown>>,
    sedes: [] as Array<Record<string, unknown>>,
    users: [] as Array<Record<string, unknown>>,
    sessions: [] as Array<{ id: string; token: string; userId: string; expiresAt: Date }>,
  };

  const usersMatching = (where?: { sedeId?: string | null; isSuperadmin?: boolean }) =>
    state.users.filter(
      (user) =>
        (where?.sedeId === undefined || user.sedeId === where.sedeId) &&
        (where?.isSuperadmin === undefined || user.isSuperadmin === where.isSuperadmin),
    );

  const userMatching = (where?: { email?: string; id?: string }) =>
    state.users.find(
      (user) =>
        (where?.email === undefined || user.email === where.email) &&
        (where?.id === undefined || user.id === where.id),
    ) ?? null;

  const sessionMatching = (where?: { token?: string }) =>
    state.sessions.find((session) => where?.token === undefined || session.token === where.token) ??
    null;

  const sedeMatching = (where?: { slug?: string; id?: string }) =>
    state.sedes.find(
      (sede) =>
        (where?.slug === undefined || sede.slug === where.slug) &&
        (where?.id === undefined || sede.id === where.id),
    ) ?? null;

  const prisma = {
    appSettings: { findUnique: async () => ({ ...state.appSettings }) },
    churchSettings: { findFirst: async () => state.churchSettings[0] ?? null },
    sede: {
      count: async () => state.sedes.length,
      findMany: async () => [...state.sedes],
      findUnique: async (args: { where: { slug?: string; id?: string } }) => sedeMatching(args.where),
    },
    user: {
      count: async (args: { where?: { sedeId?: string | null } }) => usersMatching(args.where).length,
      findMany: async (args: { where?: { sedeId?: string | null; isSuperadmin?: boolean } }) =>
        usersMatching(args.where),
      findFirst: async (args: { where?: { isSuperadmin?: boolean } }) =>
        usersMatching(args.where)[0] ?? null,
      findUnique: async (args: {
        where: { email?: string; id?: string };
        select?: Record<string, boolean>;
      }) => {
        const row = userMatching(args.where);
        if (!row) return null;
        if (!args.select) return { ...row };
        return Object.fromEntries(
          Object.entries(args.select)
            .filter(([, included]) => included)
            .map(([field]) => [field, row[field]]),
        );
      },
    },
    session: {
      create: async (args: {
        data: { token: string; userId: string; expiresAt: Date };
      }) => {
        const row = {
          id: `session-${state.sessions.length + 1}`,
          ...args.data,
        };
        state.sessions.push(row);
        return row;
      },
      findUnique: async (args: { where: { token?: string } }) =>
        sessionMatching(args.where),
      deleteMany: async (args: {
        where?: { token?: string; expiresAt?: { lt?: Date } };
      }) => {
        const where = args.where ?? {};
        const remaining = state.sessions.filter((session) => {
          if (where.token !== undefined) return session.token !== where.token;
          if (where.expiresAt?.lt !== undefined) {
            return session.expiresAt.getTime() >= where.expiresAt.lt.getTime();
          }
          return false;
        });
        const count = state.sessions.length - remaining.length;
        state.sessions.splice(0, state.sessions.length, ...remaining);
        return { count };
      },
    },
    post: { count: async () => 0 },
    sermon: { count: async () => 0 },
    event: { count: async () => 0 },
    project: { count: async () => 0 },
    donation: { findMany: async () => [] },
    siteImage: { findMany: async () => [] },
    $transaction: async (callback: (tx: unknown) => Promise<void>) => callback(transactionClient),
  };

  const transactionClient = {
    appSettings: {
      findUnique: prisma.appSettings.findUnique,
      upsert: async (args: {
        create: { id: number; installed: boolean };
        update: { installed: boolean };
      }) => {
        state.appSettings = { id: args.create.id, installed: args.update.installed };
        return { ...state.appSettings };
      },
    },
    churchSettings: {
      create: async (args: { data: Record<string, unknown> }) => {
        const row = { id: 'church-1', createdAt: new Date(), ...args.data };
        state.churchSettings.push(row);
        return row;
      },
    },
    sede: {
      create: async (args: { data: Record<string, unknown> }) => {
        const row = { id: 'sede-1', createdAt: new Date(), ...args.data };
        state.sedes.push(row);
        return row;
      },
    },
    user: {
      create: async (args: { data: Record<string, unknown> }) => {
        const row = { id: 'user-1', createdAt: new Date(), ...args.data };
        state.users.push(row);
        return row;
      },
    },
  };

  return {
    state,
    prisma,
    storagePut: vi.fn(),
    navigation: { redirect: vi.fn(), notFound: vi.fn() },
  };
});

vi.mock('@/lib/db/prisma-client', () => ({ prisma: boundaries.prisma }));
vi.mock('@/features/shell/application/scope-resolver', () => ({
  resolveScopeFromRequest: vi.fn(async (forcedSlug?: string) => {
    if (!forcedSlug) return { scope: { kind: 'global' }, allowed: [{ kind: 'global' }], error: null };
    if (forcedSlug !== 'templo-principal') {
      return { scope: { kind: 'global' }, allowed: [{ kind: 'global' }], error: 'forbidden' };
    }
    const scope = {
      kind: 'sede',
      slug: forcedSlug,
      sedeId: 'sede-1',
      name: 'Templo Principal',
    };
    return { scope, allowed: [scope], error: null };
  }),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({
  redirect: boundaries.navigation.redirect,
  notFound: boundaries.navigation.notFound,
}));
vi.mock('@/features/storage/data/rustfs-file-storage-repository', () => ({
  rustfsConfigFromEnv: () => ({}),
  RustfsFileStorageRepository: class {
    put = boundaries.storagePut;
    delete = async () => undefined;
    get = async () => {
      throw new Error('get no se usa en este flujo');
    };
  },
}));

import { setupAction } from '../actions/setup-action';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { INVALID_CREDENTIALS, signIn } from '@/features/auth/application/sign-in';
import { PrismaSessionRepository } from '@/features/auth/data/session-repository';
import { PrismaUserRepository } from '@/features/auth/data/user-repository';
import { hashSessionToken, SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import AdminPanelPage from '@/app/(admin)/admin/panel/page';
import AdminSedePage from '@/app/(admin)/admin/sedes/[slug]/page';
import SetupPage from '@/app/(setup)/setup/page';
import WebHomePage from '@/app/(public)/web/page';
import WebSedePage from '@/app/(public)/web/[sede]/page';

const INITIAL: SetupActionState = { errors: {}, message: null };

function formWithLogo(bytes: number, mime = 'image/png', fileName = 'logo.png'): FormData {
  const form = new FormData();
  form.set('churchName', 'Iglesia Gracia');
  form.set('contactEmail', 'hola@gracia.org');
  form.set('phone', '+57 300 123 4567');
  form.set('currency', 'USD');
  form.set('timezone', 'America/Bogota');
  form.set('sedeName', 'Templo Principal');
  form.set('sedeSlug', 'templo-principal');
  form.set('location', 'Bogotá');
  form.set('pastorName', 'Ana Pérez');
  form.set('pastorEmail', 'pastor@gracia.org');
  form.set('adminName', 'Luis Gómez');
  form.set('adminEmail', 'admin@gracia.org');
  form.set('adminPassword', 'clave-segura-123');
  form.set('adminPasswordConfirm', 'clave-segura-123');
  form.set('logo', new File([new Uint8Array(bytes)], fileName, { type: mime }));
  return form;
}

describe('flujo conectado /setup → /admin/panel', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    cleanup();
    boundaries.state.appSettings.installed = false;
    boundaries.state.churchSettings.length = 0;
    boundaries.state.sedes.length = 0;
    boundaries.state.users.length = 0;
    boundaries.state.sessions.length = 0;
    boundaries.navigation.redirect.mockImplementation(() => {
      throw new Error('REDIRECT_PANEL');
    });
    boundaries.navigation.notFound.mockImplementation(() => {
      throw new Error('NOT_FOUND');
    });
  });

  it('el transporte admite el logo de hasta 2 MB que la regla de dominio permite', () => {
    expect(nextConfig.experimental?.serverActions?.bodySizeLimit).toBe('3mb');
    expect(MAX_LOGO_BYTES).toBe(2 * 1024 * 1024);
    expect(
      validateLogo({ fileName: 'logo.png', mime: 'image/png', size: MAX_LOGO_BYTES }),
    ).toBeNull();
    expect(
      validateLogo({ fileName: 'logo.png', mime: 'image/png', size: MAX_LOGO_BYTES + 1 }),
    ).toMatch(/2 MB/);
  });

  it('completar setup abre el panel con datos reales y deja /setup redirigiendo al panel', async () => {
    const logoBytes = Math.floor(MAX_LOGO_BYTES * 0.75);

    await expect(setupAction(INITIAL, formWithLogo(logoBytes))).rejects.toThrow('REDIRECT_PANEL');

    expect(boundaries.navigation.redirect).toHaveBeenCalledWith('/admin/panel');
    expect(await isInstalled()).toBe(true);
    const logoKey = String(boundaries.state.churchSettings[0]?.logoKey ?? '');
    expect(logoKey).toMatch(/^logos\//);
    expect(boundaries.storagePut).toHaveBeenCalledWith(logoKey, expect.any(Uint8Array), 'image/png');

    expect((await proxy(new NextRequest('http://localhost/admin/panel'))).headers.get('location')).toBe(
      'http://localhost/login',
    );
    expect((await proxy(new NextRequest('http://localhost/setup'))).headers.get('location')).toBe(
      'http://localhost/admin/panel',
    );

    const { container } = render(await AdminPanelPage());
    expect(
      screen.getByRole('heading', { level: 1, name: 'Panel de Iglesia Gracia' }),
    ).toBeVisible();
    expect(screen.getByText('Luis Gómez')).toBeVisible();
    expect(screen.getByText('admin@gracia.org')).toBeVisible();
    expect(screen.getAllByText('1').length).toBeGreaterThanOrEqual(2);
    expect(container.querySelector('img')).toHaveAttribute('src', `/api/assets/${logoKey}`);
    expect(screen.queryByText('Datos de ejemplo')).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'Aún no hay publicaciones' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Añadir publicación' })).toHaveAttribute(
      'href',
      '/admin/blog/nuevo',
    );
    expect(screen.getByRole('heading', { level: 2, name: 'Aún no hay prédicas' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Añadir prédica' })).toHaveAttribute(
      'href',
      '/admin/predicas/nuevo',
    );
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Aún no hay donaciones confirmadas en los últimos 12 meses',
      }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Ver donaciones' })).toHaveAttribute(
      'href',
      '/admin/donaciones',
    );
    expect(screen.getByRole('link', { name: /Templo Principal/ })).toHaveAttribute(
      'href',
      '/admin/sedes/templo-principal',
    );
    expect(screen.getByRole('link', { name: 'Ver todas las sedes' })).toHaveAttribute(
      'href',
      '/admin/sedes',
    );

    await expect(SetupPage()).rejects.toThrow('REDIRECT_PANEL');
    expect(boundaries.navigation.redirect).toHaveBeenLastCalledWith('/admin/panel');
  });

  it('mantiene el panel de sede y el sitio público conectados a la sede recién creada', async () => {
    await expect(setupAction(INITIAL, formWithLogo(1024))).rejects.toThrow('REDIRECT_PANEL');

    render(await AdminSedePage({ params: Promise.resolve({ slug: 'templo-principal' }) }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Panel de Templo Principal' }),
    ).toBeVisible();
    expect(screen.getAllByText('Ana Pérez').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('heading', { level: 2, name: 'Aún no hay usuarios en este ámbito' }),
    ).toBeVisible();
    expect(screen.getByRole('heading', { level: 2, name: 'Aún no hay eventos' })).toBeVisible();
    expect(screen.getByRole('heading', { level: 2, name: 'Aún no hay proyectos' })).toBeVisible();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Aún no hay donaciones confirmadas' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Gestionar usuarios' })).toHaveAttribute(
      'href',
      '/admin/usuarios',
    );

    await expect(
      AdminSedePage({ params: Promise.resolve({ slug: 'no-existe' }) }),
    ).rejects.toThrow('NOT_FOUND');

    cleanup();
    render(await WebHomePage());
    expect(screen.getByRole('heading', { level: 1, name: 'Iglesia Gracia' })).toBeVisible();

    cleanup();
    render(await WebSedePage({ params: Promise.resolve({ sede: 'templo-principal' }) }));
    expect(screen.getByRole('heading', { level: 1, name: /Templo Principal/ })).toBeVisible();
  });

  it('la Server Action sigue rechazando logo mayor a 2 MB y SVG sin instalar nada', async () => {
    const tooBig = await setupAction(INITIAL, formWithLogo(MAX_LOGO_BYTES + 1));
    expect(tooBig.errors.logo).toMatch(/2 MB/);

    const svg = await setupAction(INITIAL, formWithLogo(100, 'image/svg+xml', 'logo.svg'));
    expect(svg.errors.logo).toMatch(/SVG/);

    expect(await isInstalled()).toBe(false);
    expect(boundaries.storagePut).not.toHaveBeenCalled();
  });

  it('el superadmin creado en /setup inicia sesión y el proxy le deja pasar /admin/panel', async () => {
    await expect(setupAction(INITIAL, formWithLogo(1024))).rejects.toThrow('REDIRECT_PANEL');

    const created = boundaries.state.users[0] as Record<string, unknown>;
    expect(created.email).toBe('admin@gracia.org');
    expect(String(created.passwordHash)).toMatch(/^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/);

    const result = await signIn(
      { email: 'admin@gracia.org', password: 'clave-segura-123' },
      { users: new PrismaUserRepository(), sessions: new PrismaSessionRepository() },
    );
    if (result.status !== 'ok') throw new Error('El login con el superadmin debía funcionar');

    expect(boundaries.state.sessions).toHaveLength(1);
    expect(boundaries.state.sessions[0].token).toBe(hashSessionToken(result.token));
    expect(boundaries.state.sessions[0].token).not.toBe(result.token);
    expect(boundaries.state.sessions[0].userId).toBe(created.id);
    expect(boundaries.state.sessions[0].expiresAt.getTime()).toBeGreaterThan(Date.now());

    const current = await getCurrentUser(result.token);
    expect(current).toMatchObject({
      id: created.id,
      name: 'Luis Gómez',
      email: 'admin@gracia.org',
      role: 'SUPERADMIN',
      isSuperadmin: true,
      sedeId: null,
    });

    const cookie = `${SESSION_COOKIE_NAME}=${result.token}`;
    const panel = await proxy(
      new NextRequest('http://localhost/admin/panel', { headers: { cookie } }),
    );
    expect(panel.status).toBe(200);
    expect(panel.headers.get('location')).toBeNull();

    const login = await proxy(
      new NextRequest('http://localhost/login', { headers: { cookie } }),
    );
    expect(login.headers.get('location')).toBe('http://localhost/admin/panel');
  });

  it('una contraseña incorrecta no crea sesión ni abre /admin/panel', async () => {
    await expect(setupAction(INITIAL, formWithLogo(1024))).rejects.toThrow('REDIRECT_PANEL');

    const result = await signIn(
      { email: 'admin@gracia.org', password: 'clave-equivocada' },
      { users: new PrismaUserRepository(), sessions: new PrismaSessionRepository() },
    );

    expect(result).toEqual({ status: 'invalid' });
    expect(INVALID_CREDENTIALS).toBe('Correo o contraseña incorrectos');
    expect(boundaries.state.sessions).toHaveLength(0);

    const panel = await proxy(new NextRequest('http://localhost/admin/panel'));
    expect(panel.headers.get('location')).toBe('http://localhost/login');
  });

  it('una segunda ejecución de /setup redirige al panel sin duplicar iglesia, sede ni superadmin', async () => {
    await expect(setupAction(INITIAL, formWithLogo(1024))).rejects.toThrow('REDIRECT_PANEL');
    expect(boundaries.storagePut).toHaveBeenCalledTimes(1);

    await expect(setupAction(INITIAL, formWithLogo(1024))).rejects.toThrow('REDIRECT_PANEL');

    expect(boundaries.state.churchSettings).toHaveLength(1);
    expect(boundaries.state.sedes).toHaveLength(1);
    expect(boundaries.state.users).toHaveLength(1);
    expect(boundaries.storagePut).toHaveBeenCalledTimes(1);
  });
});
