import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { SessionUser } from '@/features/auth/domain/session';
import type { ByteRange } from '@/features/storage/domain/file-storage-repository';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';
import {
  makeChecklistRepository,
  makeItem,
  makeProject,
  makeProjectRepository,
} from '@/features/projects/__tests__/fixtures';
import type { ChecklistItemRepository } from '../../data/checklist-item-repository';
import type { ProjectRepository, ProjectWriteData } from '../../data/project-repository';
import type { Project, ProjectChecklistItem } from '../../domain/project';
import { calculateProgress } from '../../domain/progress';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  userError: null as unknown,
  projects: null as { rows: Project[]; repository: ProjectRepository } | null,
  items: null as { rows: ProjectChecklistItem[]; repository: ChecklistItemRepository } | null,
  storage: null as FakeFileStorageRepository | null,
  storageError: null as Error | null,
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => {
    if (state.userError) throw state.userError;
    return state.user;
  }),
}));
vi.mock('@/features/shell/application/scope-resolver', () => ({
  resolveScopeFromRequest: vi.fn(async () => ({
    scope: { kind: 'global' },
    allowed: [],
    error: null,
  })),
}));
vi.mock('../../data/project-repository', () => ({
  PrismaProjectRepository: class {
    list = (scope: string | null) => state.projects!.repository.list(scope);
    findById = (id: string) => state.projects!.repository.findById(id);
    findBySlug = (slug: string, scope: string | null) =>
      state.projects!.repository.findBySlug(slug, scope);
    create = (data: ProjectWriteData) => state.projects!.repository.create(data);
    update = (id: string, data: ProjectWriteData) => state.projects!.repository.update(id, data);
  },
}));
vi.mock('../../data/checklist-item-repository', () => ({
  PrismaChecklistItemRepository: class {
    list = (projectId: string) => state.items!.repository.list(projectId);
    findById = (id: string) => state.items!.repository.findById(id);
    create = (projectId: string, label: string, order: number) =>
      state.items!.repository.create(projectId, label, order);
    update = (id: string, label: string, order: number) =>
      state.items!.repository.update(id, label, order);
    toggle = (id: string, done: boolean, doneById: string | null, doneAt: Date | null) =>
      state.items!.repository.toggle(id, done, doneById, doneAt);
  },
}));
vi.mock('@/features/storage/data/rustfs-file-storage-repository', () => ({
  rustfsConfigFromEnv: () => ({}),
  RustfsFileStorageRepository: class {
    put = async (key: string, body: Uint8Array, contentType: string) => {
      if (state.storageError) throw state.storageError;
      await state.storage!.put(key, body, contentType);
    };
    get = (key: string, range?: ByteRange) => state.storage!.get(key, range);
    delete = (key: string) => state.storage!.delete(key);
  },
}));

import {
  createItemAction,
  createProjectAction,
  toggleItemAction,
  updateItemAction,
  updateProjectAction,
  type ProjectActionState,
} from '../project-actions';

const INITIAL: ProjectActionState = { error: null, success: null };

function projectForm(overrides: Record<string, string> = {}): FormData {
  const values: Record<string, string> = {
    title: 'Nuevo proyecto',
    slug: 'nuevo-proyecto',
    description: 'Descripción del proyecto',
    goalAmount: '5000',
    targetDate: '',
    sedeId: '',
    projectId: 'project-1',
    ...overrides,
  };
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
}

function checklistForm(overrides: Record<string, string> = {}): FormData {
  const values: Record<string, string> = {
    projectId: 'project-1',
    itemId: 'item-1',
    label: 'Nueva tarea',
    order: '0',
    done: 'on',
    ...overrides,
  };
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
}

function expectLayoutsRevalidated() {
  expect(revalidatePath).toHaveBeenCalledTimes(2);
  expect(revalidatePath).toHaveBeenNthCalledWith(1, '/(admin)/admin', 'layout');
  expect(revalidatePath).toHaveBeenNthCalledWith(2, '/(public)/web', 'layout');
  expect(revalidatePath).not.toHaveBeenCalledWith('/admin/proyectos');
}

function expectRevalidateBeforeRedirect() {
  const revalidateOrder = vi.mocked(revalidatePath).mock.invocationCallOrder;
  const redirectOrder = vi.mocked(redirect).mock.invocationCallOrder;
  expect(revalidateOrder).toHaveLength(2);
  expect(redirectOrder).toHaveLength(1);
  expect(revalidateOrder[0]).toBeLessThan(redirectOrder[0]);
  expect(revalidateOrder[1]).toBeLessThan(redirectOrder[0]);
}

function redirectErrorFor(url: string): Error & { digest: string } {
  return Object.assign(new Error(`NEXT_REDIRECT ${url}`), {
    digest: `NEXT_REDIRECT;replace;${url};303;`,
  });
}

describe('project-actions — proyectos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.user = superadmin;
    state.userError = null;
    state.projects = makeProjectRepository([]);
    state.items = makeChecklistRepository([]);
    state.storage = new FakeFileStorageRepository();
    state.storageError = null;
    vi.mocked(redirect).mockImplementation(((url: string) => {
      throw redirectErrorFor(url);
    }) as typeof redirect);
  });

  it('crea el proyecto, revalida layouts en orden y redirige al listado con el dato persistido', async () => {
    await expect(createProjectAction(INITIAL, projectForm())).rejects.toMatchObject({
      digest: expect.stringContaining('NEXT_REDIRECT;replace;/admin/proyectos;'),
    });

    expectLayoutsRevalidated();
    expect(redirect).toHaveBeenCalledWith('/admin/proyectos');
    expectRevalidateBeforeRedirect();
    expect(state.projects!.rows).toHaveLength(1);
    const listed = await state.projects!.repository.list(null);
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({
      title: 'Nuevo proyecto',
      slug: 'nuevo-proyecto',
      goalAmount: 5000,
    });
  });

  it('edita el proyecto de la sede, revalida layouts y redirige mostrando el cambio en el listado', async () => {
    state.user = sedeAdmin;
    state.projects = makeProjectRepository([
      makeProject({ sedeId: 'sede-1', title: 'Título viejo', slug: 'titulo-viejo' }),
      makeProject({ id: 'project-2', sedeId: 'sede-2', title: 'Otra sede', slug: 'otra-sede' }),
    ]);

    await expect(
      updateProjectAction(
        INITIAL,
        projectForm({
          projectId: 'project-1',
          sedeId: 'sede-1',
          title: 'Título actualizado',
          slug: 'titulo-actualizado',
          goalAmount: '7500',
        }),
      ),
    ).rejects.toMatchObject({
      digest: expect.stringContaining('NEXT_REDIRECT;replace;/admin/proyectos;'),
    });

    expectLayoutsRevalidated();
    expect(redirect).toHaveBeenCalledWith('/admin/proyectos');
    expectRevalidateBeforeRedirect();
    const listed = await state.projects!.repository.list('sede-1');
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({
      title: 'Título actualizado',
      slug: 'titulo-actualizado',
      goalAmount: 7500,
    });
    expect(state.projects!.rows.some((project) => project.title === 'Título viejo')).toBe(false);
    const otherScope = await state.projects!.repository.list('sede-2');
    expect(otherScope).toHaveLength(1);
    expect(otherScope[0].title).toBe('Otra sede');
  });

  it('devuelve invalid en línea sin revalidar, redirigir ni persistir', async () => {
    state.projects = makeProjectRepository([
      makeProject({ slug: 'nuevo-proyecto', sedeId: null }),
    ]);

    const result = await createProjectAction(INITIAL, projectForm());

    expect(result).toEqual({
      error: 'Ya existe un proyecto con ese identificador en este ámbito.',
      success: null,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
    expect(state.projects!.rows).toHaveLength(1);
  });

  it('devuelve forbidden en línea sin revalidar, redirigir ni escribir en sede ajena o global', async () => {
    state.user = sedeAdmin;

    for (const sedeId of ['', 'sede-2']) {
      const result = await createProjectAction(INITIAL, projectForm({ sedeId }));

      expect(result).toEqual({
        error: 'No tienes permiso para crear proyectos en este ámbito.',
        success: null,
      });
    }
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
    expect(state.projects!.rows).toHaveLength(0);
  });

  it('devuelve notfound en edición sin revalidar, redirigir ni mostrar éxito', async () => {
    const result = await updateProjectAction(INITIAL, projectForm({ projectId: 'inexistente' }));

    expect(result).toEqual({ error: 'No se encontró el proyecto.', success: null });
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
    expect(state.projects!.rows).toHaveLength(0);
  });

  it('rechaza la edición de un proyecto de otra sede sin revalidar ni redirigir', async () => {
    state.user = sedeAdmin;
    state.projects = makeProjectRepository([
      makeProject({ id: 'project-2', sedeId: 'sede-2', title: 'Proyecto ajeno' }),
    ]);

    const result = await updateProjectAction(
      INITIAL,
      projectForm({ projectId: 'project-2', sedeId: 'sede-1', title: 'Intento' }),
    );

    expect(result).toEqual({
      error: 'No tienes permiso para editar en este ámbito.',
      success: null,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
    expect(state.projects!.rows[0].title).toBe('Proyecto ajeno');
  });

  it('una excepción de sesión devuelve error genérico sin revalidar ni redirigir', async () => {
    state.userError = new Error('BD no disponible');

    const result = await createProjectAction(INITIAL, projectForm());

    expect(result).toEqual({ error: 'No se pudo guardar. Inténtalo de nuevo.', success: null });
    expect(result.error).not.toMatch(/BD no disponible/);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('un fallo de storage no filtra credenciales ni revalida ni redirige', async () => {
    state.storageError = new Error('RUSTFS_SECRET_ACCESS_KEY=secreto');
    const data = projectForm();
    data.set('title', 'Con portada');
    data.set('slug', 'con-portada');
    data.set(
      'cover',
      new File([new Uint8Array(1024)], 'cover.png', { type: 'image/png' }),
    );

    const result = await createProjectAction(INITIAL, data);

    expect(result).toEqual({ error: 'No se pudo guardar. Inténtalo de nuevo.', success: null });
    expect(result.error).not.toMatch(/secreto|RUSTFS|credencial/i);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
    expect(state.projects!.rows).toHaveLength(0);
  });

  it('propaga NEXT_REDIRECT sin convertirlo en error de validación', async () => {
    const redirectSignal = redirectErrorFor('/admin/panel');
    state.userError = redirectSignal;

    await expect(createProjectAction(INITIAL, projectForm())).rejects.toBe(redirectSignal);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe('project-actions — checklist', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.user = sedeAdmin;
    state.userError = null;
    state.projects = makeProjectRepository([makeProject({ sedeId: 'sede-1' })]);
    state.items = makeChecklistRepository([]);
    state.storage = new FakeFileStorageRepository();
    state.storageError = null;
    vi.mocked(redirect).mockImplementation(((url: string) => {
      throw redirectErrorFor(url);
    }) as typeof redirect);
  });

  it('crea la tarea, revalida layouts y permanece en pantalla sin redirigir', async () => {
    const result = await createItemAction(INITIAL, checklistForm());

    expect(result).toEqual({ error: null, success: 'Guardado.' });
    expectLayoutsRevalidated();
    expect(redirect).not.toHaveBeenCalled();
    const items = await state.items!.repository.list('project-1');
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ label: 'Nueva tarea', order: 0, done: false });
  });

  it('edita la tarea y marca el checklist reflejando el avance sin redirigir', async () => {
    state.items = makeChecklistRepository([makeItem({ projectId: 'project-1' })]);

    const updated = await updateItemAction(
      INITIAL,
      checklistForm({ itemId: 'item-1', label: 'Tarea editada', order: '2' }),
    );
    expect(updated).toEqual({ error: null, success: 'Guardado.' });
    expectLayoutsRevalidated();
    expect(redirect).not.toHaveBeenCalled();

    vi.mocked(revalidatePath).mockClear();
    const toggled = await toggleItemAction(INITIAL, checklistForm({ itemId: 'item-1', done: 'on' }));
    expect(toggled).toEqual({ error: null, success: 'Guardado.' });
    expectLayoutsRevalidated();
    expect(redirect).not.toHaveBeenCalled();

    const items = await state.items!.repository.list('project-1');
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ label: 'Tarea editada', order: 2, done: true });
    expect(items[0].doneById).toBe(sedeAdmin.id);
    expect(calculateProgress(items)).toBe(100);
  });

  it('devuelve invalid sin revalidar, redirigir ni persistir la tarea', async () => {
    const result = await createItemAction(INITIAL, checklistForm({ label: '   ' }));

    expect(result).toEqual({ error: 'Escribe la tarea.', success: null });
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
    expect(state.items!.rows).toHaveLength(0);
  });

  it('devuelve forbidden en checklist de sede ajena sin revalidar ni redirigir', async () => {
    state.projects = makeProjectRepository([
      makeProject({ id: 'project-2', sedeId: 'sede-2' }),
    ]);

    const result = await createItemAction(
      INITIAL,
      checklistForm({ projectId: 'project-2' }),
    );

    expect(result).toEqual({
      error: 'No tienes permiso para gestionar el checklist de esta sede.',
      success: null,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
    expect(state.items!.rows).toHaveLength(0);
  });

  it('devuelve notfound en tarea inexistente sin revalidar ni redirigir', async () => {
    const result = await updateItemAction(INITIAL, checklistForm({ itemId: 'inexistente' }));

    expect(result).toEqual({ error: 'No se encontró la tarea.', success: null });
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
    expect(state.items!.rows).toHaveLength(0);
  });

  it('una excepción inesperada devuelve error genérico sin revalidar ni redirigir', async () => {
    state.userError = new Error('RUSTFS_SECRET_ACCESS_KEY=secreto');

    const result = await toggleItemAction(INITIAL, checklistForm());

    expect(result).toEqual({ error: 'No se pudo guardar. Inténtalo de nuevo.', success: null });
    expect(result.error).not.toMatch(/secreto|RUSTFS/);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });
});
