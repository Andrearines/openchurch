import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_IMAGE_BYTES } from '@/lib/upload-limits';
import { makeEvent } from '../../__tests__/fixtures';
import { EventForm } from '../event-form';

const actions = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));

vi.mock('../../actions/event-actions', () => ({
  createEventAction: actions.create,
  updateEventAction: actions.update,
}));

const sedes = [
  { id: 'sede-1', name: 'Sede A' },
  { id: 'sede-2', name: 'Sede B' },
];

describe('EventForm', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    actions.create.mockResolvedValue({ error: null, success: null });
    actions.update.mockResolvedValue({ error: null, success: null });
  });

  it('precarga el evento y ofrece solo las sedes permitidas', () => {
    render(
      <EventForm
        event={makeEvent({ sedeIds: ['sede-1', 'sede-2'] })}
        sedes={sedes}
        allowedSedeIds={['sede-1']}
      />,
    );

    expect(screen.getByLabelText('Título')).toHaveValue('Evento uno');
    expect(screen.getByLabelText('Sede A')).toBeVisible();
    expect(screen.queryByLabelText('Sede B')).toBeNull();
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeVisible();
  });

  it('permite elegir varias sedes y envía todas las marcadas', async () => {
    render(<EventForm sedes={sedes} allowedSedeIds={['sede-1', 'sede-2']} />);

    fireEvent.click(screen.getByLabelText('Sede A'));
    fireEvent.click(screen.getByLabelText('Sede B'));
    fireEvent.submit(screen.getByRole('button', { name: 'Crear evento' }).closest('form')!);

    expect(actions.create).toHaveBeenCalled();
    const formData = actions.create.mock.calls[0][1] as FormData;
    expect(formData.getAll('sedeIds')).toEqual(['sede-1', 'sede-2']);
  });

  it('muestra errores en línea', async () => {
    actions.create.mockResolvedValue({ error: 'El fin debe ser posterior al inicio.', success: null });
    render(<EventForm sedes={sedes} allowedSedeIds={['sede-1']} />);

    fireEvent.submit(screen.getByRole('button', { name: 'Crear evento' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('posterior al inicio');
  });
});

describe('EventForm · validación y conservación de datos', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    actions.create.mockResolvedValue({ error: null, success: null });
    actions.update.mockResolvedValue({ error: null, success: null });
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:portada-evento'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  });

  it('rechaza una portada mayor a 5 MB en línea antes de enviar y conserva el título', () => {
    render(<EventForm sedes={sedes} allowedSedeIds={['sede-1']} />);
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Encuentro de jóvenes' } });

    const file = new File(
      [new Uint8Array(MAX_IMAGE_BYTES + 1)],
      'grande.png',
      { type: 'image/png' },
    );
    const input = document.getElementById('event-cover') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });
    fireEvent.submit(screen.getByRole('button', { name: 'Crear evento' }).closest('form')!);

    expect(screen.getByRole('alert')).toHaveTextContent('La imagen no puede superar 5 MB.');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(actions.create).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Título')).toHaveValue('Encuentro de jóvenes');
  });

  it('conserva el título y la vista previa de la portada cuando la acción devuelve error', async () => {
    actions.create.mockResolvedValue({ error: 'El fin debe ser posterior al inicio.', success: null });
    render(<EventForm sedes={sedes} allowedSedeIds={['sede-1']} />);
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Encuentro de jóvenes' } });
    const input = document.getElementById('event-cover') as HTMLInputElement;
    fireEvent.change(input, {
      target: { files: [new File([new Uint8Array([1])], 'ok.png', { type: 'image/png' })] },
    });

    fireEvent.submit(screen.getByRole('button', { name: 'Crear evento' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('posterior al inicio');
    await waitFor(() => expect(actions.create).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText('Título')).toHaveValue('Encuentro de jóvenes');
    expect(screen.getByAltText('Vista previa de la portada')).toHaveAttribute(
      'src',
      'blob:portada-evento',
    );
  });
});
