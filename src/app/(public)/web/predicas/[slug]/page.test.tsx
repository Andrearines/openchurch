import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePublishedSermon } from '@/features/sermons/__tests__/fixtures';

const useCase = vi.hoisted(() => ({ getPublishedSermon: vi.fn() }));
const navigation = vi.hoisted(() => ({ notFound: vi.fn() }));

vi.mock('@/features/sermons/application/get-published-sermon', () => ({
  getPublishedSermon: useCase.getPublishedSermon,
}));
vi.mock('next/navigation', () => ({ notFound: navigation.notFound }));

import WebPredicaPage from './page';

function params(slug: string): { params: Promise<{ slug: string }> } {
  return { params: Promise.resolve({ slug }) };
}

describe('WebPredicaPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    navigation.notFound.mockImplementation(() => {
      throw new Error('NOT_FOUND');
    });
  });

  it('renderiza el detalle con audio de RustFS y params async', async () => {
    useCase.getPublishedSermon.mockResolvedValue(makePublishedSermon());

    const { container } = render(await WebPredicaPage(params('predica-publicada')));

    expect(useCase.getPublishedSermon).toHaveBeenCalledWith('predica-publicada', null);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Prédica publicada');
    expect(container.querySelector('audio')).toHaveAttribute('preload', 'none');
  });

  it('da 404 para borradores o slugs inexistentes', async () => {
    useCase.getPublishedSermon.mockResolvedValue(null);

    await expect(WebPredicaPage(params('borrador'))).rejects.toThrow('NOT_FOUND');
    expect(navigation.notFound).toHaveBeenCalledTimes(1);
  });
});
