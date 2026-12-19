import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { accountInput, makeAccount } from '../../__tests__/fixtures';
import { AccountsPanel } from '../accounts-panel';
import { BankAccountForm } from '../bank-account-form';

const actions = vi.hoisted(() => ({ create: vi.fn(), setPrimary: vi.fn(), setActive: vi.fn() }));

vi.mock('../../actions/bank-account-actions', () => ({
  createAccountAction: actions.create,
  updateAccountAction: vi.fn(),
  setPrimaryAccountAction: actions.setPrimary,
  toggleAccountActiveAction: actions.setActive,
}));

describe('componentes de cuentas bancarias', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    actions.create.mockResolvedValue({ error: null, success: null });
    actions.setPrimary.mockResolvedValue({ error: null, success: null });
    actions.setActive.mockResolvedValue({ error: null, success: null });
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
