import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePublishedPost } from '@/features/blog/__tests__/fixtures';

const useCase = vi.hoisted(() => ({ getPublishedPost: vi.fn() }));
const navigation = vi.hoisted(() => ({ notFound: vi.fn() }));

vi.mock('@/features/blog/application/get-published-post', () => ({
  getPublishedPost: useCase.getPublishedPost,
}));
vi.mock('next/navigation', () => ({ notFound: navigation.notFound }));

import WebBlogPostPage from './page';

function params(slug: string): { params: Promise<{ slug: string }> } {
  return { params: Promise.resolve({ slug }) };
}

describe('WebBlogPostPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    navigation.notFound.mockImplementation(() => {
      throw new Error('NOT_FOUND');
    });
  });

  it('renderiza el detalle publicado con params async', async () => {
    useCase.getPublishedPost.mockResolvedValue(makePublishedPost());

    render(await WebBlogPostPage(params('articulo-publicado')));

    expect(useCase.getPublishedPost).toHaveBeenCalledWith('articulo-publicado', null);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Artículo publicado');
    expect(screen.getByRole('link', { name: 'Volver al blog' })).toHaveAttribute(
      'href',
      '/web/blog',
    );
  });

  it('da 404 para borradores o slugs inexistentes', async () => {
    useCase.getPublishedPost.mockResolvedValue(null);

    await expect(WebBlogPostPage(params('borrador'))).rejects.toThrow('NOT_FOUND');
    expect(navigation.notFound).toHaveBeenCalledTimes(1);
  });
});
