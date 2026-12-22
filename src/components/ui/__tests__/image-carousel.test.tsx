import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ImageCarousel, type CarouselImage } from '../image-carousel';

const images: readonly CarouselImage[] = [
  { id: 'a', url: '/api/assets/site/a.png', alt: 'Primera diapositiva' },
  { id: 'b', url: '/api/assets/site/b.png', alt: 'Segunda diapositiva' },
  { id: 'c', url: '/api/assets/site/c.png', alt: 'Tercera diapositiva' },
];

function carousel() {
  return screen.getByRole('region', { name: 'Carrusel de pruebas' });
}

async function expectActiveImage(alt: string, src: string) {
  await waitFor(() => {
    const rendered = screen.queryAllByRole('img');
    expect(rendered).toHaveLength(1);
    expect(rendered[0]).toHaveAttribute('alt', alt);
    expect(rendered[0]).toHaveAttribute('src', src);
  });
}

function expectPosition(position: number, total: number) {
  expect(screen.getByText(`${position} de ${total}`)).toBeVisible();
}

beforeEach(() => {
  vi.useRealTimers();
});

afterEach(() => {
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
  it('muestra la primera diapositiva, su alt y la posición', async () => {
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    expect(carousel()).toHaveAttribute('aria-roledescription', 'carrusel');
    await expectActiveImage('Primera diapositiva', '/api/assets/site/a.png');
    expectPosition(1, 3);
    expect(screen.getByText('Diapositiva 1 de 3', { exact: false })).toBeInTheDocument();
  });

  it('avanza con el botón siguiente, retrocede con el anterior y envuelve', async () => {
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    await expectActiveImage('Segunda diapositiva', '/api/assets/site/b.png');
    expectPosition(2, 3);

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    await expectActiveImage('Tercera diapositiva', '/api/assets/site/c.png');
    expectPosition(3, 3);

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    await expectActiveImage('Primera diapositiva', '/api/assets/site/a.png');
    expectPosition(1, 3);

    fireEvent.click(screen.getByRole('button', { name: 'Diapositiva anterior' }));
    await expectActiveImage('Tercera diapositiva', '/api/assets/site/c.png');
    expectPosition(3, 3);
  });

  it('salta a la diapositiva indicada por cada indicador', async () => {
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    fireEvent.click(screen.getByRole('button', { name: 'Ir a la diapositiva 3' }));
    await expectActiveImage('Tercera diapositiva', '/api/assets/site/c.png');
    expectPosition(3, 3);
    expect(screen.getAllByRole('button', { name: 'Ir a la diapositiva 3' })).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Ir a la diapositiva 1' }));
    await expectActiveImage('Primera diapositiva', '/api/assets/site/a.png');
    expectPosition(1, 3);
  });

  it('anuncia solo los cambios manuales, no el autoplay', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    expect(screen.getByText('Diapositiva 1 de 3', { exact: false })).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(5000));
    vi.useRealTimers();
    await expectActiveImage('Segunda diapositiva', '/api/assets/site/b.png');
    expectPosition(2, 3);
    expect(screen.getByText('Diapositiva 1 de 3', { exact: false })).toBeInTheDocument();
    expect(screen.queryByText('Diapositiva 2 de 3', { exact: false })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    await expectActiveImage('Tercera diapositiva', '/api/assets/site/c.png');
    expect(screen.getByText('Diapositiva 3 de 3', { exact: false })).toBeInTheDocument();
  });

  it('navega con las flechas del teclado solo cuando el foco está dentro', async () => {
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    fireEvent.keyDown(carousel(), { key: 'ArrowRight' });
    await expectActiveImage('Segunda diapositiva', '/api/assets/site/b.png');

    fireEvent.keyDown(carousel(), { key: 'ArrowLeft' });
    await expectActiveImage('Primera diapositiva', '/api/assets/site/a.png');

    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    await expectActiveImage('Primera diapositiva', '/api/assets/site/a.png');
  });

  it('pausa el autoplay al entrar el ratón o el foco y lo reanuda al salir', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    fireEvent.mouseEnter(carousel());
    act(() => vi.advanceTimersByTime(5000));
    expectPosition(1, 3);

    fireEvent.mouseLeave(carousel());
    act(() => vi.advanceTimersByTime(5000));
    expectPosition(2, 3);

    fireEvent.focusIn(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    act(() => vi.advanceTimersByTime(5000));
    expectPosition(2, 3);

    fireEvent.focusOut(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    act(() => vi.advanceTimersByTime(5000));
    expectPosition(3, 3);

    vi.useRealTimers();
    await expectActiveImage('Tercera diapositiva', '/api/assets/site/c.png');
  });

  it('el control Pausa/Reanudar detiene y arranca el autoplay', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    fireEvent.click(screen.getByRole('button', { name: 'Pausar carrusel' }));
    act(() => vi.advanceTimersByTime(10000));
    expectPosition(1, 3);
    expect(screen.getByRole('button', { name: 'Reproducir carrusel' })).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Reproducir carrusel' }));
    act(() => vi.advanceTimersByTime(5000));
    expectPosition(2, 3);

    vi.useRealTimers();
    await expectActiveImage('Segunda diapositiva', '/api/assets/site/b.png');
  });
});

describe('ImageCarousel teclado y anuncios', () => {
  it('cambia el anuncio de posición al navegar manualmente', async () => {
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    await expectActiveImage('Segunda diapositiva', '/api/assets/site/b.png');
    expect(screen.getByText('Diapositiva 2 de 3', { exact: false })).toBeInTheDocument();
    expectPosition(2, 3);

    fireEvent.keyDown(carousel(), { key: 'ArrowRight' });
    await expectActiveImage('Tercera diapositiva', '/api/assets/site/c.png');
    expect(screen.getByText('Diapositiva 3 de 3', { exact: false })).toBeInTheDocument();
  });

  it('el carrusel se anuncia como región con nombre', () => {
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    expect(carousel()).toHaveAttribute('aria-roledescription', 'carrusel');
    expect(carousel()).toHaveAttribute('aria-label', 'Carrusel de pruebas');
  });
});
