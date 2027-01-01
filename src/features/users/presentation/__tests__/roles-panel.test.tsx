import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ManagedUser } from '../../data/user-management-repository';
import { RolesPanel } from '../roles-panel';

const action = vi.hoisted(() => ({
  updateUserRoleAction: vi.fn(),
  deleteUserAction: vi.fn(),
}));

vi.mock('../../actions/role-actions', () => ({
  updateUserRoleAction: action.updateUserRoleAction,
  deleteUserAction: action.deleteUserAction,
}));

const superadminRow: ManagedUser = {
  id: 'u-super',
  name: 'Luis Gómez',
  email: 'admin@gracia.org',
  role: 'SUPERADMIN',
  isSuperadmin: true,
  sedeId: null,
  sedeName: null,
};
const pastorRow: ManagedUser = {
  id: 'u-pastor',
  name: 'Ana Pérez',
  email: 'ana@gracia.org',
  role: 'PASTOR',
  isSuperadmin: false,
  sedeId: 'sede-1',
  sedeName: 'Templo Principal',
};
const currentRow: ManagedUser = {
  id: 'u-current',
  name: 'David Salgado',
  email: 'david@gracia.org',
  role: 'ADMIN',
  isSuperadmin: false,
  sedeId: 'sede-1',
  sedeName: 'Templo Principal',
};

describe('RolesPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    action.updateUserRoleAction.mockResolvedValue({ error: null, success: 'Rol actualizado.' });
    action.deleteUserAction.mockResolvedValue({ error: null, success: 'Usuario eliminado.' });
  });

  it('agrupa por sede, bloquea al superadmin y no ofrece ese rol', () => {
    render(
      <RolesPanel
        users={[superadminRow, pastorRow]}
        canManage
        currentUserId="u-current"
      />,
    );

    expect(screen.getByText('Global')).toBeVisible();
    expect(screen.getByText('Templo Principal')).toBeVisible();
    expect(screen.getAllByText('Superadministrador').length).toBeGreaterThan(0);
    expect(screen.queryByLabelText('Rol de Luis Gómez')).toBeNull();

    const select = screen.getByLabelText('Rol de Ana Pérez');
    expect(select).toHaveValue('PASTOR');
    expect(screen.queryByRole('option', { name: 'Superadministrador' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Eliminar usuario Ana Pérez' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Eliminar usuario Luis Gómez' })).toBeNull();
  });

  it('sin permiso muestra los roles como badges, sin selectores ni eliminación', () => {
    render(
      <RolesPanel
        users={[pastorRow]}
        canManage={false}
        currentUserId="u-current"
      />,
    );

    expect(screen.getByText('Pastor')).toBeVisible();
    expect(screen.queryByLabelText('Rol de Ana Pérez')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Eliminar usuario Ana Pérez' })).toBeNull();
  });

  it('oculta Eliminar para la cuenta actual, el superadmin y sin permiso de gestión', () => {
    const { rerender } = render(
      <RolesPanel
        users={[superadminRow, currentRow, pastorRow]}
        canManage
        currentUserId={currentRow.id}
      />,
    );

    expect(screen.getByRole('button', { name: 'Eliminar usuario Ana Pérez' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Eliminar usuario Luis Gómez' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Eliminar usuario David Salgado' })).toBeNull();

    rerender(
      <RolesPanel
        users={[superadminRow, currentRow, pastorRow]}
        canManage={false}
        currentUserId={currentRow.id}
      />,
    );

    expect(screen.queryByRole('button', { name: /^Eliminar usuario/ })).toBeNull();
  });

  it('muestra el nombre en la confirmación y cancelar no elimina ni llama a la acción', () => {
    render(
      <RolesPanel
        users={[pastorRow, superadminRow]}
        canManage
        currentUserId="u-current"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar usuario Ana Pérez' }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Eliminar usuario');
    expect(dialog).toHaveTextContent('«Ana Pérez»');
    expect(dialog).toHaveTextContent('ana@gracia.org');
    expect(dialog).toHaveTextContent(/se revocarán sus sesiones/);

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(action.deleteUserAction).not.toHaveBeenCalled();
    expect(screen.getByText('Ana Pérez')).toBeVisible();
  });

  it('muestra pending, no retira la fila de forma optimista y la retira solo al confirmar éxito', async () => {
    let resolveAction!: (value: { error: string | null; success: string | null }) => void;
    action.deleteUserAction.mockReturnValue(
      new Promise((resolve) => {
        resolveAction = resolve;
      }),
    );

    render(
      <RolesPanel users={[pastorRow]} canManage currentUserId="u-current" />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar usuario Ana Pérez' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar usuario' }));

    const processing = await screen.findByRole('button', { name: 'Procesando…' });
    expect(processing).toBeDisabled();
    expect(processing).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Eliminar usuario Ana Pérez' })).toBeDisabled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Ana Pérez')).toBeVisible();

    await act(async () => {
      resolveAction({ error: null, success: 'Usuario eliminado.' });
    });

    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent('Usuario eliminado.');
    await waitFor(() => expect(status).toHaveFocus());
    expect(screen.queryByText('Ana Pérez')).toBeNull();
    expect(screen.getByText(/Todavía no hay usuarios en este ámbito/)).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(action.deleteUserAction).toHaveBeenCalledTimes(1);
    const [, formData] = action.deleteUserAction.mock.calls[0] as [unknown, FormData];
    expect(formData.get('userId')).toBe('u-pastor');
  });

  it('muestra el conflicto en línea con foco, cierra el diálogo y conserva la fila', async () => {
    action.deleteUserAction.mockResolvedValue({
      error: 'No se puede eliminar: el usuario tiene historial asociado. Cambia su rol a Observador (VIEWER).',
      success: null,
    });

    render(
      <RolesPanel users={[pastorRow]} canManage currentUserId="u-current" />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar usuario Ana Pérez' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar usuario' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/VIEWER|Observador/);
    await waitFor(() => expect(alert).toHaveFocus());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByText('Ana Pérez')).toBeVisible();
  });

  it('un rechazo de la acción muestra error genérico sin retirar la fila', async () => {
    action.deleteUserAction.mockRejectedValue(new Error('DATABASE_URL=postgres://user:clave@host/db'));

    render(
      <RolesPanel users={[pastorRow]} canManage currentUserId="u-current" />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar usuario Ana Pérez' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar usuario' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No se pudo eliminar el usuario. Inténtalo de nuevo.');
    expect(alert).not.toHaveTextContent('DATABASE_URL');
    expect(screen.getByText('Ana Pérez')).toBeVisible();
  });

  it('muestra estado vacío', () => {
    render(<RolesPanel users={[]} canManage currentUserId="u-current" />);
    expect(screen.getByText(/Todavía no hay usuarios/)).toBeVisible();
  });
});

describe('RolesPanel · conservación del rol seleccionado', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    action.updateUserRoleAction.mockResolvedValue({ error: null, success: 'Rol actualizado.' });
    action.deleteUserAction.mockResolvedValue({ error: null, success: 'Usuario eliminado.' });
  });

  it('mantiene el rol elegido cuando la actualización devuelve error', async () => {
    action.updateUserRoleAction.mockResolvedValue({
      error: 'No puedes cambiar el rol de este usuario.',
      success: null,
    });
    render(<RolesPanel users={[pastorRow]} canManage currentUserId="u-current" />);
    const select = screen.getByLabelText('Rol de Ana Pérez');
    fireEvent.change(select, { target: { value: 'VIEWER' } });
    fireEvent.submit(select.closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No puedes cambiar el rol de este usuario.',
    );
    expect(select).toHaveValue('VIEWER');
  });
});
