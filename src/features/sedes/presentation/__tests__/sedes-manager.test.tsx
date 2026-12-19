import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { makeSede } from '../../__tests__/fixtures';
import { SedesManager } from '../sedes-manager';

vi.mock('../../actions/sede-actions', () => ({
  INITIAL_SEDE_STATE: { error: null, success: null },
  createSedeAction: vi.fn(async () => ({ error: null, success: null })),
  updateSedeAction: vi.fn(async () => ({ error: null, success: null })),
}));

describe('SedesManager', () => {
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
});
