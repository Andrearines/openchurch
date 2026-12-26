import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeItem, makeProject } from '../../__tests__/fixtures';
import { ChecklistPanel } from '../checklist-panel';
import { ProjectForm } from '../project-form';
import { ProjectsPanel } from '../projects-panel';

const actions = vi.hoisted(() => ({ createItem: vi.fn(), deleteProject: vi.fn() }));
const pushMock = vi.fn();

vi.mock('../../actions/project-actions', () => ({
  createItemAction: actions.createItem,
  toggleItemAction: vi.fn(),
  updateItemAction: vi.fn(),
  createProjectAction: vi.fn(),
  updateProjectAction: vi.fn(),
  deleteProjectAction: actions.deleteProject,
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
    actions.deleteProject.mockResolvedValue({ error: null, success: 'Proyecto eliminado.' });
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
    expect(screen.queryByRole('button', { name: 'Eliminar' })).toBeNull();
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

  it('ofrece Eliminar por fila, muestra el nombre en la confirmación y no muta al cancelar', () => {
    render(
      <ProjectsPanel
        projects={[
          makeProject({ id: 'proj-1', title: 'Proyecto de portada' }),
          makeProject({ id: 'proj-2', title: 'Proyecto secundario' }),
        ]}
        currency="USD"
        scopeLabel="Sede A"
        canManage
      />,
    );

    expect(screen.getAllByRole('button', { name: 'Eliminar' })).toHaveLength(2);
    fireEvent.click(screen.getAllByRole('button', { name: 'Eliminar' })[0]);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Eliminar proyecto');
    expect(dialog).toHaveTextContent('«Proyecto de portada»');
    expect(dialog).toHaveTextContent('checklist');

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(actions.deleteProject).not.toHaveBeenCalled();
    expect(screen.getByText('Proyecto de portada')).toBeVisible();
    expect(screen.getByText('Proyecto secundario')).toBeVisible();
  });

  it('muestra pending, no borra de forma optimista y retira la fila solo al confirmar el éxito', async () => {
    let resolveAction!: (value: { error: string | null; success: string | null }) => void;
    actions.deleteProject.mockReturnValue(
      new Promise((resolve) => {
        resolveAction = resolve;
      }),
    );

    render(
      <ProjectsPanel
        projects={[
          makeProject({ id: 'proj-1', title: 'Proyecto a eliminar' }),
          makeProject({ id: 'proj-2', title: 'Proyecto que perdura' }),
        ]}
        currency="USD"
        scopeLabel="Sede A"
        canManage
      />,
    );

    fireEvent.click(screen.getAllByRole('button', { name: 'Eliminar' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar proyecto' }));

    expect(await screen.findByRole('button', { name: 'Procesando…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Proyecto a eliminar')).toBeVisible();

    await act(async () => {
      resolveAction({ error: null, success: 'Proyecto eliminado.' });
    });

    expect(await screen.findByRole('status')).toHaveTextContent('Proyecto eliminado.');
    expect(screen.getByRole('status')).toHaveFocus();
    expect(screen.queryByText('Proyecto a eliminar')).toBeNull();
    expect(screen.getByText('Proyecto que perdura')).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(actions.deleteProject).toHaveBeenCalledTimes(1);
    const [, formData] = actions.deleteProject.mock.calls[0] as [unknown, FormData];
    expect(formData.get('projectId')).toBe('proj-1');
  });

  it('al eliminar el último proyecto muestra el estado vacío del listado', async () => {
    render(
      <ProjectsPanel
        projects={[makeProject({ id: 'proj-unico', title: 'Único proyecto' })]}
        currency="USD"
        scopeLabel="Sede A"
        canManage
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar proyecto' }));

    expect(await screen.findByRole('heading', { name: 'Sin proyectos en este ámbito' })).toBeVisible();
    expect(screen.queryByText('Único proyecto')).toBeNull();
    expect(screen.getByRole('link', { name: 'Crear proyecto' })).toHaveAttribute(
      'href',
      '/admin/proyectos/nuevo',
    );
  });

  it('muestra el error en línea con foco, cierra el diálogo y conserva las filas', async () => {
    actions.deleteProject.mockResolvedValue({
      error: 'No tienes permiso para eliminar proyectos en este ámbito.',
      success: null,
    });

    render(
      <ProjectsPanel
        projects={[makeProject({ id: 'proj-1', title: 'Proyecto persistente' })]}
        currency="USD"
        scopeLabel="Sede A"
        canManage
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar proyecto' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No tienes permiso para eliminar proyectos en este ámbito.');
    await waitFor(() => expect(alert).toHaveFocus());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByText('Proyecto persistente')).toBeVisible();
  });

  it('un rechazo de la acción muestra error genérico sin retirar la fila', async () => {
    actions.deleteProject.mockRejectedValue(new Error('fallo de red'));

    render(
      <ProjectsPanel
        projects={[makeProject({ id: 'proj-1', title: 'Proyecto persistente' })]}
        currency="USD"
        scopeLabel="Sede A"
        canManage
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar proyecto' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No se pudo eliminar el proyecto. Inténtalo de nuevo.');
    expect(alert).not.toHaveTextContent('fallo de red');
    expect(alert).toHaveFocus();
    expect(screen.getByText('Proyecto persistente')).toBeVisible();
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
