import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSedeBySlug } from '@/features/setup/data/site-read-repository';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { superadmin } from '@/features/users/__tests__/fixtures';
import { makeSede } from '../../__tests__/fixtures';
import type { Sede } from '../../domain/sede';

type Row = Sede & { createdAt: Date };

const db = vi.hoisted(() => {
  const rows: Row[] = [];
  const zero = async () => 0;
  const client = {
    sede: {
      findUnique: async (args: {
        where: { id?: string; slug?: string };
        select?: Record<string, boolean>;
      }) => {
        const row =
          rows.find(
            (item) =>
              (args.where.id === undefined || item.id === args.where.id) &&
              (args.where.slug === undefined || item.slug === args.where.slug),
          ) ?? null;
        return row ? { ...row } : null;
      },
      findMany: async () => rows.map((row) => ({ ...row })),
      findFirst: async (args?: { where?: { id?: { not?: string } } }) => {
        const row = rows
          .filter((item) => args?.where?.id?.not === undefined || item.id !== args.where.id.not)
          .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())[0];
        return row ? { ...row } : null;
      },
      deleteMany: async (args: { where: { id: string } }) => {
        const index = rows.findIndex((row) => row.id === args.where.id);
        if (index < 0) return { count: 0 };
        rows.splice(index, 1);
        return { count: 1 };
      },
      update: async (args: { where: { id: string }; data: Partial<Sede> }) => {
        const row = rows.find((item) => item.id === args.where.id);
        if (!row) throw new Error('Sede no encontrada');
        Object.assign(row, args.data);
        return { ...row };
      },
    },
    user: { count: zero },
    invitation: { count: zero },
    post: { count: zero },
    sermon: { count: zero },
    event: { count: zero },
    project: { count: zero },
    bankAccount: { count: zero },
    donation: { count: zero },
    churchSettings: {
      findFirst: async () => ({
        name: 'Iglesia Gracia',
        contactEmail: 'hola@gracia.org',
        phone: '+57 300 123 4567',
        currency: 'USD',
        timezone: 'America/Bogota',
        logoKey: null,
      }),
    },
    siteImage: { findMany: async () => [], count: zero },
    $transaction: async <T,>(callback: (tx: unknown) => Promise<T>): Promise<T> =>
      callback(client),
  };
  return { rows, client };
});

vi.mock('@/lib/db/prisma-client', () => ({ prisma: db.client }));
vi.mock('next/navigation', () => ({
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
}));

import WebSedePage from '@/app/(public)/web/[sede]/page';
import { getPublicSite } from '@/features/site/application/get-public-site';
import { deleteSede } from '../delete-sede';
import { PrismaSedeRepository } from '../../data/sede-repository';

function seed(): Row[] {
  return [
    {
      ...makeSede({ id: 'sede-1', slug: 'templo-principal', name: 'Templo Principal', isMain: true }),
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    },
    {
      ...makeSede({
        id: 'sede-2',
        slug: 'capilla-norte',
        name: 'Capilla Norte',
        isMain: false,
      }),
      createdAt: new Date('2026-02-01T00:00:00.000Z'),
    },
  ];
}

describe('reflejo público al eliminar una sede vacía', () => {
  beforeEach(() => {
    db.rows.length = 0;
    db.rows.push(...seed());
  });

  it('retira la sede del repositorio, del sitio público y promueve la restante', async () => {
    const sedes = new PrismaSedeRepository();
    const storage = new FakeFileStorageRepository();

    const result = await deleteSede(superadmin, 'sede-1', { sedes, storage });
    expect(result.status).toBe('ok');

    await expect(sedes.findById('sede-1')).resolves.toBeNull();
    await expect(sedes.findBySlug('templo-principal')).resolves.toBeNull();
    await expect(sedes.list()).resolves.toMatchObject([
      { id: 'sede-2', slug: 'capilla-norte', isMain: true },
    ]);
    await expect(getSedeBySlug('templo-principal')).resolves.toBeNull();

    const site = await getPublicSite();
    expect(site?.sedes.map((sede) => sede.slug)).toEqual(['capilla-norte']);

    await expect(
      WebSedePage({ params: Promise.resolve({ sede: 'templo-principal' }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });
});
