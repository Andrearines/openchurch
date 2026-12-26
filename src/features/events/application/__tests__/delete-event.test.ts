import { describe, expect, it, vi } from 'vitest';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import { makeEvent, makeRepository } from '../../__tests__/fixtures';
import { deleteEvent } from '../delete-event';

function deps(initial = [makeEvent({ sedeIds: ['sede-1'], coverKey: 'events/cover.png' })]) {
  const { rows, repository } = makeRepository(initial);
  const storage = new FakeFileStorageRepository();
  return { rows, repository, storage };
}

describe('deleteEvent', () => {
  it('elimina primero la BD y después la portada en storage', async () => {
    const { rows, repository, storage } = deps();
    await storage.put('events/cover.png', new Uint8Array([1, 2, 3]), 'image/png');
    const calls: string[] = [];
    const originalDelete = repository.delete.bind(repository);
    const originalStorageDelete = storage.delete.bind(storage);
    vi.spyOn(repository, 'delete').mockImplementation(async (id) => {
      calls.push('bd:delete');
      expect(storage.objects.has('events/cover.png')).toBe(true);
      return originalDelete(id);
    });
    vi.spyOn(storage, 'delete').mockImplementation(async (key) => {
      calls.push(`storage:${key}`);
      await originalStorageDelete(key);
    });

    const result = await deleteEvent(sedeAdmin, 'event-1', { events: repository, storage });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.event.id).toBe('event-1');
    expect(rows).toHaveLength(0);
    expect(storage.objects.has('events/cover.png')).toBe(false);
    expect(calls).toEqual(['bd:delete', 'storage:events/cover.png']);
  });

  it('un evento compartido en A+B solo se borra si hay permiso en ambas sedes', async () => {
    const shared = deps([
      makeEvent({ id: 'event-shared', sedeIds: ['sede-1', 'sede-2'], coverKey: 'events/shared.png' }),
    ]);
    await shared.storage.put('events/shared.png', new Uint8Array([1]), 'image/png');

    const forbidden = await deleteEvent(sedeAdmin, 'event-shared', {
      events: shared.repository,
      storage: shared.storage,
    });

    expect(forbidden).toMatchObject({ status: 'forbidden' });
    expect(shared.rows).toHaveLength(1);
    expect(shared.storage.deletedKeys).toEqual([]);
    expect(shared.storage.objects.has('events/shared.png')).toBe(true);

    const allowed = await deleteEvent(superadmin, 'event-shared', {
      events: shared.repository,
      storage: shared.storage,
    });

    expect(allowed).toMatchObject({ status: 'ok' });
    expect(shared.rows).toHaveLength(0);
    expect(shared.storage.objects.has('events/shared.png')).toBe(false);
  });

  it('un evento global solo lo elimina el superadmin; uno de sede lo elimina su editor', async () => {
    const global = deps([makeEvent({ id: 'event-global', sedeIds: [], coverKey: null })]);
    await expect(
      deleteEvent(sedeAdmin, 'event-global', {
        events: global.repository,
        storage: global.storage,
      }),
    ).resolves.toMatchObject({ status: 'forbidden' });
    expect(global.rows).toHaveLength(1);
    await expect(
      deleteEvent(superadmin, 'event-global', {
        events: global.repository,
        storage: global.storage,
      }),
    ).resolves.toMatchObject({ status: 'ok' });
    expect(global.rows).toHaveLength(0);
  });

  it('rechaza sin permiso a viewers y sin sesión sin tocar la BD ni storage', async () => {
    for (const user of [viewer, null]) {
      const { rows, repository, storage } = deps();
      await storage.put('events/cover.png', new Uint8Array([1]), 'image/png');

      const result = await deleteEvent(user, 'event-1', { events: repository, storage });

      expect(result).toMatchObject({ status: 'forbidden' });
      expect(rows).toHaveLength(1);
      expect(storage.deletedKeys).toEqual([]);
      expect(storage.objects.has('events/cover.png')).toBe(true);
    }
  });

  it('no borra un evento de otra sede ni inexistente', async () => {
    const other = deps([
      makeEvent({ id: 'event-2', sedeIds: ['sede-2'], coverKey: 'events/ajena.png' }),
    ]);
    await other.storage.put('events/ajena.png', new Uint8Array([1]), 'image/png');

    await expect(
      deleteEvent(sedeAdmin, 'event-2', {
        events: other.repository,
        storage: other.storage,
      }),
    ).resolves.toMatchObject({ status: 'forbidden' });
    expect(other.rows).toHaveLength(1);
    expect(other.storage.deletedKeys).toEqual([]);

    await expect(
      deleteEvent(sedeAdmin, 'inexistente', {
        events: other.repository,
        storage: other.storage,
      }),
    ).resolves.toMatchObject({ status: 'notfound' });
    expect(other.storage.deletedKeys).toEqual([]);
  });

  it('si falla la BD no toca la portada ni filtra secretos', async () => {
    const { rows, repository, storage } = deps();
    await storage.put('events/cover.png', new Uint8Array([1]), 'image/png');
    repository.delete = async () => {
      throw new Error('RUSTFS_SECRET_ACCESS_KEY=secreto');
    };

    const result = await deleteEvent(sedeAdmin, 'event-1', { events: repository, storage });

    expect(result).toMatchObject({
      status: 'invalid',
      error: 'No se pudo eliminar el evento. Inténtalo de nuevo.',
    });
    expect(result.status === 'invalid' && result.error).not.toMatch(/RUSTFS|secreto/i);
    expect(rows).toHaveLength(1);
    expect(storage.deletedKeys).toEqual([]);
    expect(storage.objects.has('events/cover.png')).toBe(true);
  });

  it('si la fila desaparece antes de borrar no elimina la portada', async () => {
    const { rows, repository, storage } = deps();
    await storage.put('events/cover.png', new Uint8Array([1]), 'image/png');
    repository.delete = async () => null;

    const result = await deleteEvent(sedeAdmin, 'event-1', { events: repository, storage });

    expect(result).toMatchObject({ status: 'notfound' });
    expect(rows).toHaveLength(1);
    expect(storage.deletedKeys).toEqual([]);
  });

  it('informa un fallo de storage sin mostrar éxito', async () => {
    const { repository, storage } = deps();
    await storage.put('events/cover.png', new Uint8Array([1]), 'image/png');
    vi.spyOn(storage, 'delete').mockRejectedValue(new Error('RustFS caído: endpoint interno'));

    const result = await deleteEvent(sedeAdmin, 'event-1', { events: repository, storage });

    expect(result).toMatchObject({
      status: 'invalid',
      error: 'No se pudo eliminar el evento. Inténtalo de nuevo.',
    });
    expect(result.status === 'invalid' && result.error).not.toMatch(/RustFS|endpoint/i);
  });

  it('no llama a storage cuando el evento no tiene portada', async () => {
    const { repository, storage } = deps([
      makeEvent({ id: 'event-sin-portada', sedeIds: ['sede-1'], coverKey: null }),
    ]);
    const deleteSpy = vi.spyOn(storage, 'delete');

    await expect(
      deleteEvent(sedeAdmin, 'event-sin-portada', { events: repository, storage }),
    ).resolves.toMatchObject({ status: 'ok' });
    expect(deleteSpy).not.toHaveBeenCalled();
  });
});
