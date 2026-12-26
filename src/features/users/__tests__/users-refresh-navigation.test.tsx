import { cleanup, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';
import type { Invitation } from '../domain/invitation';
import type { Mailer } from '../data/mailer';
import type { InvitationRepository } from '../data/invitation-repository';
import type { ManagedUser, UserManagementRepository } from '../data/user-management-repository';
import type { UserRecord } from '@/features/auth/data/user-repository';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  userError: null as Error | null,
  invitations: [] as Invitation[],
  users: [] as ManagedUser[],
  existingEmails: [] as string[],
  mailer: null as Mailer | null,
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
  headers: vi.fn(
    async () => new Headers({ host: 'localhost:8000', 'x-forwarded-proto': 'http' }),
  ),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`REDIRECT:${path}`);
  }),
}));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
}));
vi.mock('@/features/setup/data/site-read-repository', () => ({
  getChurchBrand: vi.fn(async () => ({
    name: 'Iglesia Gracia',
    currency: 'USD',
    logoKey: null,
    contactEmail: 'hola@gracia.org',
  })),
}));
vi.mock('@/features/auth/data/user-repository', () => ({
  PrismaUserRepository: class {
    findByEmail = async (email: string) => {
      const found = state.existingEmails.some((v) => v.toLowerCase() === email.toLowerCase());
      if (!found) return null;
      return {
        id: 'user-existente',
        name: 'Existente',
        email,
        passwordHash: 'scrypt:00:00',
        role: 'ADMIN',
        isSuperadmin: false,
        sedeId: 'sede-1',
      } as UserRecord;
    };
    findById = async () => null;
  },
}));
vi.mock('@/features/shell/application/scope-resolver', () => ({
  resolveScopeFromRequest: vi.fn(async () => {
    const scope = state.user?.isSuperadmin
      ? { kind: 'global' }
      : { kind: 'sede', slug: 'templo-principal', sedeId: state.user?.sedeId ?? 'sede-1', name: 'Templo Principal' };
    return { scope, allowed: [scope], error: null };
  }),
}));
vi.mock('@/features/panel/application/get-panel-summary', () => ({
  getSedesIndex: vi.fn(async () => [
    { id: 'sede-1', name: 'Templo Principal' },
    { id: 'sede-2', name: 'Capilla Norte' },
  ]),
  toPanelScope: (scope: { kind: string; sedeId?: string }) =>
    scope.kind === 'global' ? { kind: 'global' } : { kind: 'sede', sedeId: scope.sedeId },
  getPanelSummaryForActiveScope: vi.fn(async () => ({
    scope: { kind: 'global' },
    church: { name: 'Iglesia Gracia', currency: 'USD', timezone: 'America/Bogota', contactEmail: 'hola@gracia.org', phone: '+57 300 123 4567', logoKey: null },
    sede: null,
    sedes: [{ id: 'sede-1', name: 'Templo Principal', slug: 'templo-principal', location: 'Bogotá', city: 'Bogotá', address: 'Calle 1', pastorName: 'Ana Pérez', pastorEmail: 'pastor@gracia.org' }],
    metrics: [
      { id: 'sedes', label: 'Sedes', value: '1', note: 'Datos reales de tu instalación', count: 1 },
      { id: 'users', label: 'Usuarios', value: '1', note: 'Solo usuarios globales', count: 1 },
      { id: 'posts', label: 'Publicaciones', value: '0', note: 'Solo publicaciones globales · incluye borradores', count: 0 },
      { id: 'sermons', label: 'Prédicas', value: '0', note: 'Solo prédicas globales · incluye borradores', count: 0 },
    ],
    admins: [
      { id: 'admin-1', name: 'Luis Gómez', email: 'admin@gracia.org', role: 'SUPERADMIN', isSuperadmin: true },
    ],
    settings: [],
    chartMonths: [
      { key: '2026-01', label: 'Ene', total: 0, count: 0 },
      { key: '2026-02', label: 'Feb', total: 0, count: 0 },
      { key: '2026-03', label: 'Mar', total: 0, count: 0 },
      { key: '2026-04', label: 'Abr', total: 0, count: 0 },
      { key: '2026-05', label: 'May', total: 0, count: 0 },
      { key: '2026-06', label: 'Jun', total: 0, count: 0 },
      { key: '2026-07', label: 'Jul', total: 0, count: 0 },
      { key: '2026-08', label: 'Ago', total: 0, count: 0 },
      { key: '2026-09', label: 'Sep', total: 0, count: 0 },
      { key: '2026-10', label: 'Oct', total: 0, count: 0 },
      { key: '2026-11', label: 'Nov', total: 0, count: 0 },
      { key: '2026-12', label: 'Dic', total: 0, count: 0 },
    ],
  })),
}));
vi.mock('../data/mailer', () => ({
  mailerFromEnv: () => state.mailer,
}));
vi.mock('../data/invitation-repository', () => ({
  PrismaInvitationRepository: class {
    list = async (scope: string | null) =>
      state.invitations
        .filter((row) => scope === null || row.sedeId === scope)
        .map((row) => ({ ...row }));
    create = async (data: Record<string, unknown>) => {
      const row: Invitation = {
        ...data,
        id: `inv-${state.invitations.length + 1}`,
        status: 'pending',
        createdAt: new Date(),
        acceptedAt: null,
        sedeName: 'Templo Principal',
      } as Invitation;
      state.invitations.push(row);
      return row;
    };
    findPendingByEmail = async (email: string, now: Date) =>
      state.invitations.find(
        (row) => row.email === email && row.status === 'pending' && row.expiresAt.getTime() > now.getTime(),
      ) ?? null;
    findByTokenHash = async (tokenHash: string) =>
      state.invitations.find((row) => row.tokenHash === tokenHash) ?? null;
    acceptWithUser = async (input: {
      invitationId: string;
      acceptedAt: Date;
      user: { email: string; name: string; passwordHash: string; role: string; sedeId: string };
    }) => {
      const invitation = state.invitations.find(
        (row) =>
          row.id === input.invitationId &&
          row.status === 'pending' &&
          row.expiresAt.getTime() > input.acceptedAt.getTime(),
      );
      if (!invitation) return null;
      invitation.status = 'accepted';
      invitation.acceptedAt = input.acceptedAt;
      return { id: 'user-nuevo', ...input.user, isSuperadmin: false };
    };
  },
}));
vi.mock('../data/user-management-repository', () => ({
  PrismaUserManagementRepository: class {
    listForScope = async (scope: string | null) =>
      state.users
        .filter((row) => scope === null || row.sedeId === scope)
        .map((row) => ({ ...row }));
    findById = async (id: string) => state.users.find((row) => row.id === id) ?? null;
    updateRole = async (id: string, role: string) => {
      const row = state.users.find((item) => item.id === id && !item.isSuperadmin);
      if (!row) throw new Error('No se puede modificar el superadministrador.');
      row.role = role as ManagedUser['role'];
    };
  },
}));

import AdminUsuariosPage from '@/app/(admin)/admin/usuarios/page';
import AdminPanelPage from '@/app/(admin)/admin/panel/page';
import { inviteUserAction, acceptInvitationAction } from '../actions/user-actions';
import { updateUserRoleAction } from '../actions/role-actions';
import { activeInvitation, makeMailer, TOKEN, PASSWORD } from '@/features/users/__tests__/fixtures';
import { getCurrentUser } from '@/features/auth/application/get-current-user';

const INITIAL_INVITE = { error: null, link: null, emailSent: false, emailStatus: null };
const INITIAL_ACCEPT = { error: null };
const INITIAL_ROLE = { error: null, success: null };

function inviteForm(overrides: Record<string, string> = {}): FormData {
  const data = new FormData();
  const values = {
    name: 'María Ruiz',
    email: 'maria@gracia.org',
    sedeId: 'sede-1',
    role: 'ADMIN',
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

function acceptForm(token = TOKEN, password = PASSWORD, confirm = PASSWORD): FormData {
  const data = new FormData();
  data.set('token', token);
  data.set('password', password);
  data.set('passwordConfirm', confirm);
  return data;
}

function roleForm(userId = 'u-1', role = 'VIEWER'): FormData {
  const data = new FormData();
  data.set('userId', userId);
  data.set('role', role);
  return data;
}

function futureDate(): Date {
  return new Date(Date.now() + 60 * 60 * 1000);
}

function seedInvitation() {
  state.invitations = [
    {
      ...activeInvitation({ expiresAt: futureDate() }),
      status: 'pending',
      acceptedAt: null,
    },
  ];
}

function seedUsers() {
  state.users = [
    {
      id: 'u-1',
      name: 'Ana Pérez',
      email: 'ana@gracia.org',
      role: 'PASTOR',
      isSuperadmin: false,
      sedeId: 'sede-1',
      sedeName: 'Templo Principal',
    },
  ];
}

describe('navegación conectada de usuarios e invitaciones tras acciones', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cleanup();
    state.user = superadmin;
    state.userError = null;
    state.invitations = [];
    state.users = [];
    state.existingEmails = [];
    state.mailer = null;
  });

  it('invitación creada aparece en AdminUsuariosPage tras inviteUserAction (aunque falle SMTP)', async () => {
    state.mailer = makeMailer(true).mailer;

    const result = await inviteUserAction(INITIAL_INVITE, inviteForm());
    expect(result.emailSent).toBe(false);
    expect(revalidatePath).toHaveBeenCalledWith('/(admin)/admin', 'layout');

    const { container } = render(await AdminUsuariosPage());
    expect(container.textContent).toContain('maria@gracia.org');
    expect(container.textContent).toContain('María Ruiz');
  });

  it('aceptar invitación crea usuario y se refleja en AdminUsuariosPage y panel', async () => {
    seedInvitation();
    vi.mocked(redirect).mockImplementation((path: string) => {
      throw new Error(`REDIRECT:${path}`);
    });

    await expect(acceptInvitationAction(INITIAL_ACCEPT, acceptForm())).rejects.toThrow(
      'REDIRECT:/login',
    );

    const { container: usuariosContainer } = render(await AdminUsuariosPage());
    expect(usuariosContainer.textContent).toContain('maria@gracia.org');

    const { container: panelContainer } = render(await AdminPanelPage());
    expect(panelContainer.textContent).toContain('Luis Gómez');
  });

  it('cambiar rol se refleja en AdminUsuariosPage tras updateUserRoleAction', async () => {
    seedUsers();

    await updateUserRoleAction(INITIAL_ROLE, roleForm('u-1', 'ADMIN'));
    expect(revalidatePath).toHaveBeenCalledWith('/(admin)/admin', 'layout');

    const { container } = render(await AdminUsuariosPage());
    expect(container.textContent).toContain('Administrador');
    expect(state.users[0].role).toBe('ADMIN');
  });

  it('un pastor de sede solo ve invitaciones y usuarios de su propia sede', async () => {
    state.user = sedeAdmin;
    state.invitations = [
      { ...activeInvitation({ id: 'inv-a', sedeId: 'sede-1', email: 'de-a@gracia.org' }) },
      { ...activeInvitation({ id: 'inv-b', sedeId: 'sede-2', email: 'de-b@gracia.org' }) },
    ];
    state.users = [
      {
        id: 'u-1',
        name: 'Ana Pérez',
        email: 'ana@gracia.org',
        role: 'PASTOR',
        isSuperadmin: false,
        sedeId: 'sede-1',
        sedeName: 'Templo Principal',
      },
      {
        id: 'u-2',
        name: 'Luis Gómez',
        email: 'luis@gracia.org',
        role: 'ADMIN',
        isSuperadmin: false,
        sedeId: 'sede-2',
        sedeName: 'Capilla Norte',
      },
    ];

    const { container } = render(await AdminUsuariosPage());
    expect(container.textContent).toContain('de-a@gracia.org');
    expect(container.textContent).not.toContain('de-b@gracia.org');
    expect(container.textContent).toContain('Ana Pérez');
    expect(container.textContent).not.toContain('Luis Gómez');
  });

  it('acción fallida de invitación (error de sesión) no persiste ni se refleja en la página', async () => {
    state.mailer = makeMailer(true).mailer;
    vi.mocked(getCurrentUser).mockImplementationOnce(async () => {
      throw new Error('BD caída');
    });

    const result = await inviteUserAction(INITIAL_INVITE, inviteForm());
    expect(result.error).toMatch(/No se pudo crear la invitación/);
    expect(revalidatePath).not.toHaveBeenCalled();

    const { container } = render(await AdminUsuariosPage());
    expect(container.textContent).not.toContain('maria@gracia.org');
  });
});
