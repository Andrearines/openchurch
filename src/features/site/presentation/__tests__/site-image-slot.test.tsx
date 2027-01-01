import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_IMAGE_BYTES } from '@/lib/upload-limits';
import type { SiteImage } from '../../domain/site-image';
import { SITE_IMAGE_SLOT_CATALOG } from '../../domain/site-image';
import { SiteImageSlot } from '../site-image-slot';

const actions = vi.hoisted(() => ({
  uploadSiteImageAction: vi.fn(),
  updateSiteImageAction: vi.fn(),
  reorderSiteImagesAction: vi.fn(),
  deleteSiteImageAction: vi.fn(),
}));

vi.mock('../../actions/site-image-actions', () => ({
  ...actions,
}));

const NOW = new Date('2026-12-19T10:00:00.000Z');
const hero = SITE_IMAGE_SLOT_CATALOG[0];

function image(id: string, position: number, alt: string): SiteImage {
  return {
    id,
    settingsId: 'church-1',
    sedeId: null,
    slot: 'hero',
    objectKey: `site/${id}.png`,
    mime: 'image/png',
    size: 8,
    alt,
    position,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

function submit(button: HTMLElement) {
  fireEvent.submit(button.closest('form')!);
}

describe('SiteImageSlot', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    for (const action of Object.values(actions)) {
      action.mockResolvedValue({ error: null, success: null });
    }
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:vista-previa'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  });

  it('envía un único archivo con su slot y alt y revoca la vista previa anterior', async () => {
    render(<SiteImageSlot slot={hero} images={[]} />);

    const input = screen.getByLabelText(/Imagen para Inicio/);
    fireEvent.change(input, {
      target: { files: [new File([new Uint8Array([1])], 'primera.png', { type: 'image/png' })] },
    });
    expect(screen.getByAltText('Vista previa para Inicio')).toHaveAttribute(
      'src',
      'blob:vista-previa',
    );
    fireEvent.change(input, {
      target: { files: [new File([new Uint8Array([2])], 'segunda.png', { type: 'image/png' })] },
    });
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:vista-previa');

    fireEvent.change(screen.getByLabelText('Descripción de la imagen para Inicio'), {
      target: { value: 'Comunidad reunida' },
    });
    submit(screen.getByRole('button', { name: 'Añadir imagen' }));
    await waitFor(() => expect(actions.uploadSiteImageAction).toHaveBeenCalledTimes(1));

    const formData = actions.uploadSiteImageAction.mock.calls[0][1] as FormData;
    expect(formData.get('slot')).toBe('hero');
    expect(formData.get('alt')).toBe('Comunidad reunida');
    expect(formData.getAll('image')).toHaveLength(1);
  });

  it('muestra el error junto al control sin anunciar un éxito falso', async () => {
    actions.uploadSiteImageAction.mockResolvedValue({
      error: 'La imagen no puede superar 5 MB.',
      success: null,
    });
    render(<SiteImageSlot slot={hero} images={[]} />);

    submit(screen.getByRole('button', { name: 'Añadir imagen' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('5 MB');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('edita el alt de una imagen concreta', async () => {
    render(<SiteImageSlot slot={hero} images={[image('img-1', 0, 'Descripción original')]} />);

    fireEvent.change(screen.getByLabelText('Descripción de la imagen 1'), {
      target: { value: 'Descripción nueva' },
    });
    submit(screen.getByRole('button', { name: 'Guardar descripción' }));

    await waitFor(() => expect(actions.updateSiteImageAction).toHaveBeenCalledTimes(1));
    const formData = actions.updateSiteImageAction.mock.calls[0][1] as FormData;
    expect(formData.get('imageId')).toBe('img-1');
    expect(formData.get('alt')).toBe('Descripción nueva');
  });

  it('reordena con controles de botón nativos y guarda el orden completo del slot', async () => {
    render(
      <SiteImageSlot
        slot={hero}
        images={[image('a', 0, 'Primera'), image('b', 1, 'Segunda')]}
      />,
    );

    const subirPrimera = screen.getByRole('button', { name: 'Subir Primera' });
    const bajarPrimera = screen.getByRole('button', { name: 'Bajar Primera' });
    const bajarSegunda = screen.getByRole('button', { name: 'Bajar Segunda' });
    expect(subirPrimera.tagName).toBe('BUTTON');
    expect(subirPrimera).toBeDisabled();
    expect(bajarSegunda).toBeDisabled();

    fireEvent.click(bajarPrimera);
    submit(screen.getByRole('button', { name: 'Guardar orden' }));

    await waitFor(() => expect(actions.reorderSiteImagesAction).toHaveBeenCalledTimes(1));
    const formData = actions.reorderSiteImagesAction.mock.calls[0][1] as FormData;
    expect(formData.get('slot')).toBe('hero');
    expect(formData.getAll('imageIds')).toEqual(['b', 'a']);
    expect(screen.getByRole('button', { name: 'Subir Primera' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Bajar Primera' })).toBeDisabled();
  });

  it('retira solo tras confirmación, mantiene el diálogo abierto hasta resolver y permite cancelar', async () => {
    let resolveDelete: ((value: unknown) => void) | undefined;
    actions.deleteSiteImageAction.mockImplementation(
      () => new Promise((resolve) => { resolveDelete = resolve; }),
    );
    render(<SiteImageSlot slot={hero} images={[image('img-1', 0, 'Foto a retirar')]} />);

    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retirar Foto a retirar' }));
    expect(screen.getByRole('dialog')).toBeVisible();
    expect(screen.getByText(/Retirar imagen/)).toBeVisible();
    expect(screen.getByText(/no se puede deshacer/)).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(actions.deleteSiteImageAction).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Retirar Foto a retirar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sí, retirar' }));

    await waitFor(() => expect(actions.deleteSiteImageAction).toHaveBeenCalledTimes(1));
    const formData = actions.deleteSiteImageAction.mock.calls[0][1] as FormData;
    expect(formData.get('imageId')).toBe('img-1');

    expect(screen.getByRole('dialog')).toBeVisible();
    const processing = await screen.findByRole('button', { name: 'Procesando…' });
    expect(processing).toBeDisabled();
    expect(processing).toHaveAttribute('aria-busy', 'true');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeVisible();

    const overlay = screen.getByRole('dialog').parentElement?.querySelector('[aria-hidden="true"]');
    expect(overlay).not.toBeNull();
    fireEvent.click(overlay as Element);
    expect(screen.getByRole('dialog')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar diálogo' }));
    expect(screen.getByRole('dialog')).toBeVisible();

    const cancel = screen.getByRole('button', { name: 'Cancelar' });
    expect(cancel).toBeDisabled();
    fireEvent.click(cancel);
    expect(screen.getByRole('dialog')).toBeVisible();
    expect(actions.deleteSiteImageAction).toHaveBeenCalledTimes(1);

    resolveDelete?.({ error: null, success: 'Imagen retirada.' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('status')).toHaveTextContent('Imagen retirada.');
  });

  it('muestra el estado vacío sin controles de orden', () => {
    render(<SiteImageSlot slot={hero} images={[]} />);

    expect(screen.getByText(/Todavía no hay imágenes en esta galería/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Guardar orden' })).toBeNull();
  });

  it('muestra la nota de respaldo global cuando la galería de sede está vacía', () => {
    const note = 'Esta galería no tiene imágenes propias; se muestran las imágenes globales como respaldo.';
    render(<SiteImageSlot slot={hero} images={[]} emptyNote={note} />);

    expect(screen.getByText(/Todavía no hay imágenes en esta galería/)).toBeVisible();
    expect(screen.getByText(note)).toBeVisible();
  });
});

describe('SiteImageSlot · validación y conservación', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    for (const action of Object.values(actions)) {
      action.mockResolvedValue({ error: null, success: null });
    }
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:vista-previa'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  });

  it('rechaza en línea una imagen mayor a 5 MB sin enviar la acción', () => {
    render(<SiteImageSlot slot={hero} images={[]} />);
    const input = screen.getByLabelText(/Imagen para Inicio/);
    fireEvent.change(input, {
      target: {
        files: [
          new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], 'grande.png', { type: 'image/png' }),
        ],
      },
    });
    submit(screen.getByRole('button', { name: 'Añadir imagen' }));

    expect(screen.getByRole('alert')).toHaveTextContent('La imagen no puede superar 5 MB.');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(actions.uploadSiteImageAction).not.toHaveBeenCalled();
  });

  it('conserva el alt escrito y la vista previa cuando la acción devuelve error', async () => {
    actions.uploadSiteImageAction.mockResolvedValue({
      error: 'No se pudo subir la imagen.',
      success: null,
    });
    render(<SiteImageSlot slot={hero} images={[]} />);
    const input = screen.getByLabelText(/Imagen para Inicio/);
    fireEvent.change(input, {
      target: { files: [new File([new Uint8Array([1])], 'ok.png', { type: 'image/png' })] },
    });
    fireEvent.change(screen.getByLabelText('Descripción de la imagen para Inicio'), {
      target: { value: 'Comunidad reunida' },
    });
    submit(screen.getByRole('button', { name: 'Añadir imagen' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo subir la imagen.');
    expect(screen.getByLabelText('Descripción de la imagen para Inicio')).toHaveValue(
      'Comunidad reunida',
    );
    expect(screen.getByAltText('Vista previa para Inicio')).toHaveAttribute(
      'src',
      'blob:vista-previa',
    );
  });
});
