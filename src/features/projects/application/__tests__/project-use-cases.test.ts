import { describe, expect, it, vi } from 'vitest';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import {
  cover,
  makeChecklistRepository,
  makeItem,
  makeProject,
  makeProjectRepository,
  NOW,
  projectInput,
} from '../../__tests__/fixtures';
import type { Project } from '../../domain/project';
import { createItem } from '../create-item';
import { createProject } from '../create-project';
import { toggleItem } from '../toggle-item';
import { updateItem } from '../update-item';
import { updateProject } from '../update-project';

function deps(projects: Project[] = []) {
  const projectRepo = makeProjectRepository(projects);
  return { ...projectRepo, storage: new FakeFileStorageRepository() };
}

describe('createProject', () => {
  it('el superadmin crea global y un editor crea en su sede', async () => {
    const global = deps();
    const created = await createProject(superadmin, projectInput, null, null, {
      projects: global.repository,
      storage: global.storage,
    });
    expect(created.status).toBe('ok');
    if (created.status !== 'ok') return;
    expect(created.project.sedeId).toBeNull();
    expect(created.project.authorId).toBe(superadmin.id);

    const own = deps();
    const ownCreated = await createProject(sedeAdmin, projectInput, 'sede-1', null, {
      projects: own.repository,
      storage: own.storage,
    });
    expect(ownCreated.status).toBe('ok');
  });

  it('rechaza global a usuario de sede y sede ajena', async () => {
    for (const scope of [null, 'sede-2']) {
      const scenario = deps();
      const result = await createProject(sedeAdmin, projectInput, scope, null, {
        projects: scenario.repository,
        storage: scenario.storage,
      });
      expect(result.status).toBe('forbidden');
      expect(scenario.rows).toHaveLength(0);
    }
  });

  it('rechaza portada inválida y compensa si falla la BD', async () => {
    const invalid = deps();
    const svg = await createProject(superadmin, projectInput, null, cover('image/svg+xml'), {
      projects: invalid.repository,
      storage: invalid.storage,
    });
    expect(svg.status).toBe('invalid');
    expect(invalid.storage.objects.size).toBe(0);

    const failing = deps();
    failing.repository.create = async () => {
      throw new Error('BD caída');
    };
    const failed = await createProject(superadmin, projectInput, null, cover(), {
      projects: failing.repository,
      storage: failing.storage,
    });
    expect(failed.status).toBe('invalid');
    expect(failing.storage.objects.size).toBe(0);
  });

  it('rechaza slug duplicado en el mismo ámbito', async () => {
    const scenario = deps([makeProject({ slug: 'nuevo-proyecto', sedeId: 'sede-1' })]);
    await expect(
      createProject(sedeAdmin, projectInput, 'sede-1', null, {
        projects: scenario.repository,
        storage: scenario.storage,
      }),
    ).resolves.toMatchObject({ status: 'invalid', error: /Ya existe un proyecto/ });
  });

  it('edición requiere permiso en el ámbito', async () => {
    const scenario = deps([makeProject({ sedeId: 'sede-1' })]);
    await expect(
      updateProject(sedeAdmin, 'project-1', projectInput, 'sede-2', null, {
        projects: scenario.repository,
        storage: scenario.storage,
      }),
    ).resolves.toMatchObject({ status: 'forbidden' });
  });
});

describe('checklist (create/update/toggle)', () => {
  const project = makeProject({ sedeId: 'sede-1' });

  it('marca guardando doneBy/doneAt y desmarca recalculando', async () => {
    const items = makeChecklistRepository([makeItem({ projectId: project.id })]);
    const projects = makeProjectRepository([project]);

    const marked = await toggleItem(sedeAdmin, 'item-1', true, {
      projects: projects.repository,
      items: items.repository,
    }, NOW);
    expect(marked.status).toBe('ok');
    if (marked.status !== 'ok') return;
    expect(marked.item.done).toBe(true);
    expect(marked.item.doneById).toBe(sedeAdmin.id);
    expect(marked.item.doneAt).toEqual(NOW);

    const unmarked = await toggleItem(sedeAdmin, 'item-1', false, {
      projects: projects.repository,
      items: items.repository,
    }, NOW);
    expect(unmarked.status).toBe('ok');
    if (unmarked.status !== 'ok') return;
    expect(unmarked.item.done).toBe(false);
    expect(unmarked.item.doneById).toBeNull();
    expect(unmarked.item.doneAt).toBeNull();
  });

  it('añade y edita etiqueta/orden con permiso en la sede', async () => {
    const items = makeChecklistRepository([makeItem({ projectId: project.id })]);
    const projects = makeProjectRepository([project]);
    const depsChecklist = { projects: projects.repository, items: items.repository };

    const created = await createItem(sedeAdmin, project.id, 'Nueva tarea', 3, depsChecklist);
    expect(created.status).toBe('ok');

    const updated = await updateItem(sedeAdmin, 'item-1', 'Tarea renombrada', 1, depsChecklist);
    expect(updated.status).toBe('ok');
    if (updated.status !== 'ok') return;
    expect(updated.item.label).toBe('Tarea renombrada');
    expect(updated.item.order).toBe(1);
  });

  it('deniega las tres operaciones en otra sede y a quien no tiene permiso', async () => {
    const other = makeProject({ id: 'project-2', sedeId: 'sede-2' });
    const projects = makeProjectRepository([project, other]);
    const items = makeChecklistRepository([
      makeItem({ id: 'item-1', projectId: project.id }),
      makeItem({ id: 'item-2', projectId: other.id }),
    ]);
    const depsChecklist = { projects: projects.repository, items: items.repository };

    await expect(createItem(sedeAdmin, other.id, 'Tarea', 0, depsChecklist)).resolves.toMatchObject({
      status: 'forbidden',
    });
    await expect(updateItem(sedeAdmin, 'item-2', 'Tarea', 0, depsChecklist)).resolves.toMatchObject({
      status: 'forbidden',
    });
    await expect(toggleItem(sedeAdmin, 'item-2', true, depsChecklist, NOW)).resolves.toMatchObject({
      status: 'forbidden',
    });

    for (const operation of [
      createItem(viewer, project.id, 'Tarea', 0, depsChecklist),
      updateItem(viewer, 'item-1', 'Tarea', 0, depsChecklist),
      toggleItem(viewer, 'item-1', true, depsChecklist, NOW),
    ]) {
      await expect(operation).resolves.toMatchObject({ status: 'forbidden' });
    }
    expect(items.rows.every((item) => !item.done)).toBe(true);
  });
});
