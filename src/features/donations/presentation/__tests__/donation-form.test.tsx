import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeAccount } from '../../__tests__/fixtures';
import { DonationForm } from '../donation-form';

const action = vi.hoisted(() => ({ fn: vi.fn() }));

vi.mock('@/features/donations/actions/public-donation-actions', () => ({
  submitDonationAction: action.fn,
}));

const accounts = [
  makeAccount({ id: 'a1', bankName: 'Banco Uno', accountNumber: '1111 2222', isPrimary: true }),
  makeAccount({ id: 'a2', bankName: 'Banco Dos', accountNumber: '3333-4444' }),
];

function fillAndSubmit(): void {
  fireEvent.change(screen.getByLabelText('Tu nombre'), { target: { value: 'María Ruiz' } });
  fireEvent.change(screen.getByLabelText(/Monto en/), { target: { value: '25.50' } });
  fireEvent.click(screen.getByRole('button', { name: 'Registrar mi ofrenda' }));
}

describe('DonationForm', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    action.fn.mockResolvedValue({ status: 'idle', message: '' });
  });

  it('muestra cuentas activas con número completo y campos sin pasarelas', () => {
    const { container } = render(
      <DonationForm sedeSlug="templo-principal" accounts={accounts} currency="COP" />,
    );

    expect(screen.getByRole('heading', { name: 'Ya aporté' })).toBeVisible();
    expect(screen.getByLabelText('Tu nombre')).toBeVisible();
    expect(screen.getByLabelText(/Monto en COP/)).toBeVisible();
    expect(screen.getByRole('combobox', { name: /Cuenta a la que transferiste/ })).toBeVisible();
    expect(screen.getByRole('option', { name: /Banco Uno · 1111 2222/ })).toBeVisible();
    expect(screen.getByRole('option', { name: /Banco Dos · 3333-4444/ })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Registrar mi ofrenda' })).toBeVisible();
    expect(screen.queryByText(/será confirmada por un administrador de la sede/)).toBeNull();
    expect(container.textContent).not.toMatch(/stripe|paypal|tarjeta de crédito|pagar ahora/i);
  });

  it('envía el slug de la sede como dato oculto', () => {
    const { container } = render(
      <DonationForm sedeSlug="templo-principal" accounts={accounts} currency="COP" />,
    );

    const hidden = container.querySelector('input[name="sedeSlug"]');
    expect(hidden?.getAttribute('value')).toBe('templo-principal');
  });

  it('muestra error accesible y mantiene el formulario', async () => {
    action.fn.mockResolvedValue({ status: 'error', message: 'El monto debe ser mayor a cero.' });

    render(<DonationForm sedeSlug="sede-a" accounts={accounts} currency="USD" />);
    fillAndSubmit();

    expect(await screen.findByRole('alert')).toHaveTextContent('El monto debe ser mayor a cero.');
    expect(screen.getByRole('button', { name: 'Registrar mi ofrenda' })).toBeVisible();
    expect(screen.getByLabelText('Tu nombre')).toHaveValue('María Ruiz');
    expect(screen.getByLabelText(/Monto en/)).toHaveValue('25.50');
  });

  it('agradace sin decir "pago realizado" y oculta el formulario', async () => {
    action.fn.mockResolvedValue({
      status: 'success',
      message: 'Gracias, tu ofrenda quedó registrada y será confirmada por un administrador de la sede.',
    });

    render(<DonationForm sedeSlug="sede-a" accounts={accounts} currency="USD" />);
    fillAndSubmit();

    await waitFor(() => expect(screen.getByRole('status')).toBeVisible());
    expect(screen.getByRole('status')).toHaveTextContent(
      /será confirmada por un administrador de la sede/,
    );
    expect(screen.queryByRole('form')).toBeNull();
    expect(screen.queryByText(/pago realizado/i)).toBeNull();
  });
});
