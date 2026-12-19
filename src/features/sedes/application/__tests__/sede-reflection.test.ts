import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSedeBySlug } from '@/features/setup/data/site-read-repository';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { sedeInput } from '../../__tests__/fixtures';
import { PrismaSedeRepository } from '../../data/sede-repository';
import { createSede } from '../create-sede';
import { updateSede } from '../update-sede';

const db = vi.hoisted(() => {
  const rows: Record<string, unknown>[] = [];
  const sede = {
    create: async ({ data }: { data: Record<string, unknown> }) => {
      const row = { id: `sede-${rows.length + 1}`, createdAt: new Date(), ...data };
      rows.push(row);
      return row;
    },
    findUnique: async ({ where }: { where: { slug?: string; id?: string } }) =>
      rows.find(
        (row) =>
          (where.slug === undefined || row.slug === where.slug) &&
          (where.id === undefined || row.id === where.id),
      ) ?? null,
    findMany: async () => rows,
    update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
      const row = rows.find((item) => item.id === where.id);
      if (!row) throw new Error('Sede no encontrada');
      Object.assign(row, data);
      return row;
    },
    updateMany: async ({ data }: { data: Record<string, unknown> }) => {
      rows.forEach((row) => Object.assign(row, data));
      return { count: rows.length };
    },
  };
  return { rows, sede };
});

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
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
    sede: db.sede,
    siteImage: { findMany: async () => [] },
    $transaction: async (callback: (tx: unknown) => Promise<unknown>) =>
      callback({ sede: db.sede }),
  },
}));

import WebSedePage from '@/app/(public)/web/[sede]/page';

describe('reflejo de una sede editada', () => {
  beforeEach(() => {
    db.rows.length = 0;
  });

  it('aparece con el nuevo nombre y pastor en /web/[sede] y en el repositorio del panel', async () => {
    const storage = new FakeFileStorageRepository();
    const sedes = new PrismaSedeRepository();
    const user = {
      id: 'admin-1',
      name: 'Luis',
      email: 'admin@gracia.org',
      role: 'SUPERADMIN' as const,
      isSuperadmin: true,
      sedeId: null,
    };

    const created = await createSede(user, sedeInput({ slug: 'sede-norte' }), null, {
      sedes,
      storage,
    });
    if (created.status !== 'ok') throw new Error('La creación debía funcionar');

    const updated = await updateSede(
      user,
      {
        ...sedeInput({ slug: 'sede-norte' }),
        sedeId: created.sede.id,
        name: 'Sede Norte Renovada',
        pastorName: 'Pastor Nuevo',
        removeLogo: false,
      },
      null,
      { sedes, storage },
    );
    expect(updated.status).toBe('ok');

    const forPanel = await sedes.findBySlug('sede-norte');
    expect(forPanel).toMatchObject({
      name: 'Sede Norte Renovada',
      pastorName: 'Pastor Nuevo',
      slug: 'sede-norte',
    });
    await expect(getSedeBySlug('sede-norte')).resolves.toMatchObject({
      name: 'Sede Norte Renovada',
      pastorName: 'Pastor Nuevo',
    });

    render(await WebSedePage({ params: Promise.resolve({ sede: 'sede-norte' }) }));
    expect(screen.getByRole('heading', { level: 1, name: /Sede Norte Renovada/ })).toBeVisible();
    expect(screen.getByText('Pastor Nuevo')).toBeVisible();
  });
});
