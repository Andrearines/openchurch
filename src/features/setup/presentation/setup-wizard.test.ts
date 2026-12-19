import { fireEvent, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SetupWizard } from './setup-wizard';

vi.mock('../actions/setup-action', () => ({
  setupAction: vi.fn(async () => ({ errors: {}, message: null })),
}));

function next() {
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
}

describe('SetupWizard', () => {
  it('recorre los seis pasos y termina en el formulario de instalación', () => {
    render(createElement(SetupWizard));

    expect(screen.getByText('Paso 1 de 6')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Tu comunidad, en un solo lugar' })).toBeVisible();

    next();
    expect(screen.getByRole('heading', { name: 'Tu iglesia' })).toBeVisible();
    expect(screen.getByLabelText('Nombre de la iglesia')).toBeVisible();

    next();
    expect(screen.getByRole('heading', { name: 'Primera sede' })).toBeVisible();

    next();
    expect(screen.getByRole('heading', { name: 'Pastor de la sede' })).toBeVisible();

    next();
    expect(screen.getByRole('heading', { name: 'Usuario administrador' })).toBeVisible();

    next();
    expect(screen.getByText('Paso 6 de 6')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Todo listo' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Instalar OpenChurch' })).toBeVisible();
  });

  it('genera el identificador de la sede a partir de su nombre', () => {
    render(createElement(SetupWizard));
    next();
    next();

    fireEvent.change(screen.getByLabelText('Nombre de la sede'), {
      target: { value: 'Templo San José' },
    });

    expect(screen.getByLabelText('Identificador de la sede')).toHaveValue('templo-san-jose');
  });

  it('solo ofrece formatos de imagen compatibles para el logo', () => {
    render(createElement(SetupWizard));
    next();

    const logoInput = document.getElementById('logo') as HTMLInputElement;
    expect(logoInput.getAttribute('accept')).toBe('image/png,image/jpeg,image/webp');
  });
});
