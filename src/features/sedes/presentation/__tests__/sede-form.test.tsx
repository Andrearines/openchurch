import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_IMAGE_BYTES } from '@/lib/upload-limits';
import { SedeForm } from '../sede-form';

const actions = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));

vi.mock('../../actions/sede-actions', () => ({
  createSedeAction: actions.create,
  updateSedeAction: actions.update,
}));

describe('SedeForm · validación y conservación de datos', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    actions.create.mockResolvedValue({ error: null, success: null });
    actions.update.mockResolvedValue({ error: null, success: null });
  });

  it('rechaza en línea un logo mayor a 5 MB antes de enviar y conserva lo escrito', () => {
    render(<SedeForm />);
    fireEvent.change(screen.getByLabelText('Nombre de la sede'), {
      target: { value: 'Sede Norte' },
    });
    const input = document.getElementById('logo') as HTMLInputElement;
    fireEvent.change(input, {
      target: {
        files: [
          new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], 'grande.png', { type: 'image/png' }),
        ],
      },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Crear sede' }).closest('form')!);

    expect(screen.getByRole('alert')).toHaveTextContent('La imagen no puede superar 5 MB.');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveFocus();
    expect(actions.create).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Nombre de la sede')).toHaveValue('Sede Norte');
  });

  it('conserva los campos cuando la acción devuelve error', async () => {
    actions.create.mockResolvedValue({
      error: 'El identificador ya está en uso.',
      success: null,
    });
    render(<SedeForm />);
    fireEvent.change(screen.getByLabelText('Nombre de la sede'), {
      target: { value: 'Sede Norte' },
    });
    fireEvent.change(screen.getByLabelText('Identificador (slug)'), {
      target: { value: 'sede-norte' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Crear sede' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('ya está en uso');
    expect(screen.getByLabelText('Nombre de la sede')).toHaveValue('Sede Norte');
    expect(screen.getByLabelText('Identificador (slug)')).toHaveValue('sede-norte');
  });

  it('limpia el formulario solo después de crear la sede', async () => {
    actions.create.mockResolvedValue({ error: null, success: 'Sede creada.' });
    render(<SedeForm />);
    fireEvent.change(screen.getByLabelText('Nombre de la sede'), {
      target: { value: 'Sede Norte' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Crear sede' }).closest('form')!);

    expect(await screen.findByRole('status')).toHaveTextContent('Sede creada.');
    await waitFor(() => expect(screen.getByLabelText('Nombre de la sede')).toHaveValue(''));
  });
});
