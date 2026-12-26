import { describe, expect, it, vi } from 'vitest';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import { makePost, makeRepository } from '../../__tests__/fixtures';
import { deletePost } from '../delete-post';

function deps(initial = [makePost({ coverKey: 'posts/cover.png', sedeId: 'sede-1' })]) {
  const { rows, repository } = makeRepository(initial);
  const storage = new FakeFileStorageRepository();
  return { rows, repository, storage };
}

describe('deletePost', () => {
  it('elimina primero el registro de BD y después la portada en storage', async () => {
    const { rows, repository, storage } = deps();
    await storage.put('posts/cover.png', new Uint8Array([1, 2, 3]), 'image/png');
    const calls: string[] = [];
    const originalDelete = repository.delete.bind(repository);
    const originalStorageDelete = storage.delete.bind(storage);
    vi.spyOn(repository, 'delete').mockImplementation(async (id, scope) => {
      calls.push('bd:delete');
      expect(storage.objects.has('posts/cover.png')).toBe(true);
      return originalDelete(id, scope);
    });
    vi.spyOn(storage, 'delete').mockImplementation(async (key) => {
      calls.push(`storage:${key}`);
      await originalStorageDelete(key);
    });

    const result = await deletePost(sedeAdmin, 'sede-1', 'post-1', { posts: repository, storage });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.post.id).toBe('post-1');
    expect(rows).toHaveLength(0);
    expect(storage.objects.has('posts/cover.png')).toBe(false);
    expect(calls).toEqual(['bd:delete', 'storage:posts/cover.png']);
  });

  it('permite al superadmin eliminar en cualquier ámbito, incluido Global', async () => {
    const global = deps([makePost({ id: 'post-global', sedeId: null, coverKey: null })]);
    await expect(
      deletePost(superadmin, null, 'post-global', {
        posts: global.repository,
        storage: global.storage,
      }),
    ).resolves.toMatchObject({ status: 'ok' });
    expect(global.rows).toHaveLength(0);

    const otherSede = deps([makePost({ id: 'post-ajeno', sedeId: 'sede-2', coverKey: null })]);
    await expect(
      deletePost(superadmin, 'sede-2', 'post-ajeno', {
        posts: otherSede.repository,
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
      await storage.put('posts/cover.png', new Uint8Array([1]), 'image/png');

      const result = await deletePost(user, scope, 'post-1', { posts: repository, storage });

      expect(result).toMatchObject({ status: 'forbidden' });
      expect(rows).toHaveLength(1);
      expect(storage.deletedKeys).toEqual([]);
      expect(storage.objects.has('posts/cover.png')).toBe(true);
    }
  });

  it('no borra un artículo de otra sede ni inexistente', async () => {
    const other = deps([makePost({ id: 'post-2', sedeId: 'sede-2', coverKey: 'posts/ajena.png' })]);
    await other.storage.put('posts/ajena.png', new Uint8Array([1]), 'image/png');

    await expect(
      deletePost(sedeAdmin, 'sede-1', 'post-2', {
        posts: other.repository,
        storage: other.storage,
      }),
    ).resolves.toMatchObject({ status: 'notfound' });
    expect(other.rows).toHaveLength(1);
    expect(other.storage.deletedKeys).toEqual([]);

    await expect(
      deletePost(sedeAdmin, 'sede-1', 'inexistente', {
        posts: other.repository,
        storage: other.storage,
      }),
    ).resolves.toMatchObject({ status: 'notfound' });
    expect(other.storage.deletedKeys).toEqual([]);
  });

  it('si falla la BD no toca la portada ni devuelve éxito', async () => {
    const { rows, repository, storage } = deps();
    await storage.put('posts/cover.png', new Uint8Array([1]), 'image/png');
    repository.delete = async () => {
      throw new Error('RUSTFS_SECRET_ACCESS_KEY=secreto');
    };

    const result = await deletePost(sedeAdmin, 'sede-1', 'post-1', { posts: repository, storage });

    expect(result).toMatchObject({
      status: 'invalid',
      error: 'No se pudo eliminar el artículo. Inténtalo de nuevo.',
    });
    expect(result.status === 'invalid' && result.error).not.toMatch(/RUSTFS|secreto/i);
    expect(rows).toHaveLength(1);
    expect(storage.deletedKeys).toEqual([]);
    expect(storage.objects.has('posts/cover.png')).toBe(true);
  });

  it('si la fila desaparece antes de borrar no elimina la portada', async () => {
    const { rows, repository, storage } = deps();
    await storage.put('posts/cover.png', new Uint8Array([1]), 'image/png');
    repository.delete = async () => null;

    const result = await deletePost(sedeAdmin, 'sede-1', 'post-1', { posts: repository, storage });

    expect(result).toMatchObject({ status: 'notfound' });
    expect(rows).toHaveLength(1);
    expect(storage.deletedKeys).toEqual([]);
  });

  it('informa un fallo de storage sin mostrar éxito', async () => {
    const { repository, storage } = deps();
    await storage.put('posts/cover.png', new Uint8Array([1]), 'image/png');
    vi.spyOn(storage, 'delete').mockRejectedValue(new Error('RustFS caído: endpoint interno'));

    const result = await deletePost(sedeAdmin, 'sede-1', 'post-1', { posts: repository, storage });

    expect(result).toMatchObject({
      status: 'invalid',
      error: 'No se pudo eliminar el artículo. Inténtalo de nuevo.',
    });
    expect(result.status === 'invalid' && result.error).not.toMatch(/RustFS|endpoint/i);
  });

  it('no llama a storage cuando el artículo no tiene portada', async () => {
    const { repository, storage } = deps([
      makePost({ id: 'post-sin-portada', sedeId: 'sede-1', coverKey: null }),
    ]);
    const deleteSpy = vi.spyOn(storage, 'delete');

    await expect(
      deletePost(sedeAdmin, 'sede-1', 'post-sin-portada', { posts: repository, storage }),
    ).resolves.toMatchObject({ status: 'ok' });
    expect(deleteSpy).not.toHaveBeenCalled();
  });
});
