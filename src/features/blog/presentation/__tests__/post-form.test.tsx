import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_IMAGE_BYTES } from '@/lib/upload-limits';
import { makePost } from '../../__tests__/fixtures';
import { PostForm } from '../post-form';

const actions = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));

vi.mock('../../actions/post-actions', () => ({
  createPostAction: actions.create,
  updatePostAction: actions.update,
  INITIAL_POST_STATE: { error: null, success: null },
}));

describe('PostForm', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    actions.create.mockResolvedValue({ error: null, success: null });
    actions.update.mockResolvedValue({ error: null, success: null });
  });

  it('editor de nuevo con cuerpo en texto plano y sin registro público', () => {
    render(<PostForm />);

    expect(screen.getByLabelText('Título')).toBeVisible();
    expect(screen.getByLabelText('Cuerpo')).toHaveAttribute('name', 'body');
    expect(screen.getByText(/No se interpreta HTML/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Guardar borrador' })).toBeVisible();
    expect(screen.queryByText(/crear cuenta|registro/i)).toBeNull();
  });

  it('precarga los datos al editar y usa la acción de actualización', async () => {
    render(<PostForm post={makePost({ coverKey: 'posts/a.png' })} />);

    expect(screen.getByLabelText('Título')).toHaveValue('Artículo uno');
    expect(screen.getByLabelText('Cuerpo')).toHaveValue('Primer párrafo.\n\nSegundo párrafo.');
    expect(screen.getByAltText('Portada actual')).toHaveAttribute(
      'src',
      '/api/assets/posts/a.png',
    );

    fireEvent.submit(screen.getByRole('button', { name: 'Guardar cambios' }).closest('form')!);
    expect(actions.update).toHaveBeenCalled();
    expect(actions.create).not.toHaveBeenCalled();
  });
});

describe('PostForm · validación y conservación de datos', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    actions.create.mockResolvedValue({ error: null, success: null });
    actions.update.mockResolvedValue({ error: null, success: null });
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:portada-post'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  });

  it('rechaza una portada mayor a 5 MB en línea antes de enviar', () => {
    render(<PostForm />);
    const file = new File(
      [new Uint8Array(MAX_IMAGE_BYTES + 1)],
      'grande.png',
      { type: 'image/png' },
    );
    const input = document.getElementById('cover') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar borrador' }).closest('form')!);

    expect(screen.getByRole('alert')).toHaveTextContent('La imagen no puede superar 5 MB.');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(actions.create).not.toHaveBeenCalled();
  });

  it('conserva título, cuerpo y vista previa cuando la acción devuelve error', async () => {
    actions.create.mockResolvedValue({ error: 'El cuerpo es obligatorio.', success: null });
    render(<PostForm />);
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Artículo nuevo' } });
    fireEvent.change(screen.getByLabelText('Cuerpo'), { target: { value: 'Texto escrito' } });
    const input = document.getElementById('cover') as HTMLInputElement;
    fireEvent.change(input, {
      target: { files: [new File([new Uint8Array([1])], 'ok.png', { type: 'image/png' })] },
    });

    fireEvent.submit(screen.getByRole('button', { name: 'Guardar borrador' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('El cuerpo es obligatorio.');
    await waitFor(() => expect(actions.create).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText('Título')).toHaveValue('Artículo nuevo');
    expect(screen.getByLabelText('Cuerpo')).toHaveValue('Texto escrito');
    expect(screen.getByAltText('Vista previa de la portada')).toHaveAttribute(
      'src',
      'blob:portada-post',
    );
  });
});
