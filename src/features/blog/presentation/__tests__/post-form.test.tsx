import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
