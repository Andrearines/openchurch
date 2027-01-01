import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_IMAGE_BYTES } from '@/lib/upload-limits';
import { makeSermon } from '../../__tests__/fixtures';
import { SermonForm } from '../sermon-form';
import { SermonsPanel } from '../sermons-panel';

const actions = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), delete: vi.fn() }));
const pushMock = vi.fn();

vi.mock('../../actions/sermon-actions', () => ({
  createSermonAction: actions.create,
  updateSermonAction: actions.update,
  deleteSermonAction: actions.delete,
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
    actions.delete.mockResolvedValue({ error: null, success: 'Prédica eliminada.' });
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
    expect(screen.queryByRole('button', { name: 'Eliminar' })).toBeNull();
  });

  it('ofrece Eliminar por fila con el nombre en la confirmación y cancelar no muta', () => {
    render(
      <SermonsPanel
        sermons={[
          makeSermon({ id: 'sermon-1', title: 'Prédica de portada' }),
          makeSermon({ id: 'sermon-2', title: 'Prédica secundaria' }),
        ]}
        scopeLabel="Sede A"
        canEdit
      />,
    );

    expect(screen.getAllByRole('button', { name: 'Eliminar' })).toHaveLength(2);
    fireEvent.click(screen.getAllByRole('button', { name: 'Eliminar' })[0]);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Eliminar prédica');
    expect(dialog).toHaveTextContent('«Prédica de portada»');

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(actions.delete).not.toHaveBeenCalled();
    expect(screen.getByText('Prédica de portada')).toBeVisible();
    expect(screen.getByText('Prédica secundaria')).toBeVisible();
  });

  it('muestra pending, no borra de forma optimista y retira la fila al confirmar el éxito', async () => {
    let resolveAction!: (value: { error: string | null; success: string | null }) => void;
    actions.delete.mockReturnValue(
      new Promise((resolve) => {
        resolveAction = resolve;
      }),
    );

    render(
      <SermonsPanel
        sermons={[
          makeSermon({ id: 'sermon-1', title: 'Prédica a eliminar' }),
          makeSermon({ id: 'sermon-2', title: 'Prédica que perdura' }),
        ]}
        scopeLabel="Sede A"
        canEdit
      />,
    );

    fireEvent.click(screen.getAllByRole('button', { name: 'Eliminar' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar prédica' }));

    expect(await screen.findByRole('button', { name: 'Procesando…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Prédica a eliminar')).toBeVisible();

    await act(async () => {
      resolveAction({ error: null, success: 'Prédica eliminada.' });
    });

    expect(await screen.findByRole('status')).toHaveTextContent('Prédica eliminada.');
    expect(screen.queryByText('Prédica a eliminar')).toBeNull();
    expect(screen.getByText('Prédica que perdura')).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(actions.delete).toHaveBeenCalledTimes(1);
    const [, formData] = actions.delete.mock.calls[0] as [unknown, FormData];
    expect(formData.get('sermonId')).toBe('sermon-1');
  });

  it('muestra el error en línea con foco, cierra el diálogo y conserva las filas', async () => {
    actions.delete.mockResolvedValue({
      error: 'No se pudo eliminar la prédica. Inténtalo de nuevo.',
      success: null,
    });

    render(
      <SermonsPanel
        sermons={[makeSermon({ id: 'sermon-1', title: 'Prédica persistente' })]}
        scopeLabel="Sede A"
        canEdit
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar prédica' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No se pudo eliminar la prédica. Inténtalo de nuevo.');
    await waitFor(() => expect(alert).toHaveFocus());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByText('Prédica persistente')).toBeVisible();
  });

  it('un rechazo de la acción muestra error genérico sin retirar la fila', async () => {
    actions.delete.mockRejectedValue(new Error('fallo de red'));

    render(
      <SermonsPanel
        sermons={[makeSermon({ id: 'sermon-1', title: 'Prédica persistente' })]}
        scopeLabel="Sede A"
        canEdit
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar prédica' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No se pudo eliminar la prédica. Inténtalo de nuevo.');
    expect(alert).not.toHaveTextContent('fallo de red');
    expect(screen.getByText('Prédica persistente')).toBeVisible();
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

describe('SermonForm · audio sin límite y validación de portada', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    actions.create.mockResolvedValue({ error: null, success: null });
    actions.update.mockResolvedValue({ error: null, success: null });
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ key: 'sermons/nuevo.mp3', mime: 'audio/mpeg', size: 2048 }),
    });
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:portada-predica'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  });

  it('rechaza una portada mayor a 5 MB en línea sin enviar la acción', () => {
    render(<SermonForm />);
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Predica nueva' } });
    const input = document.getElementById('sermon-cover') as HTMLInputElement;
    fireEvent.change(input, {
      target: {
        files: [
          new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], 'grande.png', { type: 'image/png' }),
        ],
      },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar borrador' }).closest('form')!);

    expect(screen.getByRole('alert')).toHaveTextContent('La imagen no puede superar 5 MB.');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(actions.create).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Título')).toHaveValue('Predica nueva');
  });

  it('rechaza antes de subir un audio vacío o con formato no permitido', async () => {
    render(<SermonForm />);
    const audioInput = document.getElementById('sermon-audio') as HTMLInputElement;

    fireEvent.change(audioInput, {
      target: { files: [new File([], 'vacio.mp3', { type: 'audio/mpeg' })] },
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('vacío');
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.change(audioInput, {
      target: { files: [new File([new Uint8Array([1])], 'video.mp4', { type: 'video/mp4' })] },
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('Formato de audio no reconocido');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('acepta y sube un audio de más de 100 MB sin límite artificial', async () => {
    render(<SermonForm />);
    const audioInput = document.getElementById('sermon-audio') as HTMLInputElement;
    const file = new File([new Uint8Array([73, 68, 51])], 'predica-larga.mp3', {
      type: 'audio/mpeg',
    });
    Object.defineProperty(file, 'size', { value: 500 * 1024 * 1024 });
    fireEvent.change(audioInput, { target: { files: [file] } });

    expect(await screen.findByText('Audio listo para guardar.')).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = (fetchMock.mock.calls[0][1] as RequestInit).body as FormData;
    expect((body.get('audio') as File).size).toBe(500 * 1024 * 1024);
  });

  it('muestra un error comprensible si el servidor responde 413 sin JSON', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 413,
      json: async () => {
        throw new SyntaxError('Unexpected token < in JSON');
      },
    });
    render(<SermonForm />);
    const audioInput = document.getElementById('sermon-audio') as HTMLInputElement;
    fireEvent.change(audioInput, {
      target: {
        files: [new File([new Uint8Array([73, 68, 51])], 'predica.mp3', { type: 'audio/mpeg' })],
      },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El audio es demasiado grande para el servidor.',
    );
    expect(screen.getByRole('button', { name: 'Guardar borrador' })).toBeDisabled();
  });

  it('conserva título, audio cargado y vista previa de portada cuando guardar devuelve error', async () => {
    actions.create.mockResolvedValue({ error: 'El pasaje bíblico es obligatorio.', success: null });
    render(<SermonForm />);
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Predica nueva' } });
    const audioInput = document.getElementById('sermon-audio') as HTMLInputElement;
    fireEvent.change(audioInput, {
      target: {
        files: [new File([new Uint8Array([73, 68, 51])], 'predica.mp3', { type: 'audio/mpeg' })],
      },
    });
    await screen.findByText('Audio listo para guardar.');
    const coverInput = document.getElementById('sermon-cover') as HTMLInputElement;
    fireEvent.change(coverInput, {
      target: { files: [new File([new Uint8Array([1])], 'ok.png', { type: 'image/png' })] },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar borrador' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('pasaje bíblico es obligatorio');
    expect(screen.getByLabelText('Título')).toHaveValue('Predica nueva');
    expect((document.querySelector('input[name="audioKey"]') as HTMLInputElement).value).toBe(
      'sermons/nuevo.mp3',
    );
    expect(screen.getByAltText('Vista previa de la portada')).toHaveAttribute(
      'src',
      'blob:portada-predica',
    );
  });
});
