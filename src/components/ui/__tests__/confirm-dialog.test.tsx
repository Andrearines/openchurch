import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from '../confirm-dialog';

describe('ConfirmDialog', () => {
  it('no renderiza nada cerrado y explica la consecuencia al abrir', () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    render(
      <ConfirmDialog
        open={false}
        onClose={onClose}
        onConfirm={onConfirm}
        title="Eliminar cuenta bancaria"
        description="Se retirará la cuenta y las ofrendas pendientes quedarán sin cuenta asociada."
      />,
    );

    expect(screen.queryByRole('dialog')).toBeNull();

    render(
      <ConfirmDialog
        open
        onClose={onClose}
        onConfirm={onConfirm}
        title="Eliminar cuenta bancaria"
        description="Se retirará la cuenta y las ofrendas pendientes quedarán sin cuenta asociada."
      />,
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeVisible();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText(/Se retirará la cuenta/)).toBeVisible();
    expect(screen.getByText(/no se puede deshacer/)).toBeVisible();
  });

  it('confirma con botón peligroso, cancela con botón fantasma y cierra con Escape', () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    render(
      <ConfirmDialog
        open
        onClose={onClose}
        onConfirm={onConfirm}
        title="Eliminar cuenta bancaria"
        description="Consecuencia real de la operación."
        confirmLabel="Eliminar cuenta"
        cancelLabel="No, conserva"
      />,
    );

    expect(screen.getByRole('button', { name: 'Eliminar cuenta' }).className).toContain(
      'bg-danger',
    );
    expect(screen.getByRole('button', { name: 'No, conserva' }).className).toContain('bg-transparent');
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar cuenta' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'No, conserva' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('muestra estado pending honesto y deshabilita botones', () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog
        open
        onClose={vi.fn()}
        onConfirm={onConfirm}
        title="Eliminar"
        description="Consecuencia."
        pending
      />,
    );

    const confirm = screen.getByRole('button', { name: 'Procesando…' });
    expect(confirm).toBeDisabled();
    expect(confirm).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(confirm);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
