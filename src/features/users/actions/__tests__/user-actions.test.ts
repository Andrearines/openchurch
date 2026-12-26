import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { SessionUser } from '@/features/auth/domain/session';
import {
  activeInvitation,
  makeMailer,
  NOW,
  PASSWORD,
  pastor,
  superadmin,
  TOKEN,
} from '@/features/users/__tests__/fixtures';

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
  name: string;
  email: string;
  passwordHash?: string;
  role: string;
  isSuperadmin: boolean;
  sedeId: string | null;
}

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  userError: null as Error | null,
  transactionError: null as Error | null,
  invitations: [] as InvitationRow[],
  users: [] as UserRow[],
  mailer: null as { send: (message: { to: string; subject: string; text: string }) => Promise<void> } | null,
}));

const db = vi.hoisted(() => {
  const invitation = {
    create: async ({ data }: { data: Record<string, unknown> }) => {
      const row: InvitationRow = {
        id: `inv-${state.invitations.length + 1}`,
        tokenHash: String(data.tokenHash),
        email: String(data.email),
        name: String(data.name),
        sedeId: String(data.sedeId),
        role: String(data.role),
        status: 'pending',
        expiresAt: data.expiresAt as Date,
        createdAt: new Date(),
        acceptedAt: null,
        sede: { name: 'Templo Principal' },
      };
      state.invitations.push(row);
      return row;
    },
    findFirst: async ({
      where,
    }: {
      where: { email: string; status: string; expiresAt: { gt: Date } };
    }) =>
      state.invitations.find(
        (row) =>
          row.email === where.email &&
          row.status === where.status &&
          row.expiresAt.getTime() > where.expiresAt.gt.getTime(),
      ) ?? null,
    findUnique: async ({ where }: { where: { tokenHash: string } }) =>
      state.invitations.find((row) => row.tokenHash === where.tokenHash) ?? null,
    findMany: async ({ where }: { where?: { sedeId?: string } }) =>
      state.invitations
        .filter((row) => where?.sedeId === undefined || row.sedeId === where.sedeId)
        .map((row) => ({ ...row })),
    updateMany: async ({
      where,
      data,
    }: {
      where: { id: string; status: string; expiresAt: { gt: Date } };
      data: { status: string; acceptedAt: Date };
    }) => {
      const row = state.invitations.find(
        (item) =>
          item.id === where.id &&
          item.status === where.status &&
          item.expiresAt.getTime() > where.expiresAt.gt.getTime(),
      );
      if (!row) return { count: 0 };
      row.status = data.status;
      row.acceptedAt = data.acceptedAt;
      return { count: 1 };
    },
  };

  const user = {
    findUnique: async ({ where }: { where: { email?: string; id?: string } }) => {
      if (where.email !== undefined) {
        return state.users.find((row) => row.email === where.email) ?? null;
      }
      if (where.id !== undefined) {
        return state.users.find((row) => row.id === where.id) ?? null;
      }
      return null;
    },
    create: async ({ data }: { data: Omit<UserRow, 'id' | 'isSuperadmin'> }) => {
      const row: UserRow = {
        id: `user-${state.users.length + 1}`,
        ...data,
        isSuperadmin: false,
      };
      state.users.push(row);
      return { ...row };
    },
  };

  return { invitation, user };
});

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
  headers: vi.fn(
    async () => new Headers({ host: 'localhost:8000', 'x-forwarded-proto': 'http' }),
  ),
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
vi.mock('../../data/mailer', () => ({ mailerFromEnv: () => state.mailer }));
vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    invitation: db.invitation,
    user: db.user,
    $transaction: async (callback: (tx: unknown) => Promise<unknown>) => {
      if (state.transactionError) throw state.transactionError;
      return callback({ invitation: { updateMany: db.invitation.updateMany }, user: db.user });
    },
  },
}));

import { PrismaInvitationRepository } from '../../data/invitation-repository';
import {
  INITIAL_ACCEPT_STATE,
  INITIAL_INVITE_STATE,
} from '../user-action-states';
import { acceptInvitationAction, inviteUserAction } from '../user-actions';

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

function futureDate(): Date {
  return new Date(Date.now() + 60 * 60 * 1000);
}

function seedInvitation() {
  const invitation = activeInvitation({ expiresAt: futureDate(), createdAt: NOW });
  state.invitations = [
    {
      ...invitation,
      status: 'pending',
      acceptedAt: null,
      sede: { name: 'Templo Principal' },
    },
  ];
}

function expectAdminLayoutRevalidated() {
  expect(revalidatePath).toHaveBeenCalledTimes(1);
  expect(revalidatePath).toHaveBeenCalledWith('/(admin)/admin', 'layout');
}

describe('inviteUserAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.user = superadmin;
    state.userError = null;
    state.transactionError = null;
    state.invitations = [];
    state.users = [];
    state.mailer = null;
  });

  it('con SMTP fallido mantiene la invitación persistida, revalida el layout admin y ofrece el enlace', async () => {
    state.mailer = makeMailer(true).mailer;

    const result = await inviteUserAction(INITIAL_INVITE_STATE, inviteForm());

    expect(result.emailSent).toBe(false);
    expect(result.link).toMatch(/^http:\/\/localhost:8000\/invitacion\/.+/);
    expect(result.error).toMatch(/Comparte el enlace manualmente/);
    expect(result.error).not.toMatch(/secreto|SMTP_PASS/i);
    expectAdminLayoutRevalidated();

    const listed = await new PrismaInvitationRepository().list(null);
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({
      email: 'maria@gracia.org',
      name: 'María Ruiz',
      status: 'pending',
      sedeId: 'sede-1',
      role: 'ADMIN',
    });
  });

  it('con SMTP configurado envía el correo y revalida tras persistir', async () => {
    const { mailer, sent } = makeMailer();
    state.mailer = mailer;

    const result = await inviteUserAction(INITIAL_INVITE_STATE, inviteForm());

    expect(result).toMatchObject({
      error: null,
      emailSent: true,
      emailStatus: 'Invitación enviada por correo.',
    });
    expect(sent).toHaveLength(1);
    expect(sent[0].text).toContain(result.link);
    expectAdminLayoutRevalidated();
    expect(state.invitations).toHaveLength(1);
  });

  it('un duplicado o una entrada inválida no persiste ni revalida ni muestra enlace', async () => {
    state.users = [
      {
        id: 'u-existente',
        name: 'Existente',
        email: 'maria@gracia.org',
        role: 'ADMIN',
        isSuperadmin: false,
        sedeId: 'sede-1',
      },
    ];

    const result = await inviteUserAction(INITIAL_INVITE_STATE, inviteForm());

    expect(result).toEqual({
      ...INITIAL_INVITE_STATE,
      error: 'Ya existe un usuario con ese correo.',
    });
    expect(state.invitations).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();

    state.users = [];
    const invalid = await inviteUserAction(
      INITIAL_INVITE_STATE,
      inviteForm({ role: 'SUPERADMIN' }),
    );
    expect(invalid.error).toMatch(/Revisa el nombre/);
    expect(invalid.link).toBeNull();
    expect(state.invitations).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un usuario sin permiso o un fallo inesperado no invitan ni revalidan', async () => {
    state.user = pastor;
    const forbidden = await inviteUserAction(INITIAL_INVITE_STATE, inviteForm());
    expect(forbidden.error).toMatch(/No tienes permiso/);
    expect(state.invitations).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();

    state.user = superadmin;
    state.userError = new Error('No se pudo leer la sesión');
    const failed = await inviteUserAction(INITIAL_INVITE_STATE, inviteForm());
    expect(failed).toEqual({
      ...INITIAL_INVITE_STATE,
      error: 'No se pudo crear la invitación. Inténtalo de nuevo.',
    });
    expect(state.invitations).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe('acceptInvitationAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.user = null;
    state.userError = null;
    state.transactionError = null;
    state.users = [];
    seedInvitation();
    vi.mocked(redirect).mockImplementation((path: string) => {
      throw Object.assign(new Error('NEXT_REDIRECT'), {
        digest: `NEXT_REDIRECT;push;${path};307;`,
      });
    });
  });

  it('acepta la invitación, persiste el usuario, revalida el layout admin y luego redirige', async () => {
    await expect(
      acceptInvitationAction(INITIAL_ACCEPT_STATE, acceptForm()),
    ).rejects.toMatchObject({ message: 'NEXT_REDIRECT' });

    expect(state.invitations[0].status).toBe('accepted');
    expect(state.invitations[0].acceptedAt).not.toBeNull();
    expect(state.users).toHaveLength(1);
    expect(state.users[0]).toMatchObject({
      email: 'maria@gracia.org',
      name: 'María Ruiz',
      role: 'ADMIN',
      sedeId: 'sede-1',
      isSuperadmin: false,
    });
    expectAdminLayoutRevalidated();
    expect(redirect).toHaveBeenCalledWith('/login');

    const revalidateOrder = vi.mocked(revalidatePath).mock.invocationCallOrder[0];
    const redirectOrder = vi.mocked(redirect).mock.invocationCallOrder[0];
    expect(revalidateOrder).toBeLessThan(redirectOrder);
  });

  it('contraseña inválida o invitación no disponible no mutan, no revalidan ni redirigen', async () => {
    const invalid = await acceptInvitationAction(
      INITIAL_ACCEPT_STATE,
      acceptForm(TOKEN, 'corta', 'corta'),
    );
    expect(invalid.error).toMatch(/8 caracteres/);
    expect(state.invitations[0].status).toBe('pending');
    expect(state.users).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();

    state.invitations[0].status = 'accepted';
    const unavailable = await acceptInvitationAction(INITIAL_ACCEPT_STATE, acceptForm());
    expect(unavailable.error).toMatch(/ya no está disponible/);
    expect(state.users).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('un fallo inesperado en la transacción no revalida ni redirige ni muestra éxito', async () => {
    state.transactionError = new Error('Fallo de BD con SQL sensible');

    await expect(acceptInvitationAction(INITIAL_ACCEPT_STATE, acceptForm())).resolves.toEqual({
      error: 'No se pudo activar la invitación. Inténtalo de nuevo.',
    });
    expect(state.invitations[0].status).toBe('pending');
    expect(state.users).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });
});
