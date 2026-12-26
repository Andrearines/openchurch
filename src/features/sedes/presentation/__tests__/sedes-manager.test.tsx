import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSede } from '../../__tests__/fixtures';
import { SedesManager } from '../sedes-manager';

const actions = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
}));

vi.mock('../../actions/sede-actions', () => ({
  INITIAL_SEDE_STATE: { error: null, success: null },
  createSedeAction: actions.create,
  updateSedeAction: actions.update,
  deleteSedeAction: actions.remove,
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('SedesManager', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    cleanup();
    actions.create.mockResolvedValue({ error: null, success: null });
    actions.update.mockResolvedValue({ error: null, success: null });
    actions.remove.mockResolvedValue({ error: null, success: 'Sede eliminada.' });
  });

  it('lista las sedes, marca la principal y muestra el logo servido desde RustFS', () => {
    render(
      <SedesManager
        sedes={[
          makeSede({ logoKey: 'sedes/templo/logo.png' }),
          makeSede({ id: 'sede-2', slug: 'otra', name: 'Otra Sede', isMain: false }),
        ]}
        canManage={false}
      />,
    );

    expect(screen.getByText('Principal')).toBeVisible();
    expect(screen.getByText(/Templo Principal · Bogotá/)).toBeVisible();
    expect(screen.getByText(/web\/otra/)).toBeVisible();
    expect(document.querySelector('img')).toHaveAttribute('src', '/api/assets/sedes/templo/logo.png');
    expect(screen.queryByRole('button', { name: 'Nueva sede' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Eliminar sede/ })).toBeNull();
  });

  it('la sede sin logo usa un icono Lucide en lugar de la letra S', () => {
    const { container } = render(
      <SedesManager sedes={[makeSede({ id: 'sede-2', slug: 'otra', name: 'Otra Sede' })]} canManage={false} />,
    );

    const placeholder = container.querySelector('span[aria-hidden="true"]');
    expect(placeholder?.textContent).toBe('');
    expect(container.querySelector('svg.lucide-church')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText(/web\/otra/)).toBeVisible();
  });

  it('el superadmin abre el formulario de alta y de edición', () => {
    render(<SedesManager sedes={[makeSede()]} canManage />);

    fireEvent.click(screen.getByRole('button', { name: 'Nueva sede' }));
    expect(screen.getByLabelText('Nombre de la sede')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Crear sede' })).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(screen.getByLabelText('Nombre de la sede')).toHaveValue('Templo Principal');
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeVisible();
  });

  it('pide confirmación con el nombre de la sede y cancelar no elimina', () => {
    render(<SedesManager sedes={[makeSede()]} canManage />);

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar sede Templo Principal' }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeVisible();
    expect(within(dialog).getByText(/Se eliminará la sede «Templo Principal»/)).toBeVisible();
    expect(within(dialog).getByText(/no se eliminan/)).toBeVisible();
    expect(actions.remove).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText(/Templo Principal · Bogotá/)).toBeVisible();
    expect(actions.remove).not.toHaveBeenCalled();
  });

  it('muestra pending y no retira la sede de forma optimista hasta el éxito', async () => {
    const pending = deferred<{ error: string | null; success: string | null }>();
    actions.remove.mockReturnValue(pending.promise);
    const { container } = render(
      <SedesManager
        sedes={[
          makeSede(),
          makeSede({ id: 'sede-2', slug: 'otra', name: 'Otra Sede', isMain: false }),
        ]}
        canManage
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar sede Templo Principal' }));
    const dialog = screen.getByRole('dialog');
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Eliminar sede' }));
    });

    expect(actions.remove).toHaveBeenCalledTimes(1);
    const formData = actions.remove.mock.calls[0][1] as FormData;
    expect(formData.get('sedeId')).toBe('sede-1');
    expect(container.firstElementChild).toHaveAttribute('aria-busy', 'true');
    expect(within(dialog).getByRole('button', { name: 'Procesando…' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    expect(screen.getByText(/Templo Principal · Bogotá/)).toBeVisible();

    await act(async () => {
      pending.resolve({ error: null, success: 'Sede “Templo Principal” eliminada.' });
      await pending.promise;
    });

    expect(await screen.findByRole('status')).toHaveTextContent('Sede “Templo Principal” eliminada.');
    expect(screen.getByRole('status')).toHaveFocus();
    expect(screen.queryByText(/Templo Principal · Bogotá/)).toBeNull();
    expect(screen.getByText(/Otra Sede · Bogotá/)).toBeVisible();
    expect(container.firstElementChild).not.toHaveAttribute('aria-busy');
  });

  it('al eliminar la última sede muestra el estado vacío', async () => {
    actions.remove.mockResolvedValue({ error: null, success: 'Sede “Templo Principal” eliminada.' });
    render(<SedesManager sedes={[makeSede()]} canManage />);

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar sede Templo Principal' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Eliminar sede' }));
    });

    expect(await screen.findByText('Todavía no hay sedes registradas.')).toBeVisible();
    expect(screen.queryByText(/Templo Principal · Bogotá/)).toBeNull();
  });

  it('mantiene la fila, cierra el diálogo y enfoca el error ante un conflicto', async () => {
    const conflict =
      'No se puede eliminar: la sede tiene usuarios asociados. Elimina o reasigna esos datos antes de borrarla.';
    actions.remove.mockResolvedValue({ error: conflict, success: null });
    render(<SedesManager sedes={[makeSede()]} canManage />);

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar sede Templo Principal' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Eliminar sede' }));
    });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/No se puede eliminar/);
    expect(alert).toHaveFocus();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText(/Templo Principal · Bogotá/)).toBeVisible();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('muestra un error genérico si la acción no devuelve éxito ni error', async () => {
    actions.remove.mockResolvedValue({ error: null, success: null });
    render(<SedesManager sedes={[makeSede()]} canManage />);

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar sede Templo Principal' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Eliminar sede' }));
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo eliminar la sede. Inténtalo de nuevo.',
    );
    expect(screen.getByText(/Templo Principal · Bogotá/)).toBeVisible();
  });

  it('muestra un error genérico con foco si la acción lanza una excepción de red', async () => {
    actions.remove.mockRejectedValue(new Error('Failed to fetch'));
    render(<SedesManager sedes={[makeSede()]} canManage />);

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar sede Templo Principal' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Eliminar sede' }));
    });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No se pudo eliminar la sede. Inténtalo de nuevo.');
    expect(alert).toHaveFocus();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText(/Templo Principal · Bogotá/)).toBeVisible();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
