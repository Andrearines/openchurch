import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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

async function expectActiveSlide(alt: string, src: string) {
  await waitFor(() => {
    const rendered = screen.queryAllByRole('img');
    expect(rendered).toHaveLength(1);
    expect(rendered[0]).toHaveAttribute('alt', alt);
    expect(rendered[0]).toHaveAttribute('src', src);
  });

  const slide = screen.getByAltText(alt).parentElement;
  expect(slide).not.toBeNull();
  expect(slide?.style.transform ?? '').not.toMatch(/translate|matrix/);
  return slide as HTMLElement;
}

function region() {
  return screen.getByRole('region', { name: 'Carrusel reducido' });
}

function expectPosition(position: number, total: number) {
  const positionLabel = screen.getByText(`${position} de ${total}`);
  expect(positionLabel).toBeInTheDocument();
  expect(positionLabel).toHaveClass('sr-only');
}

beforeEach(() => {
  captured.reduce = true;
  vi.useRealTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('ImageCarousel con prefers-reduced-motion', () => {
  it('no inicia autoplay ni avanza solo con el temporizador', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    render(<ImageCarousel images={images} label="Carrusel reducido" />);

    expect(screen.getByAltText('Primera diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/a.png',
    );
    expectPosition(1, 3);
    expect(region().querySelector('.bottom-0')).toBeNull();
    expect(screen.queryAllByRole('button', { name: /Ir a la diapositiva/ })).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Pausar carrusel' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reproducir carrusel' })).toBeNull();

    act(() => vi.advanceTimersByTime(15000));
    expectPosition(1, 3);
    act(() => vi.advanceTimersByTime(45000));
    vi.useRealTimers();
    await expectActiveSlide('Primera diapositiva', '/api/assets/site/a.png');
    expectPosition(1, 3);
  });

  it('permite navegar manualmente con flechas y teclado', async () => {
    render(<ImageCarousel images={images} label="Carrusel reducido" />);

    expect(screen.queryAllByRole('button', { name: /Ir a la diapositiva/ })).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    await expectActiveSlide('Segunda diapositiva', '/api/assets/site/b.png');
    expectPosition(2, 3);

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    await expectActiveSlide('Tercera diapositiva', '/api/assets/site/c.png');
    expectPosition(3, 3);

    fireEvent.keyDown(region(), { key: 'ArrowLeft' });
    await expectActiveSlide('Segunda diapositiva', '/api/assets/site/b.png');
    expectPosition(2, 3);
  });

  it('no aplica desplazamiento direccional (transform) a la diapositiva activa tras cada navegación', async () => {
    render(<ImageCarousel images={images} label="Carrusel reducido" />);

    await expectActiveSlide('Primera diapositiva', '/api/assets/site/a.png');

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    await expectActiveSlide('Segunda diapositiva', '/api/assets/site/b.png');

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    await expectActiveSlide('Tercera diapositiva', '/api/assets/site/c.png');

    fireEvent.click(screen.getByRole('button', { name: 'Diapositiva anterior' }));
    await expectActiveSlide('Segunda diapositiva', '/api/assets/site/b.png');
  });
});
