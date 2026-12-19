import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeItem, makeProject } from '@/features/projects/__tests__/fixtures';
import { sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as null | {
    id: string;
    name: string;
    email: string;
    role: string;
    isSuperadmin: boolean;
    sedeId: string | null;
  },
  project: null as null | { id: string; title: string; sedeId: string | null },
}));
const navigation = vi.hoisted(() => ({ notFound: vi.fn(), redirect: vi.fn() }));
const findById = vi.hoisted(() => ({ fn: vi.fn() }));
const items = vi.hoisted(() => ({ fn: vi.fn() }));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/navigation', () => ({ notFound: navigation.notFound, redirect: navigation.redirect }));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
}));
vi.mock('@/features/projects/data/project-repository', () => ({
  PrismaProjectRepository: class {
    findById = findById.fn;
  },
}));
vi.mock('@/features/projects/data/checklist-item-repository', () => ({
  PrismaChecklistItemRepository: class {
    list = items.fn;
  },
}));
vi.mock('@/features/sedes/data/sede-repository', () => ({
  PrismaSedeRepository: class {
    list = async () => [{ id: 'sede-1', name: 'Sede A' }];
  },
}));
vi.mock('@/features/setup/data/site-read-repository', () => ({
  getChurchBrand: vi.fn(async () => ({ currency: 'USD' })),
}));
vi.mock('@/features/projects/presentation/project-form', () => ({
  ProjectForm: () => <div>Formulario de proyecto</div>,
}));
vi.mock('@/features/projects/presentation/checklist-panel', () => ({
  ChecklistPanel: ({ items }: { items: unknown[] }) => <div>{`Checklist ${items.length}`}</div>,
}));

import AdminProyectoEditarPage from './page';

function params(id: string): { params: Promise<{ id: string }> } {
  return { params: Promise.resolve({ id }) };
}

describe('AdminProyectoEditarPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = superadmin;
    state.project = makeProject();
    findById.fn.mockImplementation(async () => state.project);
    items.fn.mockResolvedValue([makeItem()]);
    navigation.notFound.mockImplementation(() => {
      throw new Error('NOT_FOUND');
    });
    navigation.redirect.mockImplementation(() => {
      throw new Error('REDIRECT_LOGIN');
    });
  });

  it('carga proyecto y checklist con params async', async () => {
    render(await AdminProyectoEditarPage(params('project-1')));

    expect(findById.fn).toHaveBeenCalledWith('project-1');
    expect(screen.getByText('Formulario de proyecto')).toBeVisible();
    expect(screen.getByText('Checklist 1')).toBeVisible();
  });

  it('da notFound() si no existe', async () => {
    state.project = null;

    await expect(AdminProyectoEditarPage(params('otro'))).rejects.toThrow('NOT_FOUND');
  });

  it('rechaza a quien no tiene manageProjects en la sede', async () => {
    state.user = viewer;

    render(await AdminProyectoEditarPage(params('project-1')));

    expect(screen.getByText(/No tienes permiso/)).toBeVisible();
  });
});
