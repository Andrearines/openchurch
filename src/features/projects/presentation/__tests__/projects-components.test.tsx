import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeItem, makeProject } from '../../__tests__/fixtures';
import { ChecklistPanel } from '../checklist-panel';
import { ProjectForm } from '../project-form';
import { ProjectsPanel } from '../projects-panel';

const actions = vi.hoisted(() => ({ createItem: vi.fn() }));

vi.mock('../../actions/project-actions', () => ({
  createItemAction: actions.createItem,
  toggleItemAction: vi.fn(),
  updateItemAction: vi.fn(),
  createProjectAction: vi.fn(),
  updateProjectAction: vi.fn(),
}));

describe('componentes de proyectos', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    actions.createItem.mockResolvedValue({ error: null, success: null });
  });

  it('el listado muestra progreso 25%, meta en moneda y barra Hearth', () => {
    const project = makeProject({
      checklistItems: [
        makeItem({ done: true }),
        makeItem({ id: 'i2' }),
        makeItem({ id: 'i3' }),
        makeItem({ id: 'i4' }),
      ],
    });

    render(
      <ProjectsPanel projects={[project]} currency="USD" scopeLabel="Sede A" canManage />,
    );

    expect(screen.getByText('25%')).toBeVisible();
    expect(screen.getByText(/Meta:.*1000 US\$/)).toBeVisible();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25');
    expect(screen.getByRole('link', { name: /Nuevo proyecto/ })).toHaveAttribute(
      'href',
      '/admin/proyectos/nuevo',
    );
  });

  it('el checklist permite marcar y añadir tareas', async () => {
    const project = makeProject();
    render(
      <ChecklistPanel
        project={project}
        items={[makeItem()]}
        canEdit
      />,
    );

    expect(screen.getByText('0% completado')).toBeVisible();
    fireEvent.click(screen.getByLabelText('Marcar Primera tarea'));
    fireEvent.change(screen.getByLabelText('Nueva tarea'), { target: { value: 'Otra tarea' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Añadir tarea' }).closest('form')!);

    expect(actions.createItem).toHaveBeenCalled();
  });

  it('estado vacío cálido y sin acciones de escritura', () => {
    render(
      <ChecklistPanel project={makeProject()} items={[]} canEdit={false} />,
    );

    expect(screen.getByText(/Aún no hay ítems registrados/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Añadir tarea' })).toBeNull();
  });

  it('la etiqueta de meta usa la moneda de ChurchSettings', () => {
    render(
      <ProjectForm
        sedes={[{ id: 'sede-1', name: 'Sede A' }]}
        allowedSedeIds={['sede-1']}
        currency="COP"
      />,
    );

    expect(screen.getByLabelText('Meta (COP)')).toBeVisible();
  });
});
