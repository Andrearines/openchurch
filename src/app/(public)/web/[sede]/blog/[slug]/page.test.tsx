import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePublishedPost } from '@/features/blog/__tests__/fixtures';

const useCase = vi.hoisted(() => ({ getPublishedPostForSedeSlug: vi.fn() }));
const navigation = vi.hoisted(() => ({ notFound: vi.fn() }));

vi.mock('@/features/blog/application/get-published-post', () => ({
  getPublishedPostForSedeSlug: useCase.getPublishedPostForSedeSlug,
}));
vi.mock('next/navigation', () => ({ notFound: navigation.notFound }));

import WebSedeBlogPostPage from './page';

function params(sede: string, slug: string) {
  return { params: Promise.resolve({ sede, slug }) };
}

const sede = {
  id: 'sede-1',
  name: 'Templo',
  slug: 'templo',
  location: null,
  city: null,
  address: null,
  pastorName: 'Ana',
  pastorEmail: 'ana@gracia.org',
  logoKey: null,
};

describe('WebSedeBlogPostPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    navigation.notFound.mockImplementation(() => {
      throw new Error('NOT_FOUND');
    });
  });

  it('muestra el detalle del artículo de esa sede', async () => {
    useCase.getPublishedPostForSedeSlug.mockResolvedValue({
      sede,
      post: makePublishedPost({ sedeId: 'sede-1' }),
    });

    render(await WebSedeBlogPostPage(params('templo', 'articulo-publicado')));

    expect(useCase.getPublishedPostForSedeSlug).toHaveBeenCalledWith(
      'templo',
      'articulo-publicado',
    );
    expect(screen.getByRole('link', { name: 'Volver al blog' })).toHaveAttribute(
      'href',
      '/web/templo/blog',
    );
  });

  it('da 404 si la sede o el artículo no existen', async () => {
    useCase.getPublishedPostForSedeSlug.mockResolvedValue(null);

    await expect(WebSedeBlogPostPage(params('templo', 'otro'))).rejects.toThrow('NOT_FOUND');
  });
});
