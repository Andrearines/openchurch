import { fireEvent, render, screen } from '@testing-library/react';
import type { HTMLAttributes, ReactElement, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Direction = 'next' | 'prev';

interface VariantState {
  opacity?: number | number[];
  x?: number;
  transition?: { duration: number; ease?: string };
}

interface SlideVariants {
  enter: (custom: Direction) => VariantState;
  center: VariantState;
  exit: (custom: Direction) => VariantState;
}

const captured = vi.hoisted(() => ({
  reduce: false,
  presence: [] as Array<{ custom: unknown; mode: unknown; initial: unknown; key: unknown }>,
  slides: [] as Array<{
    custom: unknown;
    variants: unknown;
    initial: unknown;
    animate: unknown;
    exit: unknown;
  }>,
}));

vi.mock('motion/react', () => ({
  useReducedMotion: () => captured.reduce,
  AnimatePresence: ({ children, custom, mode, initial }: Record<string, unknown>) => {
    const element = children as ReactElement | null;
    captured.presence.push({ custom, mode, initial, key: element?.key ?? null });
    return <>{children as ReactNode}</>;
  },
  motion: {
    div: ({
      children,
      custom,
      variants,
      initial,
      animate,
      exit,
      ...domProps
    }: Record<string, unknown>) => {
      captured.slides.push({ custom, variants, initial, animate, exit });
      const variant = (variants as Record<string, unknown> | undefined)?.[String(initial)] as
        | ((direction: unknown) => VariantState)
        | VariantState
        | undefined;
      const state = typeof variant === 'function' ? variant(custom) : variant;
      const style =
        state && typeof state.x === 'number'
          ? { transform: `translateX(${state.x}px)` }
          : undefined;
      return (
        <div {...(domProps as HTMLAttributes<HTMLDivElement>)} style={style}>
          {children as ReactNode}
        </div>
      );
    },
  },
}));

import { ImageCarousel, type CarouselImage } from '../image-carousel';

const images: readonly CarouselImage[] = [
  { id: 'a', url: '/api/assets/site/a.png', alt: 'Primera diapositiva' },
  { id: 'b', url: '/api/assets/site/b.png', alt: 'Segunda diapositiva' },
  { id: 'c', url: '/api/assets/site/c.png', alt: 'Tercera diapositiva' },
];

function lastPresence() {
  const presence = captured.presence.at(-1);
  if (!presence) throw new Error('No se renderizó AnimatePresence');
  return presence;
}

function lastSlide() {
  const slide = captured.slides.at(-1);
  if (!slide) throw new Error('No se renderizó ninguna diapositiva');
  return slide;
}

function slideVariants(): SlideVariants {
  const slide = lastSlide();
  expect(slide.initial).toBe('enter');
  expect(slide.animate).toBe('center');
  expect(slide.exit).toBe('exit');
  return slide.variants as SlideVariants;
}

function activeSlide(): HTMLElement {
  const image = screen.getByRole('img');
  const slide = image.parentElement;
  if (!slide) throw new Error('La imagen activa no tiene diapositiva');
  return slide;
}

beforeEach(() => {
  captured.reduce = false;
  captured.presence = [];
  captured.slides = [];
});

describe('ImageCarousel dirección de la transición', () => {
  it('el x de enter/exit sigue la dirección y solo anima transform/opacity', () => {
    render(<ImageCarousel images={images} label="Carrusel direccional" />);

    const variants = slideVariants();
    expect(variants.enter('next').x).toBe(20);
    expect(variants.enter('prev').x).toBe(-20);
    expect(variants.exit('next').x).toBe(-20);
    expect(variants.exit('prev').x).toBe(20);
    expect(variants.center).toMatchObject({ opacity: 1, x: 0 });
    expect(variants.enter('next').transition?.duration).toBeGreaterThan(0);
    expect(variants.exit('next').transition?.duration).toBeGreaterThan(0);
    expect(Object.keys(variants.enter('next'))).toEqual(['opacity', 'x', 'transition']);
    expect(Object.keys(variants.exit('next'))).toEqual(['opacity', 'x', 'transition']);
  });

  it('propaga custom a AnimatePresence y a la diapositiva con la clave activa', () => {
    render(<ImageCarousel images={images} label="Carrusel direccional" />);

    expect(lastPresence()).toMatchObject({ custom: 'next', mode: 'wait', initial: false, key: 'a' });
    expect(lastSlide().custom).toBe('next');
    expect(screen.getByAltText('Primera diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/a.png',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    expect(lastPresence()).toMatchObject({ custom: 'next', key: 'b' });
    expect(lastSlide().custom).toBe('next');
    expect(screen.getByAltText('Segunda diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/b.png',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Diapositiva anterior' }));
    expect(lastPresence()).toMatchObject({ custom: 'prev', key: 'a' });
    expect(lastSlide().custom).toBe('prev');
    expect(screen.getByAltText('Primera diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/a.png',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    expect(lastPresence()).toMatchObject({ custom: 'next', key: 'b' });
    expect(lastSlide().custom).toBe('next');
    expect(screen.getByAltText('Segunda diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/b.png',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    expect(lastPresence()).toMatchObject({ custom: 'next', key: 'c' });
    expect(lastSlide().custom).toBe('next');

    fireEvent.click(screen.getByRole('button', { name: 'Diapositiva anterior' }));
    expect(lastPresence()).toMatchObject({ custom: 'prev', key: 'b' });
    expect(lastSlide().custom).toBe('prev');

    fireEvent.click(screen.getByRole('button', { name: 'Diapositiva anterior' }));
    expect(lastPresence()).toMatchObject({ custom: 'prev', key: 'a' });
    expect(lastSlide().custom).toBe('prev');
  });

  it('con reduced motion no hay x, la transición es instantánea y la diapositiva activa no se desplaza', () => {
    captured.reduce = true;
    render(<ImageCarousel images={images} label="Carrusel direccional" />);

    const variants = slideVariants();
    expect(variants.enter('next').x).toBeUndefined();
    expect(variants.enter('prev').x).toBeUndefined();
    expect(variants.exit('next').x).toBeUndefined();
    expect(variants.exit('prev').x).toBeUndefined();
    expect(variants.center.x).toBeUndefined();
    expect(variants.center.opacity).toBe(1);
    expect(variants.enter('next').transition?.duration).toBe(0);
    expect(variants.exit('next').transition?.duration).toBe(0);
    expect(activeSlide().style.transform).toBe('');

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    expect(screen.getByAltText('Segunda diapositiva')).toBeInTheDocument();
    expect(activeSlide().style.transform).toBe('');

    fireEvent.click(screen.getByRole('button', { name: 'Diapositiva anterior' }));
    expect(screen.getByAltText('Primera diapositiva')).toBeInTheDocument();
    expect(activeSlide().style.transform).toBe('');
  });
});
