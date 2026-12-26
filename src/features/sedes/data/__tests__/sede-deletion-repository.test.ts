import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSede } from '../../__tests__/fixtures';
import type { Sede } from '../../domain/sede';

type DependencyKey =
  | 'user'
  | 'invitation'
  | 'post'
  | 'sermon'
  | 'event'
  | 'project'
  | 'bankAccount'
  | 'donation'
  | 'siteImage';

interface CountCall {
  model: DependencyKey;
  where: Record<string, unknown>;
}

const state = vi.hoisted(() => ({
  sedes: [] as (Sede & { createdAt: Date })[],
  counts: {
    user: 0,
    invitation: 0,
    post: 0,
    sermon: 0,
    event: 0,
    project: 0,
    bankAccount: 0,
    donation: 0,
    siteImage: 0,
  } as Record<DependencyKey, number>,
  countCalls: [] as CountCall[],
  calls: [] as string[],
  deleteCount: 1,
  failModel: null as DependencyKey | null,
  failDelete: false,
  failPromotion: false,
}));

vi.mock('@/lib/db/prisma-client', () => {
  const createTransactionClient = () => ({
    sede: {
      findUnique: async ({ where }: { where: { id?: string; slug?: string } }) => {
        state.calls.push('find:unique');
        const row = state.sedes.find(
          (sede) =>
            (where.id === undefined || sede.id === where.id) &&
            (where.slug === undefined || sede.slug === where.slug),
        );
        return row ? { ...row } : null;
      },
      findFirst: async ({ where }: { where?: { id?: { not: string } } }) => {
        state.calls.push('find:first');
        const row = state.sedes
          .filter((sede) => where?.id?.not === undefined || sede.id !== where.id.not)
          .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())[0];
        return row ? { ...row } : null;
      },
      deleteMany: async ({ where }: { where: { id: string } }) => {
        state.calls.push('delete:sede');
        if (state.failDelete) throw new Error('DB delete failed');
        if (state.deleteCount === 0) return { count: 0 };
        const before = state.sedes.length;
        state.sedes = state.sedes.filter((sede) => sede.id !== where.id);
        return { count: before - state.sedes.length };
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<Sede> }) => {
        state.calls.push('update:sede');
        if (state.failPromotion) throw new Error('DB update failed');
        const row = state.sedes.find((sede) => sede.id === where.id);
        if (!row) throw new Error('Sede no encontrada');
        Object.assign(row, data);
        return { ...row };
      },
    },
    user: { count: async ({ where }: { where: Record<string, unknown> }) => count('user', where) },
    invitation: {
      count: async ({ where }: { where: Record<string, unknown> }) => count('invitation', where),
    },
    post: { count: async ({ where }: { where: Record<string, unknown> }) => count('post', where) },
    sermon: {
      count: async ({ where }: { where: Record<string, unknown> }) => count('sermon', where),
    },
    event: { count: async ({ where }: { where: Record<string, unknown> }) => count('event', where) },
    project: {
      count: async ({ where }: { where: Record<string, unknown> }) => count('project', where),
    },
    bankAccount: {
      count: async ({ where }: { where: Record<string, unknown> }) => count('bankAccount', where),
    },
    donation: {
      count: async ({ where }: { where: Record<string, unknown> }) => count('donation', where),
    },
    siteImage: {
      count: async ({ where }: { where: Record<string, unknown> }) => count('siteImage', where),
    },
  });

  function count(model: DependencyKey, where: Record<string, unknown>): number {
    state.calls.push(`count:${model}`);
    state.countCalls.push({ model, where });
    if (state.failModel === model) throw new Error(`DB count failed: ${model}`);
    return state.counts[model];
  }

  const tx = createTransactionClient();

  return {
    prisma: {
      $transaction: async (callback: (client: typeof tx) => Promise<unknown>) => {
        const snapshot = state.sedes.map((sede) => ({ ...sede }));
        try {
          return await callback(tx);
        } catch (error) {
          state.sedes = snapshot;
          throw error;
        }
      },
    },
  };
});

import { PrismaSedeRepository } from '../sede-repository';

function storedSede(overrides: Partial<Sede & { createdAt: Date }> = {}): Sede & { createdAt: Date } {
  return {
    ...makeSede(overrides),
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}

function storedSedes(): (Sede & { createdAt: Date })[] {
  return [
    storedSede({ id: 'sede-1', slug: 'sede-1', isMain: true }),
    storedSede({
      id: 'sede-2',
      slug: 'sede-2',
      name: 'Sede Dos',
      createdAt: new Date('2026-02-01T00:00:00.000Z'),
      isMain: false,
    }),
  ];
}

describe('PrismaSedeRepository.deleteEligible', () => {
  const repository = new PrismaSedeRepository();

  beforeEach(() => {
    vi.clearAllMocks();
    state.sedes = storedSedes();
    state.counts = {
      user: 0,
      invitation: 0,
      post: 0,
      sermon: 0,
      event: 0,
      project: 0,
      bankAccount: 0,
      donation: 0,
      siteImage: 0,
    };
    state.countCalls = [];
    state.calls = [];
    state.deleteCount = 1;
    state.failModel = null;
    state.failDelete = false;
    state.failPromotion = false;
  });

  it('consulta todas las dependencias por sede y evento M:N, y borra luego una sede vacía', async () => {
    await expect(repository.deleteEligible('sede-1')).resolves.toBe('deleted');

    expect(state.countCalls).toEqual([
      { model: 'user', where: { sedeId: 'sede-1' } },
      { model: 'invitation', where: { sedeId: 'sede-1' } },
      { model: 'post', where: { sedeId: 'sede-1' } },
      { model: 'sermon', where: { sedeId: 'sede-1' } },
      { model: 'event', where: { sedes: { some: { id: 'sede-1' } } } },
      { model: 'project', where: { sedeId: 'sede-1' } },
      { model: 'bankAccount', where: { sedeId: 'sede-1' } },
      { model: 'donation', where: { sedeId: 'sede-1' } },
      { model: 'siteImage', where: { sedeId: 'sede-1' } },
    ]);
    expect(state.calls.slice(-3)).toEqual(['delete:sede', 'find:first', 'update:sede']);
    expect(state.sedes.map((sede) => sede.id)).toEqual(['sede-2']);
  });

  const dependencies: DependencyKey[] = [
    'user',
    'invitation',
    'post',
    'sermon',
    'event',
    'project',
    'bankAccount',
    'donation',
    'siteImage',
  ];

  it.each(dependencies)(
    'devuelve hasDependencies sin borrar ni promover cuando hay %s',
    async (dependency) => {
      state.counts[dependency] = 1;

      await expect(repository.deleteEligible('sede-1')).resolves.toBe('hasDependencies');

      expect(state.sedes.map((sede) => sede.id)).toEqual(['sede-1', 'sede-2']);
      expect(state.sedes[0].isMain).toBe(true);
      expect(state.sedes[1].isMain).toBe(false);
      expect(state.calls).not.toContain('delete:sede');
      expect(state.calls).not.toContain('update:sede');
    },
  );

  it('promueve otra sede como principal al borrar la principal vacía', async () => {
    await expect(repository.deleteEligible('sede-1')).resolves.toBe('deleted');

    expect(state.calls).toEqual([
      'find:unique',
      ...dependencies.map((dependency) => `count:${dependency}`),
      'delete:sede',
      'find:first',
      'update:sede',
    ]);
    expect(state.sedes).toHaveLength(1);
    expect(state.sedes[0]).toMatchObject({ id: 'sede-2', isMain: true });
  });

  it('no promueve nada al borrar una sede no principal ni cuando no quedan otras', async () => {
    await expect(repository.deleteEligible('sede-2')).resolves.toBe('deleted');
    expect(state.calls).not.toContain('find:first');
    expect(state.calls).not.toContain('update:sede');
    expect(state.sedes.map((sede) => sede.id)).toEqual(['sede-1']);
    expect(state.sedes[0].isMain).toBe(true);

    state.calls = [];
    state.sedes = [storedSede({ id: 'unica', slug: 'unica', isMain: true })];
    await expect(repository.deleteEligible('unica')).resolves.toBe('deleted');
    expect(state.calls).toContain('find:first');
    expect(state.calls).not.toContain('update:sede');
    expect(state.sedes).toEqual([]);
  });

  it('devuelve notfound si la sede no existe o desaparece antes del borrado', async () => {
    await expect(repository.deleteEligible('inexistente')).resolves.toBe('notfound');
    expect(state.calls).toEqual(['find:unique']);

    state.calls = [];
    state.deleteCount = 0;
    await expect(repository.deleteEligible('sede-1')).resolves.toBe('notfound');
    expect(state.calls).not.toContain('find:first');
    expect(state.calls).not.toContain('update:sede');
    expect(state.sedes).toHaveLength(2);
  });

  it('revierte la transacción si falla el borrado o la promoción', async () => {
    state.failDelete = true;
    await expect(repository.deleteEligible('sede-1')).rejects.toThrow('DB delete failed');
    expect(state.sedes.map((sede) => [sede.id, sede.isMain])).toEqual([
      ['sede-1', true],
      ['sede-2', false],
    ]);

    state.failDelete = false;
    state.failPromotion = true;
    await expect(repository.deleteEligible('sede-1')).rejects.toThrow('DB update failed');
    expect(state.sedes.map((sede) => [sede.id, sede.isMain])).toEqual([
      ['sede-1', true],
      ['sede-2', false],
    ]);
  });

  it('propaga fallos de conteo sin borrar ni promover', async () => {
    state.failModel = 'donation';
    await expect(repository.deleteEligible('sede-1')).rejects.toThrow('DB count failed: donation');
    expect(state.sedes.map((sede) => [sede.id, sede.isMain])).toEqual([
      ['sede-1', true],
      ['sede-2', false],
    ]);
  });
});
