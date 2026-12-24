import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSermon } from '../../__tests__/fixtures';
import { SermonForm } from '../sermon-form';
import { SermonsPanel } from '../sermons-panel';

const actions = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
const pushMock = vi.fn();

vi.mock('../../actions/sermon-actions', () => ({
  createSermonAction: actions.create,
  updateSermonAction: actions.update,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => '/admin/predicas',
}));

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

describe('componentes de prédicas', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    pushMock.mockClear();
    actions.create.mockResolvedValue({ error: null, success: null });
    actions.update.mockResolvedValue({ error: null, success: null });
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ key: 'sermons/nuevo.mp3', mime: 'audio/mpeg', size: 2048 }),
    });
  });

  it('el listado usa PageHeader, filtros, tabla y botón de editar con icono', () => {
    render(
      <SermonsPanel
        sermons={[makeSermon({ title: 'Prédica uno', speaker: 'Ana Pérez', passage: 'Juan 3:16' })]}
        scopeLabel="Sede A"
        canEdit
      />,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Prédicas' })).toBeVisible();
    expect(screen.getByText('Prédica uno')).toBeVisible();
    expect(screen.getByText(/Ana Pérez/)).toBeVisible();
    expect(screen.getByText(/Juan 3:16/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Escuchar audio' })).toHaveAttribute(
      'href',
      '/api/assets/sermons/audio.mp3',
    );
    expect(screen.getByRole('button', { name: 'Editar' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Nueva prédica' })).toHaveAttribute(
      'href',
      '/admin/predicas/nuevo',
    );
    expect(screen.getByText(/Ámbito: Sede A/)).toBeVisible();
  });

  it('filtra por estado sin perder filas', () => {
    render(
      <SermonsPanel
        sermons={[
          makeSermon({ title: 'Borrador de A', status: 'draft' }),
          makeSermon({ id: 'sermon-2', title: 'Publicada de A', status: 'published' }),
        ]}
        scopeLabel="Global"
        canEdit
      />,
    );

    expect(screen.getAllByRole('row')).toHaveLength(3);
    fireEvent.click(screen.getByText('Publicadas').closest('a')!);
    expect(screen.getAllByRole('row')).toHaveLength(2);
    expect(screen.getByText('Publicada de A')).toBeVisible();
    expect(screen.queryByText('Borrador de A')).toBeNull();
  });

  it('oculta acciones y crea para quien no puede editar, y muestra vacío honesto', () => {
    render(<SermonsPanel sermons={[]} scopeLabel="Global" canEdit={false} />);

    expect(screen.getByRole('heading', { name: 'Sin prédicas en este ámbito' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Nueva prédica' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
  });

  it('el formulario sube el audio por la API y guarda la clave', async () => {
    render(<SermonForm />);

    const audioInput = document.getElementById('sermon-audio') as HTMLInputElement;
    const file = new File([new Uint8Array([73, 68, 51])], 'predica.mp3', { type: 'audio/mpeg' });
    fireEvent.change(audioInput, { target: { files: [file] } });

    expect(await screen.findByText('Audio listo para guardar.')).toBeVisible();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/uploads/audio',
      expect.objectContaining({ method: 'POST' }),
    );
    expect((document.querySelector('input[name="audioKey"]') as HTMLInputElement).value).toBe(
      'sermons/nuevo.mp3',
    );
    expect(screen.getByRole('button', { name: 'Guardar borrador' })).toBeEnabled();
  });

  it('muestra el error de subida y mantiene el botón deshabilitado', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      json: async () => ({ error: 'Formato de audio no reconocido.' }),
    });
    render(<SermonForm />);

    const audioInput = document.getElementById('sermon-audio') as HTMLInputElement;
    fireEvent.change(audioInput, {
      target: { files: [new File([new Uint8Array([1])], 'virus.mp3', { type: 'audio/mpeg' })] },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent('Formato de audio no reconocido');
    expect(screen.getByRole('button', { name: 'Guardar borrador' })).toBeDisabled();
  });
});
