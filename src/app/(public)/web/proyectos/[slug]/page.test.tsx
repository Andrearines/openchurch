import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeItem, makeProject } from '@/features/projects/__tests__/fixtures';

const useCase = vi.hoisted(() => ({ getPublicProject: vi.fn() }));
const navigation = vi.hoisted(() => ({ notFound: vi.fn() }));

vi.mock('@/features/projects/application/get-public-project', () => ({
  getPublicProject: useCase.getPublicProject,
}));
vi.mock('next/navigation', () => ({ notFound: navigation.notFound }));

import WebProyectoPage from './page';

function params(slug: string): { params: Promise<{ slug: string }> } {
  return { params: Promise.resolve({ slug }) };
}

describe('WebProyectoPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useCase.getPublicProject.mockResolvedValue({
      project: makeProject({
        checklistItems: [makeItem({ done: true }), makeItem({ id: 'i2' })],
      }),
      currency: 'USD',
    });
    navigation.notFound.mockImplementation(() => {
      throw new Error('NOT_FOUND');
    });
  });

  it('muestra detalle con avance desde checklist y ofrendas sin pasarela', async () => {
    const { container } = render(await WebProyectoPage(params('proyecto-uno')));

    expect(useCase.getPublicProject).toHaveBeenCalledWith('proyecto-uno', null);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Proyecto uno');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');
    expect(screen.getByRole('link', { name: 'Ofrendar' })).toHaveAttribute(
      'href',
      '/web/ofrendar',
    );
    expect(container.textContent).not.toMatch(/stripe|paypal/i);
  });

  it('da 404 para un slug inexistente', async () => {
    useCase.getPublicProject.mockResolvedValue(null);

    await expect(WebProyectoPage(params('no-existe'))).rejects.toThrow('NOT_FOUND');
    expect(navigation.notFound).toHaveBeenCalledTimes(1);
  });
});
