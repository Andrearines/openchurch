import { describe, expect, it, vi } from 'vitest';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';
import { makePost, makeRepository, NOW, postInput } from '../../__tests__/fixtures';
import type { Post } from '../../domain/post';
import { createPost } from '../create-post';
import { publishPost } from '../publish-post';
import { updatePost } from '../update-post';

function deps(initial: Post[] = []) {
  const { rows, repository } = makeRepository(initial);
  return { rows, repository, storage: new FakeFileStorageRepository() };
}

function cover(mime = 'image/png', size = 1024) {
  return { fileName: 'cover.png', mime, size, bytes: new Uint8Array(size) };
}

describe('createPost', () => {
  it('un editor de sede crea un borrador acotado a su sede', async () => {
    const { rows, repository, storage } = deps();

    const result = await createPost(sedeAdmin, 'sede-1', postInput, null, {
      posts: repository,
      storage,
    });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.post).toMatchObject({ sedeId: 'sede-1', status: 'draft', authorId: sedeAdmin.id });
    expect(rows).toHaveLength(1);
    expect(storage.objects.size).toBe(0);
  });

  it('el superadmin crea global con sedeId null', async () => {
    const { repository, storage } = deps();

    const result = await createPost(superadmin, null, postInput, null, { posts: repository, storage });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.post.sedeId).toBeNull();
  });

  it('rechaza ámbito ajeno y global a un usuario de sede sin escribir', async () => {
    for (const scope of ['sede-2', null]) {
      const { rows, repository, storage } = deps();
      const result = await createPost(sedeAdmin, scope, postInput, cover(), {
        posts: repository,
        storage,
      });

      expect(result.status).toBe('forbidden');
      expect(rows).toHaveLength(0);
      expect(storage.objects.size).toBe(0);
    }
  });

  it('rechaza slug duplicado en el mismo ámbito pero lo permite en otro', async () => {
    const occupied = deps([makePost({ slug: 'nuevo-articulo', sedeId: 'sede-1' })]);
    const duplicate = await createPost(sedeAdmin, 'sede-1', postInput, null, {
      posts: occupied.repository,
      storage: occupied.storage,
    });
    expect(duplicate).toMatchObject({ status: 'invalid', error: /Ya existe un artículo/ });

    const otherSede = deps([makePost({ slug: 'nuevo-articulo', sedeId: 'sede-2' })]);
    const allowed = await createPost(sedeAdmin, 'sede-1', postInput, null, {
      posts: otherSede.repository,
      storage: otherSede.storage,
    });
    expect(allowed.status).toBe('ok');
  });

  it('valida la portada y compensa si falla la base de datos', async () => {
    const invalid = deps();
    const svg = await createPost(sedeAdmin, 'sede-1', postInput, cover('image/svg+xml'), {
      posts: invalid.repository,
      storage: invalid.storage,
    });
    expect(svg.status).toBe('invalid');
    expect(invalid.storage.objects.size).toBe(0);

    const failing = deps();
    failing.repository.create = async () => {
      throw new Error('BD caída');
    };
    const failed = await createPost(sedeAdmin, 'sede-1', postInput, cover(), {
      posts: failing.repository,
      storage: failing.storage,
    });
    expect(failed.status).toBe('invalid');
    expect(failing.storage.objects.size).toBe(0);
  });
});

describe('updatePost y publishPost', () => {
  it('no permite editar un artículo de otra sede', async () => {
    const { repository, storage } = deps([makePost({ id: 'post-a', sedeId: 'sede-1' })]);

    await expect(
      updatePost(sedeAdmin, 'sede-2', 'post-a', postInput, null, { posts: repository, storage }),
    ).resolves.toMatchObject({ status: 'forbidden' });
  });

  it('publica un borrador y fija publishedAt; el doble envío se rechaza', async () => {
    const { rows, repository } = deps([makePost({ id: 'post-a', sedeId: 'sede-1' })]);

    const first = await publishPost(sedeAdmin, 'sede-1', 'post-a', repository, NOW);
    expect(first.status).toBe('ok');
    if (first.status !== 'ok') return;
    expect(first.post.status).toBe('published');
    expect(first.post.publishedAt).toEqual(NOW);

    const second = await publishPost(sedeAdmin, 'sede-1', 'post-a', repository, NOW);
    expect(second.status).toBe('notfound');
    expect(rows[0].status).toBe('published');
  });

  it('un usuario ajeno no puede publicar', async () => {
    const { repository } = deps([makePost({ sedeId: 'sede-1' })]);
    await expect(
      publishPost(sedeAdmin, null, 'post-1', repository, NOW),
    ).resolves.toMatchObject({ status: 'forbidden' });
  });
});
