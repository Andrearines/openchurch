import { describe, expect, it, vi } from 'vitest';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import { makeProject, makeProjectRepository } from '../../__tests__/fixtures';
import { deleteProject } from '../delete-project';

function deps(initial = [makeProject({ coverKey: 'projects/cover.png', sedeId: 'sede-1' })]) {
  const { rows, repository } = makeProjectRepository(initial);
  const storage = new FakeFileStorageRepository();
  return { rows, repository, storage };
}

describe('deleteProject', () => {
  it('elimina primero el registro de BD con su checklist en cascada y después la portada en storage', async () => {
    const { rows, repository, storage } = deps();
    await storage.put('projects/cover.png', new Uint8Array([1, 2, 3]), 'image/png');
    const calls: string[] = [];
    const originalDelete = repository.delete.bind(repository);
    const originalStorageDelete = storage.delete.bind(storage);
    vi.spyOn(repository, 'delete').mockImplementation(async (id, scope) => {
      calls.push('bd:delete');
      expect(storage.objects.has('projects/cover.png')).toBe(true);
      return originalDelete(id, scope);
    });
    vi.spyOn(storage, 'delete').mockImplementation(async (key) => {
      calls.push(`storage:${key}`);
      await originalStorageDelete(key);
    });

    const result = await deleteProject(sedeAdmin, 'sede-1', 'project-1', {
      projects: repository,
      storage,
    });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.project.id).toBe('project-1');
    expect(rows).toHaveLength(0);
    expect(storage.objects.has('projects/cover.png')).toBe(false);
    expect(calls).toEqual(['bd:delete', 'storage:projects/cover.png']);
  });

  it('permite al superadmin eliminar proyectos globales y de cualquier sede', async () => {
    const global = deps([makeProject({ id: 'project-global', sedeId: null, coverKey: null })]);
    await expect(
      deleteProject(superadmin, null, 'project-global', {
        projects: global.repository,
        storage: global.storage,
      }),
    ).resolves.toMatchObject({ status: 'ok' });
    expect(global.rows).toHaveLength(0);

    const otherSede = deps([makeProject({ id: 'project-ajeno', sedeId: 'sede-2', coverKey: null })]);
    await expect(
      deleteProject(superadmin, 'sede-2', 'project-ajeno', {
        projects: otherSede.repository,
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
      await storage.put('projects/cover.png', new Uint8Array([1]), 'image/png');

      const result = await deleteProject(user, scope, 'project-1', {
        projects: repository,
        storage,
      });

      expect(result).toMatchObject({ status: 'forbidden' });
      expect(rows).toHaveLength(1);
      expect(storage.deletedKeys).toEqual([]);
      expect(storage.objects.has('projects/cover.png')).toBe(true);
    }
  });

  it('no borra un proyecto de otra sede ni su portada', async () => {
    const other = deps([makeProject({ id: 'project-2', sedeId: 'sede-2', coverKey: 'projects/ajena.png' })]);
    await other.storage.put('projects/ajena.png', new Uint8Array([1]), 'image/png');

    await expect(
      deleteProject(sedeAdmin, 'sede-1', 'project-2', {
        projects: other.repository,
        storage: other.storage,
      }),
    ).resolves.toMatchObject({ status: 'forbidden' });
    expect(other.rows).toHaveLength(1);
    expect(other.storage.deletedKeys).toEqual([]);

    await expect(
      deleteProject(sedeAdmin, 'sede-1', 'inexistente', {
        projects: other.repository,
        storage: other.storage,
      }),
    ).resolves.toMatchObject({ status: 'notfound' });
    expect(other.storage.deletedKeys).toEqual([]);
  });

  it('si falla la BD no toca la portada ni devuelve éxito', async () => {
    const { rows, repository, storage } = deps();
    await storage.put('projects/cover.png', new Uint8Array([1]), 'image/png');
    repository.delete = async () => {
      throw new Error('RUSTFS_SECRET_ACCESS_KEY=secreto');
    };

    const result = await deleteProject(sedeAdmin, 'sede-1', 'project-1', {
      projects: repository,
      storage,
    });

    expect(result).toMatchObject({
      status: 'invalid',
      error: 'No se pudo eliminar el proyecto. Inténtalo de nuevo.',
    });
    expect(result.status === 'invalid' && result.error).not.toMatch(/RUSTFS|secreto/i);
    expect(rows).toHaveLength(1);
    expect(storage.deletedKeys).toEqual([]);
    expect(storage.objects.has('projects/cover.png')).toBe(true);
  });

  it('si la fila desaparece antes de borrar no elimina la portada', async () => {
    const { rows, repository, storage } = deps();
    await storage.put('projects/cover.png', new Uint8Array([1]), 'image/png');
    repository.delete = async () => null;

    const result = await deleteProject(sedeAdmin, 'sede-1', 'project-1', {
      projects: repository,
      storage,
    });

    expect(result).toMatchObject({ status: 'notfound' });
    expect(rows).toHaveLength(1);
    expect(storage.deletedKeys).toEqual([]);
  });

  it('informa un fallo de storage sin mostrar éxito ni filtrar secretos', async () => {
    const { repository, storage } = deps();
    await storage.put('projects/cover.png', new Uint8Array([1]), 'image/png');
    vi.spyOn(storage, 'delete').mockRejectedValue(new Error('RustFS caído: endpoint interno'));

    const result = await deleteProject(sedeAdmin, 'sede-1', 'project-1', {
      projects: repository,
      storage,
    });

    expect(result).toMatchObject({
      status: 'invalid',
      error: 'No se pudo eliminar el proyecto. Inténtalo de nuevo.',
    });
    expect(result.status === 'invalid' && result.error).not.toMatch(/RustFS|endpoint/i);
  });

  it('no llama a storage cuando el proyecto no tiene portada', async () => {
    const { repository, storage } = deps([
      makeProject({ id: 'project-sin-portada', sedeId: 'sede-1', coverKey: null }),
    ]);
    const deleteSpy = vi.spyOn(storage, 'delete');

    await expect(
      deleteProject(sedeAdmin, 'sede-1', 'project-sin-portada', {
        projects: repository,
        storage,
      }),
    ).resolves.toMatchObject({ status: 'ok' });
    expect(deleteSpy).not.toHaveBeenCalled();
  });
});
