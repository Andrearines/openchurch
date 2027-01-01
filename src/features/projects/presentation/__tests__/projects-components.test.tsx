import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_IMAGE_BYTES } from '@/lib/upload-limits';
import { makeItem, makeProject } from '../../__tests__/fixtures';
import { ChecklistPanel } from '../checklist-panel';
import { ProjectForm } from '../project-form';
import { ProjectsPanel } from '../projects-panel';

const actions = vi.hoisted(() => ({
  createItem: vi.fn(),
  toggleItem: vi.fn(),
  updateItem: vi.fn(),
  createProject: vi.fn(),
  updateProject: vi.fn(),
  deleteProject: vi.fn(),
}));
const pushMock = vi.fn();

vi.mock('../../actions/project-actions', () => ({
  createItemAction: actions.createItem,
  toggleItemAction: actions.toggleItem,
  updateItemAction: actions.updateItem,
  createProjectAction: actions.createProject,
  updateProjectAction: actions.updateProject,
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
    actions.toggleItem.mockResolvedValue({ error: null, success: null });
    actions.updateItem.mockResolvedValue({ error: null, success: null });
    actions.createProject.mockResolvedValue({ error: null, success: null });
    actions.updateProject.mockResolvedValue({ error: null, success: null });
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
    await waitFor(() => expect(alert).toHaveFocus());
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

    await waitFor(() => expect(actions.createItem).toHaveBeenCalled());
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

describe('ProjectForm y ChecklistPanel · validación y conservación de datos', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    actions.createItem.mockResolvedValue({ error: null, success: null });
    actions.toggleItem.mockResolvedValue({ error: null, success: null });
    actions.updateItem.mockResolvedValue({ error: null, success: null });
    actions.createProject.mockResolvedValue({ error: null, success: null });
    actions.updateProject.mockResolvedValue({ error: null, success: null });
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:portada-proyecto'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  });

  it('ProjectForm rechaza una portada mayor a 5 MB en línea y no envía', () => {
    render(
      <ProjectForm sedes={[{ id: 'sede-1', name: 'Sede A' }]} allowedSedeIds={['sede-1']} currency="USD" />,
    );
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Proyecto nuevo' } });
    const input = document.getElementById('project-cover') as HTMLInputElement;
    fireEvent.change(input, {
      target: {
        files: [
          new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], 'grande.png', { type: 'image/png' }),
        ],
      },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Crear proyecto' }).closest('form')!);

    expect(screen.getByRole('alert')).toHaveTextContent('La imagen no puede superar 5 MB.');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(actions.createProject).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Título')).toHaveValue('Proyecto nuevo');
  });

  it('ProjectForm conserva título y vista previa cuando la acción devuelve error', async () => {
    actions.createProject.mockResolvedValue({ error: 'La meta debe ser mayor a cero.', success: null });
    render(
      <ProjectForm sedes={[{ id: 'sede-1', name: 'Sede A' }]} allowedSedeIds={['sede-1']} currency="USD" />,
    );
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Proyecto nuevo' } });
    const input = document.getElementById('project-cover') as HTMLInputElement;
    fireEvent.change(input, {
      target: { files: [new File([new Uint8Array([1])], 'ok.png', { type: 'image/png' })] },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Crear proyecto' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('meta debe ser mayor');
    await waitFor(() => expect(actions.createProject).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText('Título')).toHaveValue('Proyecto nuevo');
    expect(screen.getByAltText('Vista previa de la portada')).toHaveAttribute(
      'src',
      'blob:portada-proyecto',
    );
  });

  it('ChecklistPanel conserva la nueva tarea si la acción devuelve error', async () => {
    actions.createItem.mockResolvedValue({ error: 'No se pudo añadir la tarea.', success: null });
    render(<ChecklistPanel project={makeProject()} items={[]} canEdit />);

    fireEvent.change(screen.getByLabelText('Nueva tarea'), { target: { value: 'Mi tarea' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Añadir tarea' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo añadir la tarea.');
    expect(screen.getByLabelText('Nueva tarea')).toHaveValue('Mi tarea');
  });

  it('ChecklistPanel limpia la nueva tarea solo tras éxito', async () => {
    actions.createItem.mockResolvedValue({ error: null, success: 'Tarea añadida.' });
    render(<ChecklistPanel project={makeProject()} items={[]} canEdit />);

    fireEvent.change(screen.getByLabelText('Nueva tarea'), { target: { value: 'Mi tarea' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Añadir tarea' }).closest('form')!);

    expect(await screen.findByRole('status')).toHaveTextContent('Tarea guardada.');
    expect(screen.getByLabelText('Nueva tarea')).toHaveValue('');
  });

  it('ChecklistPanel muestra errores al marcar y al editar una tarea sin perder lo escrito', async () => {
    actions.toggleItem.mockResolvedValue({ error: 'No se pudo actualizar el estado.', success: null });
    actions.updateItem.mockResolvedValue({ error: 'No se pudo guardar la tarea.', success: null });
    render(<ChecklistPanel project={makeProject()} items={[makeItem()]} canEdit />);

    fireEvent.click(screen.getByLabelText('Marcar Primera tarea'));
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo actualizar el estado.');

    const label = screen.getByLabelText('Etiqueta de Primera tarea');
    fireEvent.change(label, { target: { value: 'Etiqueta editada' } });
    fireEvent.submit(label.closest('form')!);

    expect(await screen.findByText('No se pudo guardar la tarea.')).toBeVisible();
    expect(label).toHaveValue('Etiqueta editada');
  });
});
