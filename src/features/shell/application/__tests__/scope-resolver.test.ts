import { describe, expect, it } from 'vitest';
import { makeSede } from '@/features/sedes/__tests__/fixtures';
import type { SedeRepository } from '@/features/sedes/data/sede-repository';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';
import { resolveActiveScope } from '../scope-resolver';

const sedeA = makeSede({ id: 'sede-1', slug: 'sede-a', name: 'Sede A' });
const sedeB = makeSede({ id: 'sede-2', slug: 'sede-b', name: 'Sede B', isMain: false });

const sedes: SedeRepository = {
  list: async () => [sedeA, sedeB],
  findBySlug: async (slug) => [sedeA, sedeB].find((sede) => sede.slug === slug) ?? null,
  findById: async (id) => [sedeA, sedeB].find((sede) => sede.id === id) ?? null,
  create: async () => sedeA,
  update: async () => sedeA,
  clearMain: async () => undefined,
  deleteEligible: async () => 'notfound',
  transaction: async (callback) => callback(sedes),
};

describe('resolveActiveScope', () => {
  it('el superadmin puede estar en Global o en cualquier sede', async () => {
    const global = await resolveActiveScope(
      { user: superadmin, cookieSlug: null },
      { sedes },
    );
    expect(global.scope).toEqual({ kind: 'global' });
    expect(global.allowed).toHaveLength(3);

    const inB = await resolveActiveScope(
      { user: superadmin, cookieSlug: 'sede-b' },
      { sedes },
    );
    expect(inB.scope).toMatchObject({ kind: 'sede', slug: 'sede-b', sedeId: 'sede-2' });
    expect(inB.error).toBeNull();
  });

  it('un usuario de A nunca ve Global ni B aunque manipule la cookie', async () => {
    for (const cookieSlug of ['sede-b', 'inexistente', '']) {
      const result = await resolveActiveScope(
        { user: sedeAdmin, cookieSlug: cookieSlug || null },
        { sedes },
      );
      expect(result.scope).toMatchObject({ kind: 'sede', slug: 'sede-a', sedeId: 'sede-1' });
      expect(result.allowed).toHaveLength(1);
      expect(result.error).toBeNull();
    }
  });

  it('un deep-link a B desde A se rechaza sin filtrar la sede', async () => {
    const denied = await resolveActiveScope(
      { user: sedeAdmin, cookieSlug: null, forcedSlug: 'sede-b' },
      { sedes },
    );
    expect(denied.error).toBe('forbidden');
    expect(denied.scope).toMatchObject({ slug: 'sede-a' });

    const allowed = await resolveActiveScope(
      { user: superadmin, cookieSlug: null, forcedSlug: 'sede-b' },
      { sedes },
    );
    expect(allowed.error).toBeNull();
    expect(allowed.scope).toMatchObject({ slug: 'sede-b' });
  });

  it('sin usuario no ofrece ámbitos', async () => {
    const result = await resolveActiveScope({ user: null, cookieSlug: 'sede-a' }, { sedes });
    expect(result.scope).toEqual({ kind: 'global' });
    expect(result.allowed).toEqual([]);
  });
});
