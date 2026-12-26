import { describe, expect, it, vi } from 'vitest';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import { makeRepository, makeSermon } from '../../__tests__/fixtures';
import { deleteSermon } from '../delete-sermon';

function deps(
  initial = [
    makeSermon({
      audioKey: 'sermons/audio.mp3',
      coverKey: 'logos/cover.png',
      sedeId: 'sede-1',
    }),
  ],
) {
  const { rows, repository } = makeRepository(initial);
  const storage = new FakeFileStorageRepository();
  return { rows, repository, storage };
}

describe('deleteSermon', () => {
  it('elimina primero el registro y luego portada y audio en storage', async () => {
    const { rows, repository, storage } = deps();
    await storage.put('logos/cover.png', new Uint8Array([1]), 'image/png');
    await storage.put('sermons/audio.mp3', new Uint8Array([2]), 'audio/mpeg');
    const calls: string[] = [];
    const originalDelete = repository.delete.bind(repository);
    const originalStorageDelete = storage.delete.bind(storage);
    vi.spyOn(repository, 'delete').mockImplementation(async (id, scope) => {
      calls.push('bd:delete');
      expect(storage.objects.has('logos/cover.png')).toBe(true);
      expect(storage.objects.has('sermons/audio.mp3')).toBe(true);
      return originalDelete(id, scope);
    });
    vi.spyOn(storage, 'delete').mockImplementation(async (key) => {
      calls.push(`storage:${key}`);
      await originalStorageDelete(key);
    });

    const result = await deleteSermon(sedeAdmin, 'sede-1', 'sermon-1', {
      sermons: repository,
      storage,
    });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.sermon.id).toBe('sermon-1');
    expect(rows).toHaveLength(0);
    expect(storage.objects.has('logos/cover.png')).toBe(false);
    expect(storage.objects.has('sermons/audio.mp3')).toBe(false);
    expect(calls).toEqual([
      'bd:delete',
      'storage:logos/cover.png',
      'storage:sermons/audio.mp3',
    ]);
  });

  it('permite al superadmin eliminar en Global y en cualquier sede', async () => {
    const global = deps([
      makeSermon({ id: 'sermon-global', sedeId: null, coverKey: null }),
    ]);
    await expect(
      deleteSermon(superadmin, null, 'sermon-global', {
        sermons: global.repository,
        storage: global.storage,
      }),
    ).resolves.toMatchObject({ status: 'ok' });
    expect(global.rows).toHaveLength(0);

    const otherSede = deps([
      makeSermon({ id: 'sermon-ajeno', sedeId: 'sede-2', coverKey: null }),
    ]);
    await expect(
      deleteSermon(superadmin, 'sede-2', 'sermon-ajeno', {
        sermons: otherSede.repository,
        storage: otherSede.storage,
      }),
    ).resolves.toMatchObject({ status: 'ok' });
    expect(otherSede.rows).toHaveLength(0);
  });

  it('rechaza sin permiso a viewers, sin sesión y a un editor en ámbito global o ajeno', async () => {
    for (const [user, scope] of [
      [viewer, 'sede-1'],
      [null, 'sede-1'],
      [sedeAdmin, null],
      [sedeAdmin, 'sede-2'],
    ] as const) {
      const { rows, repository, storage } = deps();
      await storage.put('logos/cover.png', new Uint8Array([1]), 'image/png');
      await storage.put('sermons/audio.mp3', new Uint8Array([2]), 'audio/mpeg');

      const result = await deleteSermon(user, scope, 'sermon-1', {
        sermons: repository,
        storage,
      });

      expect(result).toMatchObject({ status: 'forbidden' });
      expect(rows).toHaveLength(1);
      expect(storage.deletedKeys).toEqual([]);
    }
  });

  it('no borra una prédica de otra sede ni inexistente', async () => {
    const other = deps([
      makeSermon({
        id: 'sermon-2',
        sedeId: 'sede-2',
        audioKey: 'sermons/ajena.mp3',
      }),
    ]);
    await other.storage.put('sermons/ajena.mp3', new Uint8Array([1]), 'audio/mpeg');

    await expect(
      deleteSermon(sedeAdmin, 'sede-1', 'sermon-2', {
        sermons: other.repository,
        storage: other.storage,
      }),
    ).resolves.toMatchObject({ status: 'notfound' });
    expect(other.rows).toHaveLength(1);
    expect(other.storage.deletedKeys).toEqual([]);

    await expect(
      deleteSermon(sedeAdmin, 'sede-1', 'inexistente', {
        sermons: other.repository,
        storage: other.storage,
      }),
    ).resolves.toMatchObject({ status: 'notfound' });
    expect(other.storage.deletedKeys).toEqual([]);
  });

  it('si falla la BD no borra audio ni portada y no devuelve éxito', async () => {
    const { rows, repository, storage } = deps();
    await storage.put('logos/cover.png', new Uint8Array([1]), 'image/png');
    await storage.put('sermons/audio.mp3', new Uint8Array([2]), 'audio/mpeg');
    repository.delete = async () => {
      throw new Error('RUSTFS_SECRET_ACCESS_KEY=secreto');
    };

    const result = await deleteSermon(sedeAdmin, 'sede-1', 'sermon-1', {
      sermons: repository,
      storage,
    });

    expect(result).toMatchObject({
      status: 'invalid',
      error: 'No se pudo eliminar la prédica. Inténtalo de nuevo.',
    });
    expect(result.status === 'invalid' && result.error).not.toMatch(/RUSTFS|secreto/i);
    expect(rows).toHaveLength(1);
    expect(storage.deletedKeys).toEqual([]);
    expect(storage.objects.has('logos/cover.png')).toBe(true);
    expect(storage.objects.has('sermons/audio.mp3')).toBe(true);
  });

  it('si la fila desaparece antes de borrar no elimina binarios', async () => {
    const { rows, repository, storage } = deps();
    await storage.put('logos/cover.png', new Uint8Array([1]), 'image/png');
    await storage.put('sermons/audio.mp3', new Uint8Array([2]), 'audio/mpeg');
    repository.delete = async () => null;

    const result = await deleteSermon(sedeAdmin, 'sede-1', 'sermon-1', {
      sermons: repository,
      storage,
    });

    expect(result).toMatchObject({ status: 'notfound' });
    expect(rows).toHaveLength(1);
    expect(storage.deletedKeys).toEqual([]);
  });

  it('informa un fallo de storage sin mostrar éxito ni filtrar causas', async () => {
    const { repository, storage } = deps();
    await storage.put('logos/cover.png', new Uint8Array([1]), 'image/png');
    await storage.put('sermons/audio.mp3', new Uint8Array([2]), 'audio/mpeg');
    vi.spyOn(storage, 'delete').mockRejectedValue(new Error('RustFS caído: endpoint interno'));

    const result = await deleteSermon(sedeAdmin, 'sede-1', 'sermon-1', {
      sermons: repository,
      storage,
    });

    expect(result).toMatchObject({
      status: 'invalid',
      error: 'No se pudo eliminar la prédica. Inténtalo de nuevo.',
    });
    expect(result.status === 'invalid' && result.error).not.toMatch(/RustFS|endpoint/i);
  });

  it('no llama a storage para la portada cuando la prédica no tiene', async () => {
    const { repository, storage } = deps([
      makeSermon({
        id: 'sermon-sin-portada',
        sedeId: 'sede-1',
        audioKey: 'sermons/audio.mp3',
        coverKey: null,
      }),
    ]);
    await storage.put('sermons/audio.mp3', new Uint8Array([2]), 'audio/mpeg');

    await expect(
      deleteSermon(sedeAdmin, 'sede-1', 'sermon-sin-portada', {
        sermons: repository,
        storage,
      }),
    ).resolves.toMatchObject({ status: 'ok' });
    expect(storage.deletedKeys).toEqual(['sermons/audio.mp3']);
  });
});
