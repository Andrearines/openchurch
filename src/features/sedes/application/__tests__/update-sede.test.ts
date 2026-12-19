import { describe, expect, it } from 'vitest';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';
import { makeLogo, makeRepository, makeSede, sedeInput } from '../../__tests__/fixtures';
import { updateSede } from '../update-sede';

const updateInput = (overrides: Record<string, unknown> = {}) => ({
  ...sedeInput({ name: 'Templo Renovado', slug: 'templo-renovado', pastorName: 'Nuevo Pastor' }),
  sedeId: 'sede-1',
  removeLogo: false,
  ...overrides,
});

describe('updateSede', () => {
  it('actualiza nombre y pastor del texto y mantiene el logo si no se envía uno', async () => {
    const { rows, repo } = makeRepository([
      makeSede({ logoKey: 'sedes/antiguo/logo.png', logoMime: 'image/png', logoSize: 10 }),
    ]);
    const storage = new FakeFileStorageRepository();
    await storage.put('sedes/antiguo/logo.png', new Uint8Array(10), 'image/png');

    const result = await updateSede(superadmin, updateInput(), null, { sedes: repo, storage });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.sede.name).toBe('Templo Renovado');
    expect(result.sede.pastorName).toBe('Nuevo Pastor');
    expect(result.sede.logoKey).toBe('sedes/antiguo/logo.png');
    expect(rows[0].slug).toBe('templo-renovado');
    expect(storage.objects.has('sedes/antiguo/logo.png')).toBe(true);
  });

  it('reemplaza el logo y borra el objeto anterior', async () => {
    const { repo } = makeRepository([
      makeSede({ logoKey: 'sedes/antiguo/logo.png', logoMime: 'image/png', logoSize: 10 }),
    ]);
    const storage = new FakeFileStorageRepository();
    await storage.put('sedes/antiguo/logo.png', new Uint8Array(10), 'image/png');

    const result = await updateSede(superadmin, updateInput(), makeLogo(), { sedes: repo, storage });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.sede.logoKey).toBe('sedes/templo-renovado/logo.png');
    expect(storage.objects.has('sedes/templo-renovado/logo.png')).toBe(true);
    expect(storage.objects.has('sedes/antiguo/logo.png')).toBe(false);
  });

  it('quita el logo cuando se pide', async () => {
    const { repo } = makeRepository([
      makeSede({ logoKey: 'sedes/antiguo/logo.png', logoMime: 'image/png', logoSize: 10 }),
    ]);
    const storage = new FakeFileStorageRepository();
    await storage.put('sedes/antiguo/logo.png', new Uint8Array(10), 'image/png');

    const result = await updateSede(
      superadmin,
      updateInput({ removeLogo: true }),
      null,
      { sedes: repo, storage },
    );

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.sede.logoKey).toBeNull();
    expect(storage.objects.size).toBe(0);
  });

  it('rechaza colisionar con el slug de otra sede', async () => {
    const { rows, repo } = makeRepository([
      makeSede({ id: 'sede-1' }),
      makeSede({ id: 'sede-2', slug: 'ocupado' }),
    ]);
    const storage = new FakeFileStorageRepository();

    const result = await updateSede(
      superadmin,
      updateInput({ slug: 'ocupado' }),
      null,
      { sedes: repo, storage },
    );

    expect(result).toMatchObject({ status: 'duplicate' });
    expect(rows[0].slug).toBe('templo-principal');
    expect(storage.objects.size).toBe(0);
  });

  it('al marcar como principal desmarca a las demás sedes', async () => {
    const { rows, repo } = makeRepository([
      makeSede({ id: 'sede-1' }),
      makeSede({ id: 'sede-2', slug: 'otra-sede', isMain: true }),
    ]);

    const result = await updateSede(
      superadmin,
      updateInput({ isMain: true }),
      null,
      { sedes: repo, storage: new FakeFileStorageRepository() },
    );

    expect(result.status).toBe('ok');
    expect(rows.filter((row) => row.isMain).map((row) => row.id)).toEqual(['sede-1']);
  });

  it('compensa el logo si falla la BD al marcar como principal', async () => {
    const { rows, repo } = makeRepository([makeSede({ isMain: true })]);
    repo.update = async () => {
      throw new Error('BD caída');
    };
    const storage = new FakeFileStorageRepository();

    const failed = await updateSede(
      superadmin,
      updateInput({ isMain: true }),
      makeLogo(),
      { sedes: repo, storage },
    );
    expect(failed.status).toBe('invalid');
    expect(storage.objects.size).toBe(0);
    expect(rows.every((row) => row.isMain)).toBe(true);
  });

  it('rechaza a un rol de sede', async () => {
    const { rows, repo } = makeRepository([makeSede()]);
    const storage = new FakeFileStorageRepository();

    await expect(
      updateSede(sedeAdmin, updateInput(), null, { sedes: repo, storage }),
    ).resolves.toMatchObject({ status: 'forbidden' });
    expect(rows[0].name).toBe('Templo Principal');
  });
});
