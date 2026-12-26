import { describe, expect, it } from 'vitest';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import type { FileStorageRepository } from '@/features/storage/domain/file-storage-repository';
import { pastor, sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import { makeRepository, makeSede } from '../../__tests__/fixtures';
import {
  DELETE_SEDE_ERROR,
  deleteSede,
  SEDE_HAS_DEPENDENCIES_ERROR,
} from '../delete-sede';

describe('deleteSede', () => {
  it.each([
    ['sin sesión', null],
    ['admin de sede', sedeAdmin],
    ['pastor', pastor],
    ['observador', viewer],
  ])('rechaza a %s antes de leer o borrar', async (_name, user) => {
    const { rows, repo } = makeRepository([makeSede()]);
    let reads = 0;
    const originalFind = repo.findById;
    repo.findById = async (id) => {
      reads += 1;
      return originalFind(id);
    };
    const storage = new FakeFileStorageRepository();

    const result = await deleteSede(user, 'sede-1', { sedes: repo, storage });

    expect(result).toEqual({
      status: 'forbidden',
      error: 'No tienes permiso para gestionar sedes.',
    });
    expect(reads).toBe(0);
    expect(rows).toHaveLength(1);
    expect(storage.deletedKeys).toEqual([]);
  });

  it('exige un identificador de sede', async () => {
    const { repo } = makeRepository([makeSede()]);
    const storage = new FakeFileStorageRepository();

    await expect(deleteSede(superadmin, '   ', { sedes: repo, storage })).resolves.toEqual({
      status: 'invalid',
      error: 'Selecciona una sede.',
    });
  });

  it('devuelve notfound sin tocar storage cuando la sede no existe', async () => {
    const { repo } = makeRepository([makeSede()]);
    const storage = new FakeFileStorageRepository();

    await expect(
      deleteSede(superadmin, 'inexistente', { sedes: repo, storage }),
    ).resolves.toEqual({ status: 'notfound', error: 'No se encontró la sede.' });
    expect(storage.deletedKeys).toEqual([]);
  });

  it('devuelve conflicto explicable sin borrar ni tocar storage cuando hay dependencias', async () => {
    const { rows, repo } = makeRepository([
      makeSede({ logoKey: 'sedes/templo/logo.png' }),
    ], { blocked: ['sede-1'] });
    const storage = new FakeFileStorageRepository();
    await storage.put('sedes/templo/logo.png', new Uint8Array([1]), 'image/png');

    const result = await deleteSede(superadmin, 'sede-1', { sedes: repo, storage });

    expect(result).toEqual({ status: 'conflict', error: SEDE_HAS_DEPENDENCIES_ERROR });
    expect(result.status === 'conflict' && result.error).toMatch(
      /usuarios.*contenido.*cuentas.*donaciones/,
    );
    expect(rows).toHaveLength(1);
    expect(storage.deletedKeys).toEqual([]);
  });

  it('devuelve notfound si la sede desaparece entre la lectura y el borrado', async () => {
    const { rows, repo } = makeRepository([makeSede()]);
    repo.deleteEligible = async () => 'notfound';
    const storage = new FakeFileStorageRepository();

    await expect(
      deleteSede(superadmin, 'sede-1', { sedes: repo, storage }),
    ).resolves.toEqual({ status: 'notfound', error: 'No se encontró la sede.' });
    expect(rows).toHaveLength(1);
    expect(storage.deletedKeys).toEqual([]);
  });

  it('borra en BD y después elimina el logo en storage', async () => {
    const calls: string[] = [];
    const { rows, repo } = makeRepository([
      makeSede({ logoKey: 'sedes/templo/logo.png', logoMime: 'image/png', logoSize: 10 }),
      makeSede({ id: 'sede-2', slug: 'otra', name: 'Otra', isMain: false }),
    ]);
    const originalDelete = repo.deleteEligible;
    repo.deleteEligible = async (id) => {
      const outcome = await originalDelete(id);
      calls.push(`db:${outcome}`);
      return outcome;
    };
    const storage: FileStorageRepository = {
      put: async () => undefined,
      get: async () => {
        throw new Error('No usado');
      },
      delete: async (key) => {
        calls.push(`storage:${key}`);
      },
    };

    const result = await deleteSede(superadmin, 'sede-1', { sedes: repo, storage });

    expect(result).toEqual({ status: 'ok', sede: makeSede({ logoKey: 'sedes/templo/logo.png', logoMime: 'image/png', logoSize: 10 }) });
    expect(calls).toEqual(['db:deleted', 'storage:sedes/templo/logo.png']);
    expect(rows.map((row) => [row.id, row.isMain])).toEqual([['sede-2', true]]);
  });

  it('no toca storage cuando la sede no tiene logo', async () => {
    const { repo } = makeRepository([makeSede({ logoKey: null })]);
    const storage = new FakeFileStorageRepository();

    const result = await deleteSede(superadmin, 'sede-1', { sedes: repo, storage });

    expect(result.status).toBe('ok');
    expect(storage.deletedKeys).toEqual([]);
  });

  it('devuelve error genérico sin secretos si falla la BD o el storage', async () => {
    const findFails = makeRepository([makeSede()]);
    findFails.repo.findById = async () => {
      throw new Error('DATABASE_URL=postgres://usuario:clave@host/db');
    };
    const storage = new FakeFileStorageRepository();

    const readFailure = await deleteSede(superadmin, 'sede-1', {
      sedes: findFails.repo,
      storage,
    });
    expect(readFailure).toEqual({ status: 'invalid', error: DELETE_SEDE_ERROR });
    if (readFailure.status !== 'invalid') throw new Error('Se esperaba un error de lectura');
    expect(readFailure.error).not.toMatch(/DATABASE_URL|clave/);
    expect(storage.deletedKeys).toEqual([]);

    const deleteFails = makeRepository([makeSede({ logoKey: 'sedes/templo/logo.png' })]);
    deleteFails.repo.deleteEligible = async () => {
      throw new Error('RUSTFS_SECRET_ACCESS_KEY=secreto');
    };
    const dbFailure = await deleteSede(superadmin, 'sede-1', {
      sedes: deleteFails.repo,
      storage,
    });
    expect(dbFailure).toEqual({ status: 'invalid', error: DELETE_SEDE_ERROR });
    if (dbFailure.status !== 'invalid') throw new Error('Se esperaba un error de borrado');
    expect(dbFailure.error).not.toMatch(/RUSTFS|secreto/);
    expect(deleteFails.rows).toHaveLength(1);
    expect(storage.deletedKeys).toEqual([]);

    const storageFails = makeRepository([makeSede({ logoKey: 'sedes/templo/logo.png' })]);
    const failingStorage: FileStorageRepository = {
      put: async () => undefined,
      get: async () => {
        throw new Error('No usado');
      },
      delete: async () => {
        throw new Error('RUSTFS_SECRET_ACCESS_KEY=secreto');
      },
    };
    const storageFailure = await deleteSede(superadmin, 'sede-1', {
      sedes: storageFails.repo,
      storage: failingStorage,
    });
    expect(storageFailure).toEqual({ status: 'invalid', error: DELETE_SEDE_ERROR });
    if (storageFailure.status !== 'invalid') throw new Error('Se esperaba un error de storage');
    expect(storageFailure.error).not.toMatch(/RUSTFS|secreto/);
  });
});
