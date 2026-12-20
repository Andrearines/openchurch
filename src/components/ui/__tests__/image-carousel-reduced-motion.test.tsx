import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const captured = vi.hoisted(() => ({
  reduce: true as boolean,
}));

vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  return {
    ...actual,
    useReducedMotion: () => captured.reduce,
  };
});

import { ImageCarousel, type CarouselImage } from '../image-carousel';

const images: readonly CarouselImage[] = [
  { id: 'a', url: '/api/assets/site/a.png', alt: 'Primera diapositiva' },
  { id: 'b', url: '/api/assets/site/b.png', alt: 'Segunda diapositiva' },
  { id: 'c', url: '/api/assets/site/c.png', alt: 'Tercera diapositiva' },
];

beforeEach(() => {
  captured.reduce = true;
  vi.useRealTimers();
});

describe('ImageCarousel con prefers-reduced-motion', () => {
  it('no inicia autoplay ni avanza solo con el temporizador', () => {
    vi.useFakeTimers();
    render(<ImageCarousel images={images} label="Carrusel reducido" />);

    expect(screen.getByAltText('Primera diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/a.png',
    );
    expect(screen.getByText('1 de 3')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Pausar carrusel' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reproducir carrusel' })).toBeNull();

    act(() => vi.advanceTimersByTime(15000));
    expect(screen.getByAltText('Primera diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/a.png',
    );
    expect(screen.getByText('1 de 3')).toBeVisible();

    vi.useRealTimers();
  });

  it('permite navegar manualmente con botones, indicadores y teclado', () => {
    render(<ImageCarousel images={images} label="Carrusel reducido" />);

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    expect(screen.getByAltText('Segunda diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/b.png',
    );
    expect(screen.getByText('2 de 3')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Ir a la diapositiva 3' }));
    expect(screen.getByAltText('Tercera diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/c.png',
    );
    expect(screen.getByText('3 de 3')).toBeVisible();

    fireEvent.keyDown(screen.getByRole('region', { name: 'Carrusel reducido' }), {
      key: 'ArrowLeft',
    });
    expect(screen.getByAltText('Segunda diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/b.png',
    );
  });

  it('no aplica desplazamiento direccional (transform) a las diapositivas', () => {
    render(<ImageCarousel images={images} label="Carrusel reducido" />);

    const region = screen.getByRole('region', { name: 'Carrusel reducido' });
    const slides = Array.from(region.querySelectorAll('div > img')).map(
      (img) => img.parentElement,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));

    for (const slide of slides) {
      expect(slide?.style.transform).toBe('');
    }
  });
});
