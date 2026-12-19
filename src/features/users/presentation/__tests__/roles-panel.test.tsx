import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ManagedUser } from '../../data/user-management-repository';
import { RolesPanel } from '../roles-panel';

vi.mock('../../actions/role-actions', () => ({
  updateUserRoleAction: vi.fn(async () => ({ error: null, success: 'Rol actualizado.' })),
  INITIAL_ROLE_STATE: { error: null, success: null },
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

describe('RolesPanel', () => {
  it('agrupa por sede, bloquea al superadmin y no ofrece ese rol', () => {
    render(<RolesPanel users={[superadminRow, pastorRow]} canManage />);

    expect(screen.getByText('Global')).toBeVisible();
    expect(screen.getByText('Templo Principal')).toBeVisible();
    expect(screen.getAllByText('Superadministrador').length).toBeGreaterThan(0);
    expect(screen.queryByLabelText('Rol de Luis Gómez')).toBeNull();

    const select = screen.getByLabelText('Rol de Ana Pérez');
    expect(select).toHaveValue('PASTOR');
    expect(screen.queryByRole('option', { name: 'Superadministrador' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeVisible();
  });

  it('sin permiso muestra los roles como badges, sin selectores', () => {
    render(<RolesPanel users={[pastorRow]} canManage={false} />);

    expect(screen.getByText('Pastor')).toBeVisible();
    expect(screen.queryByLabelText('Rol de Ana Pérez')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull();
  });

  it('muestra estado vacío', () => {
    render(<RolesPanel users={[]} canManage />);
    expect(screen.getByText(/Todavía no hay usuarios/)).toBeVisible();
  });
});
