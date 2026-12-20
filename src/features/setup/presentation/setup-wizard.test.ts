import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SetupWizard } from './setup-wizard';

vi.mock('../actions/setup-action', () => ({
  setupAction: vi.fn(async () => ({ errors: {}, message: null })),
}));

const HEADINGS = [
  'Tu comunidad, en un solo lugar',
  'Tu iglesia',
  'Primera sede',
  'Pastor de la sede',
  'Usuario administrador',
  'Todo listo',
] as const;

async function goNext(heading: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
  await waitFor(() => expect(screen.getByRole('heading', { name: heading })).toBeVisible());
}

describe('SetupWizard', () => {
  it('recorre los seis pasos y termina en el formulario de instalación', async () => {
    render(createElement(SetupWizard));

    expect(screen.getByText('Paso 1 de 6')).toBeVisible();
    expect(screen.getByRole('heading', { name: HEADINGS[0] })).toBeVisible();

    await goNext(HEADINGS[1]);
    expect(screen.getByLabelText('Nombre de la iglesia')).toBeVisible();

    await goNext(HEADINGS[2]);
    await goNext(HEADINGS[3]);
    await goNext(HEADINGS[4]);
    await goNext(HEADINGS[5]);

    expect(screen.getByText('Paso 6 de 6')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Todo listo' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Instalar OpenChurch' })).toBeVisible();
  });

  it('genera el identificador de la sede a partir de su nombre', async () => {
    render(createElement(SetupWizard));
    await goNext(HEADINGS[1]);
    await goNext(HEADINGS[2]);

    fireEvent.change(screen.getByLabelText('Nombre de la sede'), {
      target: { value: 'Templo San José' },
    });

    expect(screen.getByLabelText('Identificador de la sede')).toHaveValue('templo-san-jose');
  });

  it('solo ofrece formatos de imagen compatibles para el logo', async () => {
    render(createElement(SetupWizard));
    await goNext(HEADINGS[1]);

    const logoInput = document.getElementById('logo') as HTMLInputElement;
    expect(logoInput.getAttribute('accept')).toBe('image/png,image/jpeg,image/webp');
  });
});
