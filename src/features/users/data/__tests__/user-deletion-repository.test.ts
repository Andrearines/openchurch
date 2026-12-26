import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DeleteUserOutcome } from '../user-management-repository';

interface FakeUser {
  id: string;
  isSuperadmin: boolean;
}

interface FakeSession {
  id: string;
  userId: string;
}

const state = vi.hoisted(() => ({
  users: [] as FakeUser[],
  sessions: [] as FakeSession[],
  counts: { post: 0, sermon: 0, event: 0, project: 0, checklist: 0, donation: 0 },
  calls: [] as string[],
  countCalls: [] as { model: string; where: Record<string, unknown> }[],
  findError: null as Error | null,
  deleteError: null as Error | null,
  sessionDeleteError: null as Error | null,
  deleteCount: 1,
}));

vi.mock('@/lib/db/prisma-client', () => {
  const tx = {
    user: {
      findUnique: async ({ where }: { where: { id: string } }) => {
        if (state.findError) throw state.findError;
        const row = state.users.find((user) => user.id === where.id);
        return row ? { ...row } : null;
      },
      deleteMany: async ({ where }: { where: { id: string; isSuperadmin: boolean } }) => {
        state.calls.push('delete:user');
        if (state.deleteError) throw state.deleteError;
        if (state.deleteCount === 0) return { count: 0 };
        const before = state.users.length;
        state.users = state.users.filter(
          (user) => !(user.id === where.id && user.isSuperadmin === where.isSuperadmin),
        );
        return { count: before - state.users.length };
      },
    },
    session: {
      deleteMany: async ({ where }: { where: { userId: string } }) => {
        state.calls.push('delete:sessions');
        if (state.sessionDeleteError) throw state.sessionDeleteError;
        const before = state.sessions.length;
        state.sessions = state.sessions.filter((session) => session.userId !== where.userId);
        return { count: before - state.sessions.length };
      },
    },
    post: {
      count: async ({ where }: { where: { authorId: string } }) => {
        state.countCalls.push({ model: 'post', where });
        return state.counts.post;
      },
    },
    sermon: {
      count: async ({ where }: { where: { authorId: string } }) => {
        state.countCalls.push({ model: 'sermon', where });
        return state.counts.sermon;
      },
    },
    event: {
      count: async ({ where }: { where: { authorId: string } }) => {
        state.countCalls.push({ model: 'event', where });
        return state.counts.event;
      },
    },
    project: {
      count: async ({ where }: { where: { authorId: string } }) => {
        state.countCalls.push({ model: 'project', where });
        return state.counts.project;
      },
    },
    projectChecklistItem: {
      count: async ({ where }: { where: { doneById: string } }) => {
        state.countCalls.push({ model: 'checklist', where });
        return state.counts.checklist;
      },
    },
    donation: {
      count: async ({ where }: { where: { confirmedById: string } }) => {
        state.countCalls.push({ model: 'donation', where });
        return state.counts.donation;
      },
    },
  };

  return {
    prisma: {
      $transaction: async (callback: (client: typeof tx) => Promise<DeleteUserOutcome>) => {
        const users = state.users.map((user) => ({ ...user }));
        const sessions = state.sessions.map((session) => ({ ...session }));
        try {
          return await callback(tx);
        } catch (error) {
          state.users = users;
          state.sessions = sessions;
          throw error;
        }
      },
    },
  };
});

import { PrismaUserManagementRepository } from '../user-management-repository';

describe('PrismaUserManagementRepository.deleteEligible', () => {
  const repository = new PrismaUserManagementRepository();

  beforeEach(() => {
    vi.clearAllMocks();
    state.users = [
      { id: 'u-1', isSuperadmin: false },
      { id: 'u-super', isSuperadmin: true },
    ];
    state.sessions = [
      { id: 's-1', userId: 'u-1' },
      { id: 's-2', userId: 'u-1' },
      { id: 's-3', userId: 'u-super' },
    ];
    state.counts = { post: 0, sermon: 0, event: 0, project: 0, checklist: 0, donation: 0 };
    state.calls = [];
    state.countCalls = [];
    state.findError = null;
    state.deleteError = null;
    state.sessionDeleteError = null;
    state.deleteCount = 1;
  });

  it('borra al usuario elegible y revoca sus sesiones en la misma transacción', async () => {
    await expect(repository.deleteEligible('u-1')).resolves.toBe('deleted');

    expect(state.calls).toEqual(['delete:user', 'delete:sessions']);
    expect(state.users.map((user) => user.id)).toEqual(['u-super']);
    expect(state.sessions.map((session) => session.id)).toEqual(['s-3']);
  });

  it('consulta las seis dependencias protegidas con el filtro correspondiente', async () => {
    await expect(repository.deleteEligible('u-1')).resolves.toBe('deleted');

    expect(state.countCalls).toEqual([
      { model: 'post', where: { authorId: 'u-1' } },
      { model: 'sermon', where: { authorId: 'u-1' } },
      { model: 'event', where: { authorId: 'u-1' } },
      { model: 'project', where: { authorId: 'u-1' } },
      { model: 'checklist', where: { doneById: 'u-1' } },
      { model: 'donation', where: { confirmedById: 'u-1' } },
    ]);
  });

  it.each<[keyof typeof state.counts, string]>([
    ['post', 'posts'],
    ['sermon', 'prédicas'],
    ['event', 'eventos'],
    ['project', 'proyectos'],
    ['checklist', 'checklist'],
    ['donation', 'confirmaciones'],
  ])('devuelve hasHistory con %s y no borra usuario ni sesiones', async (key) => {
    state.counts[key] = 1;

    await expect(repository.deleteEligible('u-1')).resolves.toBe('hasHistory');

    expect(state.calls).toEqual([]);
    expect(state.users.map((user) => user.id)).toContain('u-1');
    expect(state.sessions.map((session) => session.id)).toContain('s-1');
  });

  it('devuelve notfound si el usuario no existe y no revoca sesiones', async () => {
    await expect(repository.deleteEligible('inexistente')).resolves.toBe('notfound');
    expect(state.calls).toEqual([]);
    expect(state.sessions).toHaveLength(3);
  });

  it('devuelve protected para el superadmin sin consultar dependencias ni borrar', async () => {
    await expect(repository.deleteEligible('u-super')).resolves.toBe('protected');
    expect(state.calls).toEqual([]);
    expect(state.countCalls).toEqual([]);
    expect(state.users).toHaveLength(2);
    expect(state.sessions).toHaveLength(3);
  });

  it('si el borrado del usuario falla, la transacción restaura usuario y sesiones', async () => {
    state.deleteError = new Error('SQLITE_CONSTRAINT: FK');

    await expect(repository.deleteEligible('u-1')).rejects.toThrow('SQLITE_CONSTRAINT');
    expect(state.users.map((user) => user.id)).toEqual(['u-1', 'u-super']);
    expect(state.sessions).toHaveLength(3);
    expect(state.calls).toEqual(['delete:user']);
  });

  it('si la revocación de sesiones falla, la transacción restaura el usuario eliminado', async () => {
    state.sessionDeleteError = new Error('DATABASE_URL=postgres://user:clave@host/db');

    await expect(repository.deleteEligible('u-1')).rejects.toThrow('DATABASE_URL');
    expect(state.users.map((user) => user.id)).toEqual(['u-1', 'u-super']);
    expect(state.sessions).toHaveLength(3);
  });

  it('si la fila desaparece en la carrera, devuelve notfound sin tocar sesiones', async () => {
    state.deleteCount = 0;

    await expect(repository.deleteEligible('u-1')).resolves.toBe('notfound');
    expect(state.calls).toEqual(['delete:user']);
    expect(state.sessions).toHaveLength(3);
  });

  it('si falla la lectura del objetivo, propaga el error a la transacción', async () => {
    state.findError = new Error('BD caída');

    await expect(repository.deleteEligible('u-1')).rejects.toThrow('BD caída');
    expect(state.calls).toEqual([]);
  });
});
