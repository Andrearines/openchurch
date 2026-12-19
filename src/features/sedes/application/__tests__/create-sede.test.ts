import { describe, expect, it } from 'vitest';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { makeLogo, makeRepository, makeSede, sedeInput } from '../../__tests__/fixtures';
import { createSede } from '../create-sede';

describe('createSede', () => {
  it('normaliza el slug, sube el logo a RustFS y guarda la sede', async () => {
    const { rows, repo } = makeRepository();
    const storage = new FakeFileStorageRepository();

    const result = await createSede(superadmin, sedeInput(), makeLogo(), { sedes: repo, storage });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.sede.slug).toBe('sede-norte');
    expect(result.sede.logoKey).toBe('sedes/sede-norte/logo.png');
    expect(result.sede.logoMime).toBe('image/png');
    expect(result.sede.logoSize).toBe(1024);
    expect(storage.objects.has('sedes/sede-norte/logo.png')).toBe(true);
    expect(rows).toHaveLength(1);
  });

  it('deja exactamente una sede principal dentro de la transacción', async () => {
    const { rows, repo } = makeRepository([makeSede({ id: 'vieja', isMain: true })]);

    const result = await createSede(
      superadmin,
      sedeInput({ name: 'Nueva principal', slug: 'nueva-principal', isMain: true }),
      null,
      { sedes: repo, storage: new FakeFileStorageRepository() },
    );

    expect(result.status).toBe('ok');
    expect(rows.filter((row) => row.isMain).map((row) => row.slug)).toEqual(['nueva-principal']);
  });

  it('rechaza slug duplicado sin subir nada', async () => {
    const { repo } = makeRepository([makeSede({ slug: 'sede-norte' })]);
    const storage = new FakeFileStorageRepository();

    const result = await createSede(superadmin, sedeInput(), makeLogo(), { sedes: repo, storage });

    expect(result).toMatchObject({ status: 'duplicate', error: /Ya existe una sede/ });
    expect(storage.objects.size).toBe(0);
  });

  it('rechaza SVG y logo mayor a 2 MB antes de subir', async () => {
    const { repo } = makeRepository();
    const storage = new FakeFileStorageRepository();

    const svg = await createSede(superadmin, sedeInput(), makeLogo('image/svg+xml'), {
      sedes: repo,
      storage,
    });
    const big = await createSede(superadmin, sedeInput(), makeLogo('image/png', 2 * 1024 * 1024 + 1), {
      sedes: repo,
      storage,
    });

    expect(svg.status).toBe('invalid');
    expect(big.status).toBe('invalid');
    expect(storage.objects.size).toBe(0);
  });

  it('compensa borrando el objeto si falla la base de datos', async () => {
    const { repo } = makeRepository();
    repo.create = async () => {
      throw new Error('BD no disponible');
    };
    const storage = new FakeFileStorageRepository();

    const result = await createSede(superadmin, sedeInput(), makeLogo(), { sedes: repo, storage });

    expect(result.status).toBe('invalid');
    expect(storage.objects.size).toBe(0);
  });

  it('rechaza a un rol de sede sin escribir ni subir', async () => {
    const { rows, repo } = makeRepository();
    const storage = new FakeFileStorageRepository();

    const result = await createSede(sedeAdmin, sedeInput(), makeLogo(), { sedes: repo, storage });

    expect(result).toMatchObject({ status: 'forbidden' });
    expect(rows).toHaveLength(0);
    expect(storage.objects.size).toBe(0);
  });
});
