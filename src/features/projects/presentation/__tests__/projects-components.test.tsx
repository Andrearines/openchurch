import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeItem, makeProject } from '../../__tests__/fixtures';
import { ChecklistPanel } from '../checklist-panel';
import { ProjectForm } from '../project-form';
import { ProjectsPanel } from '../projects-panel';

const actions = vi.hoisted(() => ({ createItem: vi.fn() }));
const pushMock = vi.fn();

vi.mock('../../actions/project-actions', () => ({
  createItemAction: actions.createItem,
  toggleItemAction: vi.fn(),
  updateItemAction: vi.fn(),
  createProjectAction: vi.fn(),
  updateProjectAction: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => '/admin/proyectos',
}));

describe('componentes de proyectos', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    pushMock.mockClear();
    actions.createItem.mockResolvedValue({ error: null, success: null });
  });

  it('el listado usa PageHeader, filtros, tabla con meta y avance', () => {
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

    expect(screen.getByRole('heading', { level: 1, name: 'Proyectos' })).toBeVisible();
    expect(screen.getByText(project.title)).toBeVisible();
    expect(screen.getByText(/^Meta: 1000\s+US\$$/)).toBeVisible();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25');
    expect(screen.getByRole('link', { name: /Nuevo proyecto/ })).toHaveAttribute(
      'href',
      '/admin/proyectos/nuevo',
    );
    expect(screen.getByText(/Ámbito: Sede A/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Editar' })).toBeVisible();
  });

  it('filtra por estado de avance', () => {
    const completed = makeProject({
      id: 'proj-completed',
      title: 'Obra terminada',
      checklistItems: [makeItem({ done: true }), makeItem({ id: 'i2', done: true })],
    });
    const inProgress = makeProject({
      id: 'proj-inprogress',
      title: 'Campaña activa',
      checklistItems: [makeItem({ done: true }), makeItem({ id: 'i2' })],
    });

    render(
      <ProjectsPanel
        projects={[completed, inProgress]}
        currency="USD"
        scopeLabel="Global"
        canManage
      />,
    );

    expect(screen.getAllByRole('row')).toHaveLength(3);
    fireEvent.click(screen.getByText('Completados').closest('a')!);
    expect(screen.getAllByRole('row')).toHaveLength(2);
    expect(screen.getByText('Obra terminada')).toBeVisible();
    expect(screen.queryByText('Campaña activa')).toBeNull();
  });

  it('oculta acciones y crea para quien no puede gestionar, y muestra vacío honesto', () => {
    render(
      <ProjectsPanel projects={[]} currency="USD" scopeLabel="Global" canManage={false} />,
    );

    expect(screen.getByRole('heading', { name: 'Sin proyectos en este ámbito' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Nuevo proyecto' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
  });

  it('navega al editar un proyecto', () => {
    render(
      <ProjectsPanel
        projects={[makeProject({ id: 'proj-1', title: 'Título' })]}
        currency="USD"
        scopeLabel="Global"
        canManage
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(pushMock).toHaveBeenCalledWith('/admin/proyectos/proj-1/editar');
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
