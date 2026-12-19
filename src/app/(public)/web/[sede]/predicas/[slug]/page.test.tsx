import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePublishedSermon } from '@/features/sermons/__tests__/fixtures';

const useCase = vi.hoisted(() => ({ getPublishedSermonForSedeSlug: vi.fn() }));
const navigation = vi.hoisted(() => ({ notFound: vi.fn() }));

vi.mock('@/features/sermons/application/get-published-sermon', () => ({
  getPublishedSermonForSedeSlug: useCase.getPublishedSermonForSedeSlug,
}));
vi.mock('next/navigation', () => ({ notFound: navigation.notFound }));

import WebSedePredicaPage from './page';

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

describe('WebSedePredicaPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    navigation.notFound.mockImplementation(() => {
      throw new Error('NOT_FOUND');
    });
  });

  it('muestra el detalle del audio de esa sede', async () => {
    useCase.getPublishedSermonForSedeSlug.mockResolvedValue({
      sede,
      sermon: makePublishedSermon({ sedeId: 'sede-1' }),
    });

    const { container } = render(await WebSedePredicaPage(params('templo', 'predica-publicada')));

    expect(useCase.getPublishedSermonForSedeSlug).toHaveBeenCalledWith(
      'templo',
      'predica-publicada',
    );
    expect(container.querySelector('audio')).toHaveAttribute('src', '/api/assets/sermons/audio.mp3');
    expect(screen.getByRole('link', { name: 'Volver a las prédicas' })).toHaveAttribute(
      'href',
      '/web/templo/predicas',
    );
  });

  it('da 404 si la sede o la prédica no existen', async () => {
    useCase.getPublishedSermonForSedeSlug.mockResolvedValue(null);

    await expect(WebSedePredicaPage(params('templo', 'otra'))).rejects.toThrow('NOT_FOUND');
  });
});
