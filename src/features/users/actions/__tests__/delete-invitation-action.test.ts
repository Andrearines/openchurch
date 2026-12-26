import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import {
  activeInvitation,
  pastor,
  sedeAdmin,
  superadmin,
  viewer,
} from '@/features/users/__tests__/fixtures';
import type { Invitation } from '../../domain/invitation';

interface InvitationRow {
  id: string;
  tokenHash: string;
  email: string;
  name: string;
  sedeId: string;
  role: string;
  status: string;
  expiresAt: Date;
  createdAt: Date;
  acceptedAt: Date | null;
  sede: { name: string } | null;
}

interface UserRow {
  id: string;
  email: string;
  name: string;
  role: string;
  isSuperadmin: boolean;
  sedeId: string | null;
}

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  userError: null as unknown,
  invitations: [] as InvitationRow[],
  users: [] as UserRow[],
  findError: null as Error | null,
  deleteError: null as Error | null,
  deleteCount: null as number | null,
  userDeleteCalls: 0,
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => {
    if (state.userError) throw state.userError;
    return state.user;
  }),
}));
vi.mock('@/features/setup/data/site-read-repository', () => ({
  getChurchBrand: vi.fn(async () => ({
    name: 'Iglesia Gracia',
    currency: 'USD',
    logoKey: null,
    contactEmail: 'hola@gracia.org',
  })),
}));
vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    invitation: {
      findUnique: async ({ where }: { where: { id?: string; tokenHash?: string } }) => {
        if (state.findError) throw state.findError;
        const row = state.invitations.find((item) =>
          where.id !== undefined
            ? item.id === where.id
            : where.tokenHash !== undefined && item.tokenHash === where.tokenHash,
        );
        return row ? { ...row } : null;
      },
      deleteMany: async ({ where }: { where: { id: string; sedeId: string } }) => {
        if (state.deleteError) throw state.deleteError;
        if (state.deleteCount !== null) return { count: state.deleteCount };
        const before = state.invitations.length;
        state.invitations = state.invitations.filter(
          (item) => !(item.id === where.id && item.sedeId === where.sedeId),
        );
        return { count: before - state.invitations.length };
      },
    },
    user: {
      deleteMany: async () => {
        state.userDeleteCalls += 1;
        return { count: 0 };
      },
    },
  },
}));

import { INITIAL_INVITATION_DELETE_STATE } from '../user-action-states';
import { deleteInvitationAction } from '../user-actions';

function invitationRow(overrides: Partial<Invitation> = {}): InvitationRow {
  const invitation = activeInvitation(overrides);
  return {
    id: invitation.id,
    tokenHash: invitation.tokenHash,
    email: invitation.email,
    name: invitation.name,
    sedeId: invitation.sedeId,
    role: invitation.role,
    status: invitation.status,
    expiresAt: invitation.expiresAt,
    createdAt: invitation.createdAt,
    acceptedAt: invitation.acceptedAt,
    sede: invitation.sedeName ? { name: invitation.sedeName } : null,
  };
}

function form(invitationId = 'inv-1'): FormData {
  const data = new FormData();
  data.set('invitationId', invitationId);
  return data;
}

function redirectError(url: string): Error & { digest: string } {
  return Object.assign(new Error(`NEXT_REDIRECT ${url}`), {
    digest: `NEXT_REDIRECT;replace;${url};303;`,
  });
}

describe('deleteInvitationAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.user = superadmin;
    state.userError = null;
    state.users = [
      {
        id: 'user-aceptado',
        email: 'maria@gracia.org',
        name: 'María Ruiz',
        role: 'ADMIN',
        isSuperadmin: false,
        sedeId: 'sede-1',
      },
    ];
    state.invitations = [
      invitationRow({
        id: 'inv-aceptada',
        status: 'accepted',
        acceptedAt: new Date('2026-12-18T13:00:00.000Z'),
      }),
    ];
    state.findError = null;
    state.deleteError = null;
    state.deleteCount = null;
    state.userDeleteCalls = 0;
  });

  it('el ADMIN de la sede elimina una invitación aceptada y conserva al usuario ya creado', async () => {
    state.user = sedeAdmin;

    await expect(deleteInvitationAction(INITIAL_INVITATION_DELETE_STATE, form('inv-aceptada'))).resolves.toEqual({
      error: null,
      success: 'Invitación eliminada.',
    });

    expect(state.invitations).toHaveLength(0);
    expect(state.users).toHaveLength(1);
    expect(state.users[0]).toMatchObject({ id: 'user-aceptado', email: 'maria@gracia.org' });
    expect(state.userDeleteCalls).toBe(0);
    expect(revalidatePath).toHaveBeenCalledTimes(1);
    expect(revalidatePath).toHaveBeenCalledWith('/(admin)/admin', 'layout');
  });

  it('el superadmin elimina una invitación de cualquier sede y revalida solo tras el éxito', async () => {
    state.invitations = [
      invitationRow({ id: 'inv-sede-2', sedeId: 'sede-2', sedeName: 'Capilla Norte' }),
    ];

    await expect(deleteInvitationAction(INITIAL_INVITATION_DELETE_STATE, form('inv-sede-2'))).resolves.toEqual({
      error: null,
      success: 'Invitación eliminada.',
    });

    expect(state.invitations).toHaveLength(0);
    expect(state.users).toHaveLength(1);
    expect(state.userDeleteCalls).toBe(0);
    expect(revalidatePath).toHaveBeenCalledTimes(1);
  });

  it('el ADMIN de una sede no elimina invitaciones ajenas ni revalida', async () => {
    state.user = sedeAdmin;
    state.invitations = [
      invitationRow({ id: 'inv-ajena', sedeId: 'sede-2', sedeName: 'Capilla Norte' }),
    ];

    await expect(deleteInvitationAction(INITIAL_INVITATION_DELETE_STATE, form('inv-ajena'))).resolves.toEqual({
      error: 'No tienes permiso sobre esa sede.',
      success: null,
    });

    expect(state.invitations).toHaveLength(1);
    expect(state.users).toHaveLength(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each<[string, SessionUser | null]>([
    ['sin sesión', null],
    ['viewer', viewer],
    ['pastor', pastor],
  ])('rechaza a %s sin borrar ni revalidar', async (_name, actor) => {
    state.user = actor;

    const result = await deleteInvitationAction(INITIAL_INVITATION_DELETE_STATE, form('inv-aceptada'));

    expect(result).toMatchObject({ error: /No tienes permiso/, success: null });
    expect(state.invitations).toHaveLength(1);
    expect(state.users).toHaveLength(1);
    expect(state.userDeleteCalls).toBe(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('devuelve notfound si la invitación no existe o desaparece antes de borrar, sin revalidar', async () => {
    await expect(deleteInvitationAction(INITIAL_INVITATION_DELETE_STATE, form('no-existe'))).resolves.toEqual({
      error: 'No se encontró la invitación en este ámbito.',
      success: null,
    });
    expect(revalidatePath).not.toHaveBeenCalled();

    state.deleteCount = 0;
    await expect(deleteInvitationAction(INITIAL_INVITATION_DELETE_STATE, form('inv-aceptada'))).resolves.toEqual({
      error: 'No se encontró la invitación en este ámbito.',
      success: null,
    });
    expect(state.invitations).toHaveLength(1);
    expect(state.users).toHaveLength(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un fallo de lectura o borrado devuelve error genérico sin filtrar secretos y conserva la invitación', async () => {
    state.findError = new Error('SMTP_PASS=secreto-super-seguro');

    const readError = await deleteInvitationAction(INITIAL_INVITATION_DELETE_STATE, form('inv-aceptada'));
    expect(readError).toEqual({
      error: 'No se pudo eliminar la invitación. Inténtalo de nuevo.',
      success: null,
    });
    expect(readError.error).not.toMatch(/SMTP_PASS|secreto/i);
    expect(revalidatePath).not.toHaveBeenCalled();

    state.findError = null;
    state.deleteError = new Error('DATABASE_URL=postgres://user:clave@host/db');
    const deleteError = await deleteInvitationAction(INITIAL_INVITATION_DELETE_STATE, form('inv-aceptada'));
    expect(deleteError).toEqual({
      error: 'No se pudo eliminar la invitación. Inténtalo de nuevo.',
      success: null,
    });
    expect(deleteError.error).not.toMatch(/DATABASE_URL|clave/i);
    expect(state.invitations).toHaveLength(1);
    expect(state.users).toHaveLength(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('propaga NEXT_REDIRECT sin convertirlo en error ni revalidar', async () => {
    const redirectSignal = redirectError('/admin/panel');
    state.userError = redirectSignal;

    await expect(
      deleteInvitationAction(INITIAL_INVITATION_DELETE_STATE, form('inv-aceptada')),
    ).rejects.toBe(redirectSignal);
    expect(state.invitations).toHaveLength(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
