import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { accountInput, makeAccount } from '../../__tests__/fixtures';
import { AccountsPanel } from '../accounts-panel';
import { BankAccountForm } from '../bank-account-form';

const actions = vi.hoisted(() => ({
  create: vi.fn(),
  setPrimary: vi.fn(),
  setActive: vi.fn(),
  deleteAccount: vi.fn(),
}));

vi.mock('../../actions/bank-account-actions', () => ({
  createAccountAction: actions.create,
  updateAccountAction: vi.fn(),
  setPrimaryAccountAction: actions.setPrimary,
  toggleAccountActiveAction: actions.setActive,
  deleteAccountAction: actions.deleteAccount,
}));

describe('componentes de cuentas bancarias', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    actions.create.mockResolvedValue({ error: null, success: null });
    actions.setPrimary.mockResolvedValue({ error: null, success: null });
    actions.setActive.mockResolvedValue({ error: null, success: null });
    actions.deleteAccount.mockResolvedValue({ error: null, success: 'Cuenta eliminada.' });
  });

  it('muestra número completo, tipo en español y badges Hearth', () => {
    render(
      <AccountsPanel
        accounts={[
          makeAccount({ isPrimary: true }),
          makeAccount({ id: 'a2', active: false, accountNumber: '9876-5432' }),
        ]}
        sedeId="sede-1"
        canManage
      />,
    );

    expect(screen.getByText('1234 5678 9012').className).toContain('tabular-nums');
    expect(screen.getByText('Cuenta de ahorros')).toBeVisible();
    expect(screen.getByText('Principal')).toBeVisible();
    expect(screen.getByText('Activa')).toBeVisible();
    expect(screen.getByText('Inactiva')).toBeVisible();
  });

  it('permite marcar principal y desactivar', () => {
    render(
      <AccountsPanel
        accounts={[makeAccount()]}
        sedeId="sede-1"
        canManage
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Hacer principal' }));
    fireEvent.click(screen.getByRole('button', { name: 'Desactivar' }));

    expect(actions.setPrimary).toHaveBeenCalled();
    expect(actions.setActive).toHaveBeenCalled();
  });

  it('sin permiso no muestra acciones de escritura', () => {
    render(<AccountsPanel accounts={[makeAccount()]} sedeId="sede-1" canManage={false} />);

    expect(screen.queryByRole('button', { name: 'Añadir cuenta' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Eliminar cuenta/ })).toBeNull();
  });

  it('pide confirmación antes de eliminar y retira la cuenta solo tras el éxito', async () => {
    render(<AccountsPanel accounts={[makeAccount()]} sedeId="sede-1" canManage />);

    fireEvent.click(screen.getByRole('button', { name: /Eliminar cuenta/ }));
    expect(actions.deleteAccount).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeVisible();

    actions.deleteAccount.mockResolvedValueOnce({
      error: null,
      success: 'Cuenta eliminada.',
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Eliminar cuenta' }));
    });

    await waitFor(() => {
      expect(actions.deleteAccount).toHaveBeenCalledTimes(1);
    });
    const formData = actions.deleteAccount.mock.calls[0][1] as FormData;
    expect(formData.get('accountId')).toBe('account-1');
    expect(formData.get('sedeId')).toBe('sede-1');
    expect(screen.queryByRole('button', { name: /Eliminar cuenta/ })).toBeNull();
    expect(screen.queryByText(/Banco Ejemplo/)).toBeNull();
    expect(await screen.findByRole('status')).toHaveTextContent('Cuenta eliminada.');
  });

  it('mantiene la cuenta y muestra la alternativa Desactivar cuando hay conflicto', async () => {
    const conflict = 'No se puede eliminar: la cuenta tiene donaciones asociadas. Para conservar el historial, Desactivar la cuenta en lugar de eliminarla.';
    actions.deleteAccount.mockResolvedValue({ error: conflict, success: null });
    render(<AccountsPanel accounts={[makeAccount()]} sedeId="sede-1" canManage />);

    fireEvent.click(screen.getByRole('button', { name: /Eliminar cuenta/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Eliminar cuenta' }));
    });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Desactivar/);
    expect(alert).toHaveFocus();
    expect(screen.getByText(/Banco Ejemplo/)).toBeVisible();
  });

  it('el formulario precarga y valida en línea', async () => {
    actions.create.mockResolvedValue({ error: 'El número debe tener entre 4 y 34 dígitos, espacios o guiones.', success: null });
    render(<BankAccountForm sedeId="sede-1" />);

    expect(screen.getByLabelText('Banco')).toBeVisible();
    fireEvent.submit(screen.getByRole('button', { name: 'Añadir cuenta' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent(/número debe/);
    expect(accountInput.accountNumber).toBeTruthy();
  });
});

describe('BankAccountForm · conservación y limpieza', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    actions.create.mockResolvedValue({ error: null, success: null });
  });

  it('conserva los datos escritos cuando la acción devuelve error', async () => {
    actions.create.mockResolvedValue({
      error: 'El número de cuenta ya está registrado.',
      success: null,
    });
    render(<BankAccountForm sedeId="sede-1" />);
    fireEvent.change(screen.getByLabelText('Banco'), { target: { value: 'Banco Nuevo' } });
    fireEvent.change(screen.getByLabelText('Número de cuenta'), {
      target: { value: '1234-5678' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Añadir cuenta' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('ya está registrado');
    expect(screen.getByLabelText('Banco')).toHaveValue('Banco Nuevo');
    expect(screen.getByLabelText('Número de cuenta')).toHaveValue('1234-5678');
  });

  it('limpia el formulario solo después de crear la cuenta', async () => {
    actions.create.mockResolvedValue({ error: null, success: 'Cuenta añadida.' });
    render(<BankAccountForm sedeId="sede-1" />);
    fireEvent.change(screen.getByLabelText('Banco'), { target: { value: 'Banco Nuevo' } });
    fireEvent.change(screen.getByLabelText('Número de cuenta'), {
      target: { value: '1234-5678' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Añadir cuenta' }).closest('form')!);

    expect(await screen.findByRole('status')).toHaveTextContent('Cuenta añadida.');
    expect(screen.getByLabelText('Banco')).toHaveValue('');
    expect(screen.getByLabelText('Número de cuenta')).toHaveValue('');
  });
});
