import type { UserRecord, UserRepository } from '@/features/auth/data/user-repository';
import type { SessionUser } from '@/features/auth/domain/session';
import type { ManagedUser, UserManagementRepository } from '../data/user-management-repository';
import type { AcceptedUser, InvitationRepository } from '../data/invitation-repository';
import type { Mailer, MailMessage } from '../data/mailer';
import { hashInvitationToken, type Invitation } from '../domain/invitation';

export const NOW = new Date('2026-12-18T12:00:00.000Z');
export const TOKEN = 'token-de-invitacion-valido';
export const PASSWORD = 'clave-segura-123';

export const superadmin: SessionUser = {
  id: 'admin-1',
  name: 'Luis Gómez',
  email: 'admin@gracia.org',
  role: 'SUPERADMIN',
  isSuperadmin: true,
  sedeId: null,
};

export const pastor: SessionUser = {
  ...superadmin,
  id: 'user-2',
  name: 'Ana Pérez',
  email: 'pastor@gracia.org',
  role: 'PASTOR',
  isSuperadmin: false,
  sedeId: 'sede-1',
};

export const sedeAdmin: SessionUser = {
  ...superadmin,
  id: 'user-admin',
  name: 'David Salgado',
  email: 'admin-sede@gracia.org',
  role: 'ADMIN',
  isSuperadmin: false,
  sedeId: 'sede-1',
};

export const viewer: SessionUser = {
  ...superadmin,
  id: 'user-viewer',
  name: 'Sofía Benítez',
  email: 'viewer@gracia.org',
  role: 'VIEWER',
  isSuperadmin: false,
  sedeId: 'sede-1',
};

export function activeInvitation(overrides: Partial<Invitation> = {}): Invitation {
  return {
    id: 'inv-1',
    tokenHash: hashInvitationToken(TOKEN),
    email: 'maria@gracia.org',
    name: 'María Ruiz',
    sedeId: 'sede-1',
    role: 'ADMIN',
    status: 'pending',
    expiresAt: new Date(NOW.getTime() + 24 * 60 * 60 * 1000),
    createdAt: NOW,
    acceptedAt: null,
    sedeName: 'Templo Principal',
    ...overrides,
  };
}

export function makeInvitationRepository(rows: Invitation[] = []) {
  const store = [...rows];
  const repository: InvitationRepository = {
    create: async (data) => {
      const row: Invitation = {
        ...data,
        id: `inv-${store.length + 1}`,
        status: 'pending',
        createdAt: NOW,
        acceptedAt: null,
        sedeName: 'Templo Principal',
      };
      store.push(row);
      return row;
    },
    findPendingByEmail: async (email, now) =>
      store.find(
        (row) =>
          row.email === email &&
          row.status === 'pending' &&
          row.expiresAt.getTime() > now.getTime(),
      ) ?? null,
    findByTokenHash: async (tokenHash) => store.find((row) => row.tokenHash === tokenHash) ?? null,
    findById: async (id) => store.find((row) => row.id === id) ?? null,
    list: async (scope) =>
      store.filter((row) => scope === null || row.sedeId === scope).map((row) => ({ ...row })),
    acceptWithUser: async (input) => {
      const invitation = store.find(
        (row) =>
          row.id === input.invitationId &&
          row.status === 'pending' &&
          row.expiresAt.getTime() > input.acceptedAt.getTime(),
      );
      if (!invitation) return null;
      invitation.status = 'accepted';
      invitation.acceptedAt = input.acceptedAt;
      const user: AcceptedUser = {
        id: 'user-nuevo',
        ...input.user,
        isSuperadmin: false,
      };
      return user;
    },
    delete: async (id, sedeId) => {
      const index = store.findIndex((row) => row.id === id && row.sedeId === sedeId);
      if (index < 0) return false;
      store.splice(index, 1);
      return true;
    },
  };
  return { store, repository };
}

export function makeUserManagementRepository(rows: ManagedUser[] = []) {
  const store = [...rows];
  const repository: UserManagementRepository = {
    listForScope: async (scope) =>
      store.filter((row) => scope === null || row.sedeId === scope).map((row) => ({ ...row })),
    findById: async (id) => {
      const row = store.find((item) => item.id === id);
      return row ? { ...row } : null;
    },
    updateRole: async (id, role) => {
      const row = store.find((item) => item.id === id && !item.isSuperadmin);
      if (!row) throw new Error('No se puede modificar el superadministrador.');
      row.role = role;
    },
    deleteEligible: async (id) => {
      const index = store.findIndex((item) => item.id === id);
      if (index < 0) return 'notfound';
      if (store[index].isSuperadmin) return 'protected';
      store.splice(index, 1);
      return 'deleted';
    },
  };
  return { store, repository };
}

export function makeUserRepository(existingEmails: string[] = []) {
  const users: UserRepository = {
    findByEmail: async (email) => {
      const found = existingEmails.some((value) => value.toLowerCase() === email.toLowerCase());
      if (!found) return null;
      return {
        id: 'user-existente',
        name: 'Existente',
        email,
        passwordHash: 'scrypt:00:00',
        role: 'ADMIN',
        isSuperadmin: false,
        sedeId: 'sede-1',
      } satisfies UserRecord;
    },
    findById: async () => null,
  };
  return users;
}

export function makeMailer(fail = false) {
  const sent: MailMessage[] = [];
  const mailer: Mailer = {
    send: async (message) => {
      if (fail) throw new Error('SMTP_PASSWORD=secreto-no-debe-filtrarse');
      sent.push(message);
    },
  };
  return { mailer, sent };
}
