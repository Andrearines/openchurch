import { describe, expect, it, vi } from 'vitest';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';
import { audioRef, makeRepository, makeSermon, NOW, sermonInput } from '../../__tests__/fixtures';
import { createSermon } from '../create-sermon';
import { publishSermon } from '../publish-sermon';
import { updateSermon } from '../update-sermon';

function deps(initial: ReturnType<typeof makeSermon>[] = []) {
  const { rows, repository } = makeRepository(initial);
  return { rows, repository, storage: new FakeFileStorageRepository() };
}

function cover(mime = 'image/png', size = 1024) {
  return { fileName: 'cover.png', mime, size, bytes: new Uint8Array(size) };
}

describe('createSermon', () => {
  it('crea un borrador con el audio ya subido y autoría del usuario', async () => {
    const { rows, repository, storage } = deps();
    await storage.put(audioRef.key, new Uint8Array(4), audioRef.mime);

    const result = await createSermon(sedeAdmin, 'sede-1', sermonInput, audioRef, null, {
      sermons: repository,
      storage,
    });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.sermon).toMatchObject({
      sedeId: 'sede-1',
      status: 'draft',
      authorId: sedeAdmin.id,
      audioKey: audioRef.key,
    });
    expect(rows).toHaveLength(1);
  });

  it('el superadmin crea global con sedeId null', async () => {
    const { repository, storage } = deps();
    const result = await createSermon(superadmin, null, sermonInput, audioRef, null, {
      sermons: repository,
      storage,
    });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.sermon.sedeId).toBeNull();
  });

  it('rechaza otro ámbito sin escribir y compensa el audio si falla la BD', async () => {
    const denied = deps();
    const forbidden = await createSermon(sedeAdmin, 'sede-2', sermonInput, audioRef, null, {
      sermons: denied.repository,
      storage: denied.storage,
    });
    expect(forbidden.status).toBe('forbidden');
    expect(denied.rows).toHaveLength(0);

    const failing = deps();
    failing.repository.create = async () => {
      throw new Error('BD caída');
    };
    await failing.storage.put(audioRef.key, new Uint8Array(4), audioRef.mime);
    const failed = await createSermon(sedeAdmin, 'sede-1', sermonInput, audioRef, cover(), {
      sermons: failing.repository,
      storage: failing.storage,
    });
    expect(failed.status).toBe('invalid');
    expect(failing.storage.objects.size).toBe(0);
  });

  it('rechaza clave de audio manipulada y slug duplicado', async () => {
    const scenario = deps([makeSermon({ slug: 'nueva-predica' })]);
    const badKey = await createSermon(
      sedeAdmin,
      'sede-1',
      sermonInput,
      { ...audioRef, key: '../../secreto.mp3' },
      null,
      { sermons: scenario.repository, storage: scenario.storage },
    );
    expect(badKey.status).toBe('invalid');

    const duplicate = await createSermon(sedeAdmin, 'sede-1', sermonInput, audioRef, null, {
      sermons: scenario.repository,
      storage: scenario.storage,
    });
    expect(duplicate).toMatchObject({ status: 'invalid', error: /Ya existe una prédica/ });
  });
});

describe('updateSermon y publishSermon', () => {
  it('no permite editar una prédica de otra sede', async () => {
    const { repository, storage } = deps([makeSermon({ sedeId: 'sede-1' })]);
    await expect(
      updateSermon(sedeAdmin, 'sede-2', 'sermon-1', sermonInput, audioRef, null, {
        sermons: repository,
        storage,
      }),
    ).resolves.toMatchObject({ status: 'forbidden' });
  });

  it('publica fijando publishedAt y rechaza el doble envío', async () => {
    const { rows, repository } = deps([makeSermon()]);
    const first = await publishSermon(sedeAdmin, 'sede-1', 'sermon-1', repository, NOW);
    expect(first.status).toBe('ok');
    if (first.status === 'ok') expect(first.sermon.publishedAt).toEqual(NOW);

    await expect(
      publishSermon(sedeAdmin, 'sede-1', 'sermon-1', repository, NOW),
    ).resolves.toMatchObject({ status: 'notfound' });
    expect(rows[0].status).toBe('published');
  });
});
