import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
