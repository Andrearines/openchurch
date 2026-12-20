import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_LOGO_BYTES } from '../../domain/logo';
import { SetupWizard } from '../setup-wizard';

const action = vi.hoisted(() => ({ setupAction: vi.fn() }));

vi.mock('../../actions/setup-action', () => ({ setupAction: action.setupAction }));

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

describe('SetupWizard · errores de carga', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('convierte un rechazo de transporte (413) en error en línea del formulario', async () => {
    action.setupAction.mockRejectedValue(
      Object.assign(new Error('Body exceeded 1 MB limit'), { digest: '1373561566' }),
    );
    render(createElement(SetupWizard));
    for (const heading of HEADINGS.slice(1)) await goNext(heading);

    fireEvent.click(screen.getByRole('button', { name: 'Instalar OpenChurch' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/logo.*2 MB/i);
  });

  it('rechaza en el selector un logo mayor a 2 MB y un SVG antes de enviarlo', async () => {
    action.setupAction.mockResolvedValue({ errors: {}, message: null });
    render(createElement(SetupWizard));
    await goNext(HEADINGS[1]);
    const logoInput = document.getElementById('logo') as HTMLInputElement;

    fireEvent.change(logoInput, {
      target: {
        files: [new File([new Uint8Array(MAX_LOGO_BYTES + 1)], 'grande.png', { type: 'image/png' })],
      },
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(/2 MB/);
    expect(logoInput.value).toBe('');

    fireEvent.change(logoInput, {
      target: { files: [new File([new Uint8Array(10)], 'logo.svg', { type: 'image/svg+xml' })] },
    });
    expect(await screen.findByText(/SVG no son compatibles/)).toBeVisible();
  });
});
