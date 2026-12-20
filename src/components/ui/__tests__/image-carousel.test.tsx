import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ImageCarousel, type CarouselImage } from '../image-carousel';

const images: readonly CarouselImage[] = [
  { id: 'a', url: '/api/assets/site/a.png', alt: 'Primera diapositiva' },
  { id: 'b', url: '/api/assets/site/b.png', alt: 'Segunda diapositiva' },
  { id: 'c', url: '/api/assets/site/c.png', alt: 'Tercera diapositiva' },
];

function carousel() {
  return screen.getByRole('region', { name: 'Carrusel de pruebas' });
}

beforeEach(() => {
  vi.useRealTimers();
});

describe('ImageCarousel sin imágenes ni con una', () => {
  it('sin imágenes muestra un placeholder honesto sin controles', () => {
    render(<ImageCarousel images={[]} label="Imágenes del inicio" />);

    expect(screen.getByText('Sin imágenes todavía')).toBeVisible();
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Siguiente diapositiva' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Diapositiva anterior' })).toBeNull();
    expect(screen.queryByText(/de /)).toBeNull();
    expect(screen.queryByRole('region', { name: 'Carrusel de pruebas' })).toBeNull();
  });

  it('con una imagen la muestra estática sin controles de carrusel', () => {
    render(<ImageCarousel images={[images[0]]} label="Imagen única" />);

    expect(screen.getByAltText('Primera diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/a.png',
    );
    expect(screen.queryByRole('button', { name: 'Siguiente diapositiva' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Diapositiva anterior' })).toBeNull();
    expect(screen.queryByText('1 de 1')).toBeNull();
  });
});

describe('ImageCarousel con varias imágenes', () => {
  it('muestra la primera diapositiva, su alt y la posición', () => {
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    expect(carousel()).toHaveAttribute('aria-roledescription', 'carrusel');
    expect(screen.getByAltText('Primera diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/a.png',
    );
    expect(screen.getByText('1 de 3')).toBeVisible();
    expect(screen.getByText('Diapositiva 1 de 3', { exact: false })).toBeInTheDocument();
  });

  it('avanza con el botón siguiente, retrocede con el anterior y envuelve', () => {
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    expect(screen.getByAltText('Segunda diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/b.png',
    );
    expect(screen.getByText('2 de 3')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    expect(screen.getByAltText('Tercera diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/c.png',
    );
    expect(screen.getByText('3 de 3')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    expect(screen.getByAltText('Primera diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/a.png',
    );
    expect(screen.getByText('1 de 3')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Diapositiva anterior' }));
    expect(screen.getByAltText('Tercera diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/c.png',
    );
    expect(screen.getByText('3 de 3')).toBeVisible();
  });

  it('salta a la diapositiva indicada por cada indicador', () => {
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    fireEvent.click(screen.getByRole('button', { name: 'Ir a la diapositiva 3' }));
    expect(screen.getByAltText('Tercera diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/c.png',
    );
    expect(screen.getByText('3 de 3')).toBeVisible();
    expect(screen.getAllByRole('button', { name: 'Ir a la diapositiva 3' })).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Ir a la diapositiva 1' }));
    expect(screen.getByAltText('Primera diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/a.png',
    );
  });

  it('anuncia solo los cambios manuales, no el autoplay', () => {
    vi.useFakeTimers();
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    expect(screen.getByText('Diapositiva 1 de 3', { exact: false })).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByAltText('Segunda diapositiva')).toBeInTheDocument();
    expect(screen.getByText('Diapositiva 1 de 3', { exact: false })).toBeInTheDocument();
    expect(screen.queryByText('Diapositiva 2 de 3', { exact: false })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    expect(screen.getByText('Diapositiva 3 de 3', { exact: false })).toBeInTheDocument();

    vi.useRealTimers();
  });

  it('navega con las flechas del teclado solo cuando el foco está dentro', () => {
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    fireEvent.keyDown(carousel(), { key: 'ArrowRight' });
    expect(screen.getByAltText('Segunda diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/b.png',
    );

    fireEvent.keyDown(carousel(), { key: 'ArrowLeft' });
    expect(screen.getByAltText('Primera diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/a.png',
    );

    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    expect(screen.getByAltText('Primera diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/a.png',
    );
  });

  it('pausa el autoplay al entrar el ratón o el foco y lo reanuda al salir', () => {
    vi.useFakeTimers();
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    fireEvent.mouseEnter(carousel());
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByAltText('Primera diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/a.png',
    );

    fireEvent.mouseLeave(carousel());
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByAltText('Segunda diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/b.png',
    );

    fireEvent.focusIn(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByAltText('Segunda diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/b.png',
    );

    fireEvent.focusOut(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByAltText('Tercera diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/c.png',
    );

    vi.useRealTimers();
  });

  it('el control Pausa/Reanudar detiene y arranca el autoplay', () => {
    vi.useFakeTimers();
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    fireEvent.click(screen.getByRole('button', { name: 'Pausar carrusel' }));
    act(() => vi.advanceTimersByTime(10000));
    expect(screen.getByAltText('Primera diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/a.png',
    );
    expect(screen.getByRole('button', { name: 'Reproducir carrusel' })).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Reproducir carrusel' }));
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByAltText('Segunda diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/b.png',
    );

    vi.useRealTimers();
  });
});

describe('ImageCarousel teclado y anuncios', () => {
  it('cambia el anuncio de posición al navegar manualmente', () => {
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    expect(screen.getByText('Diapositiva 2 de 3', { exact: false })).toBeInTheDocument();
    expect(screen.getByText('2 de 3')).toBeVisible();

    fireEvent.keyDown(carousel(), { key: 'ArrowRight' });
    expect(screen.getByText('Diapositiva 3 de 3', { exact: false })).toBeInTheDocument();
  });

  it('el carrusel se anuncia como región con nombre', () => {
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    expect(carousel()).toHaveAttribute('aria-roledescription', 'carrusel');
    expect(carousel()).toHaveAttribute('aria-label', 'Carrusel de pruebas');
  });
});
