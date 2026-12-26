import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { activeInvitation, pastor, superadmin } from '@/features/users/__tests__/fixtures';
import type { SessionUser } from '@/features/auth/domain/session';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  invitations: [] as ReturnType<typeof activeInvitation>[],
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/navigation', () => ({
  redirect: vi.fn(() => {
    throw new Error('REDIRECT_LOGIN');
  }),
}));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
}));
vi.mock('@/features/panel/application/get-panel-summary', () => ({
  getSedesIndex: vi.fn(async (scope: { kind: string }) =>
    scope.kind === 'global'
      ? [
          { id: 'sede-1', name: 'Templo Principal' },
          { id: 'sede-2', name: 'Capilla Norte' },
        ]
      : [{ id: 'sede-1', name: 'Templo Principal' }],
  ),
  toPanelScope: (scope: { kind: string; sedeId?: string }) =>
    scope.kind === 'global' ? { kind: 'global' } : { kind: 'sede', sedeId: scope.sedeId },
}));
vi.mock('@/features/shell/application/scope-resolver', () => ({
  resolveScopeFromRequest: vi.fn(async () =>
    state.user?.isSuperadmin
      ? { scope: { kind: 'global' }, allowed: [{ kind: 'global' }], error: null }
      : {
          scope: {
            kind: 'sede',
            slug: 'templo-principal',
            sedeId: state.user?.sedeId ?? 'sede-1',
            name: 'Templo Principal',
          },
          allowed: [
            {
              kind: 'sede',
              slug: 'templo-principal',
              sedeId: state.user?.sedeId ?? 'sede-1',
              name: 'Templo Principal',
            },
          ],
          error: null,
        },
  ),
}));
vi.mock('@/features/users/data/invitation-repository', () => ({
  PrismaInvitationRepository: class {
    list = async (scope: string | null) =>
      state.invitations.filter((row) => scope === null || row.sedeId === scope);
  },
}));
vi.mock('@/features/users/data/user-management-repository', () => ({
  PrismaUserManagementRepository: class {
    listForScope = async (scope: string | null) =>
      scope === null
        ? [
            { id: 'u1', name: 'Ana', email: 'ana@gracia.org', role: 'PASTOR', isSuperadmin: false, sedeId: 'sede-1', sedeName: 'Templo Principal' },
            { id: 'u2', name: 'Luis', email: 'admin@gracia.org', role: 'SUPERADMIN', isSuperadmin: true, sedeId: null, sedeName: null },
          ]
        : [
            { id: 'u1', name: 'Ana', email: 'ana@gracia.org', role: 'PASTOR', isSuperadmin: false, sedeId: 'sede-1', sedeName: 'Templo Principal' },
          ];
  },
}));
vi.mock('@/features/users/presentation/users-panel', () => ({
  UsersPanel: ({
    sedes,
    invitations,
    canInvite,
  }: {
    sedes: unknown[];
    invitations: { id: string; email: string }[];
    canInvite: boolean;
  }) => (
    <div>
      {`Panel con ${sedes.length} sede, ${invitations.length} invitación, invitar=${canInvite}`}
      {invitations.map((invitation) => (
        <span key={invitation.id}>{invitation.email}</span>
      ))}
    </div>
  ),
}));
vi.mock('@/features/users/presentation/roles-panel', () => ({
  RolesPanel: ({
    users,
    canManage,
    currentUserId,
  }: {
    users: unknown[];
    canManage: boolean;
    currentUserId: string;
  }) => (
    <div>
      <div>{`Roles con ${users.length} usuarios, gestionar=${canManage}`}</div>
      <div>{`Usuario actual ${currentUserId}`}</div>
    </div>
  ),
}));

import AdminUsuariosPage from './page';

describe('AdminUsuariosPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = null;
    state.invitations = [];
  });

  it('redirige a /login si no hay sesión', async () => {
    await expect(AdminUsuariosPage()).rejects.toThrow('REDIRECT_LOGIN');
  });

  it('da al superadmin todas las sedes, invitaciones y gestión de roles', async () => {
    state.user = superadmin;
    state.invitations = [activeInvitation()];

    render(await AdminUsuariosPage());

    expect(screen.getByRole('heading', { level: 1, name: 'Usuarios e invitaciones' })).toBeVisible();
    expect(screen.getByText('Panel con 2 sede, 1 invitación, invitar=true')).toBeVisible();
    expect(document.querySelector('button[form="invitar-usuario"]')).toBeNull();
    expect(screen.getByText('Roles con 2 usuarios, gestionar=true')).toBeVisible();
    expect(screen.getByText('Usuario actual admin-1')).toBeVisible();
  });

  it('acota al pastor a su sede: ve solo la invitación de A, nunca la de B', async () => {
    state.user = pastor;
    state.invitations = [
      activeInvitation({ id: 'inv-a', sedeId: 'sede-1', email: 'de-a@gracia.org' }),
      activeInvitation({ id: 'inv-b', sedeId: 'sede-2', email: 'de-b@gracia.org' }),
    ];

    render(await AdminUsuariosPage());

    expect(screen.getByText('Panel con 1 sede, 1 invitación, invitar=false')).toBeVisible();
    expect(screen.getByText('de-a@gracia.org')).toBeVisible();
    expect(screen.queryByText('de-b@gracia.org')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Invitar usuario' })).toBeNull();
    expect(screen.getByText('Roles con 1 usuarios, gestionar=false')).toBeVisible();
    expect(screen.getByText('Usuario actual user-2')).toBeVisible();
  });
});
