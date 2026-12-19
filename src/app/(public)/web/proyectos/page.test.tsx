import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeItem, makeProject } from '@/features/projects/__tests__/fixtures';

const useCase = vi.hoisted(() => ({ getPublicProjects: vi.fn() }));

vi.mock('@/features/projects/application/get-public-projects', () => ({
  getPublicProjects: useCase.getPublicProjects,
}));

import WebProyectosPage from './page';

describe('WebProyectosPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useCase.getPublicProjects.mockResolvedValue({
      projects: [makeProject({ checklistItems: [makeItem({ done: true }), makeItem({ id: 'i2' })] })],
      currency: 'COP',
    });
  });

  it('consulta el ámbito global con todos los proyectos', async () => {
    render(await WebProyectosPage());

    expect(useCase.getPublicProjects).toHaveBeenCalledWith(null);
    expect(screen.getByRole('heading', { level: 1, name: 'Proyectos' })).toBeVisible();
    expect(screen.getAllByText('50%').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /Proyecto uno/ })).toHaveAttribute(
      'href',
      '/web/proyectos/proyecto-uno',
    );
  });

  it('muestra estado vacío cálido', async () => {
    useCase.getPublicProjects.mockResolvedValue({ projects: [], currency: 'COP' });

    render(await WebProyectosPage());

    expect(screen.getByText(/Todavía no hay proyectos publicados/)).toBeVisible();
  });
});
