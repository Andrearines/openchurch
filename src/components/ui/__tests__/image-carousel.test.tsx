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
  const positionLabel = screen.getByText(`${position} de ${total}`);
  expect(positionLabel).toBeInTheDocument();
  expect(positionLabel).toHaveClass('sr-only');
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

  it('no pinta indicadores de diapositiva y solo usa flechas como navegación visual', () => {
    const { container } = render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    expect(screen.queryAllByRole('button', { name: /Ir a la diapositiva/ })).toHaveLength(0);
    expect(carousel().querySelectorAll('[aria-current]')).toHaveLength(0);
    expect(container.querySelectorAll('.rounded-full')).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    return expectActiveImage('Segunda diapositiva', '/api/assets/site/b.png').then(() => {
      expectPosition(2, 3);
      expect(screen.queryAllByRole('button', { name: /Ir a la diapositiva/ })).toHaveLength(0);
    });
  });

  it('no pinta la barra inferior oscura: solo las flechas laterales llevan fondo semitransparente', () => {
    const { container } = render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    expect(carousel().querySelector('.bottom-0')).toBeNull();
    const dimOverlays = container.querySelectorAll<HTMLElement>('[class*="bg-[#2A3037]/80"]');
    expect(dimOverlays).toHaveLength(2);
    expect(dimOverlays[0]).toHaveAccessibleName('Diapositiva anterior');
    expect(dimOverlays[1]).toHaveAccessibleName('Siguiente diapositiva');
    expectPosition(1, 3);
    expect(screen.getByText('1 de 3')).not.toHaveClass('text-ink-2');
  });

  it('oculta la posición y el control Pausar/Reanudar en sr-only, con el botón enfocable y revelado al foco', () => {
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    expectPosition(1, 3);
    const pause = screen.getByRole('button', { name: 'Pausar carrusel' });
    const control = pause.parentElement;
    expect(control).not.toBeNull();
    expect(control).toHaveClass('sr-only');
    expect(control?.className).toContain('focus-within:not-sr-only');
    expect(control?.className).toContain('focus-within:absolute');
    expect(pause).toHaveClass('h-11', 'w-11');
    expect(pause.tabIndex).toBeGreaterThanOrEqual(0);
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
  });

  it('avanza solo cada 30 s: no cambia a los 29 999 ms y sí a los 30 000 y 60 000 ms', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    act(() => vi.advanceTimersByTime(29999));
    expectPosition(1, 3);

    act(() => vi.advanceTimersByTime(1));
    expectPosition(2, 3);

    act(() => vi.advanceTimersByTime(30000));
    expectPosition(3, 3);
    vi.useRealTimers();
  });

  it('detiene el autoplay al pulsar la diapositiva y no lo reanuda al salir el ratón ni el foco', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    fireEvent.pointerDown(screen.getByAltText('Primera diapositiva'));

    act(() => vi.advanceTimersByTime(120000));
    expectPosition(1, 3);
    expect(screen.getByRole('button', { name: 'Reproducir carrusel' })).toBeInTheDocument();

    fireEvent.mouseLeave(carousel());
    fireEvent.focusOut(carousel());
    act(() => vi.advanceTimersByTime(120000));
    expectPosition(1, 3);

    vi.useRealTimers();
    await expectActiveImage('Primera diapositiva', '/api/assets/site/a.png');
  });

  it('detiene el autoplay al pulsar una flecha y permanece detenido', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    expectPosition(2, 3);
    expect(screen.getByRole('button', { name: 'Reproducir carrusel' })).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(60000));
    expectPosition(2, 3);

    vi.useRealTimers();
    await expectActiveImage('Segunda diapositiva', '/api/assets/site/b.png');
  });

  it('detiene el autoplay al navegar con el teclado y permanece detenido', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    fireEvent.keyDown(carousel(), { key: 'ArrowRight' });
    expectPosition(2, 3);

    act(() => vi.advanceTimersByTime(60000));
    expectPosition(2, 3);
    expect(screen.getByRole('button', { name: 'Reproducir carrusel' })).toBeInTheDocument();

    vi.useRealTimers();
    await expectActiveImage('Segunda diapositiva', '/api/assets/site/b.png');
  });

  it('reanuda el autoplay a los 30 s solo al pulsar Reproducir carrusel', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    fireEvent.pointerDown(screen.getByAltText('Primera diapositiva'));
    act(() => vi.advanceTimersByTime(60000));
    expectPosition(1, 3);

    fireEvent.click(screen.getByRole('button', { name: 'Reproducir carrusel' }));
    act(() => vi.advanceTimersByTime(29999));
    expectPosition(1, 3);
    act(() => vi.advanceTimersByTime(1));
    expectPosition(2, 3);

    vi.useRealTimers();
    await expectActiveImage('Segunda diapositiva', '/api/assets/site/b.png');
  });

  it('el pointerDown del botón Pausar/Reanudar no cuenta como pulsar la diapositiva', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    const pause = screen.getByRole('button', { name: 'Pausar carrusel' });
    fireEvent.pointerDown(pause);
    fireEvent.click(pause);
    act(() => vi.advanceTimersByTime(60000));
    expectPosition(1, 3);
    expect(screen.getByRole('button', { name: 'Reproducir carrusel' })).toBeInTheDocument();

    const resume = screen.getByRole('button', { name: 'Reproducir carrusel' });
    fireEvent.pointerDown(resume);
    fireEvent.click(resume);
    act(() => vi.advanceTimersByTime(29999));
    expectPosition(1, 3);
    act(() => vi.advanceTimersByTime(1));
    expectPosition(2, 3);
    expect(screen.getByRole('button', { name: 'Pausar carrusel' })).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('anuncia solo los cambios manuales, no el autoplay', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    expect(screen.getByText('Diapositiva 1 de 3', { exact: false })).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(30000));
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
    act(() => vi.advanceTimersByTime(60000));
    expectPosition(1, 3);

    fireEvent.mouseLeave(carousel());
    act(() => vi.advanceTimersByTime(30000));
    expectPosition(2, 3);

    fireEvent.focusIn(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    act(() => vi.advanceTimersByTime(60000));
    expectPosition(2, 3);

    fireEvent.focusOut(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    act(() => vi.advanceTimersByTime(30000));
    expectPosition(3, 3);

    vi.useRealTimers();
    await expectActiveImage('Tercera diapositiva', '/api/assets/site/c.png');
  });

  it('el control Pausa/Reanudar detiene y arranca el autoplay', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);

    fireEvent.click(screen.getByRole('button', { name: 'Pausar carrusel' }));
    act(() => vi.advanceTimersByTime(120000));
    expectPosition(1, 3);
    const resume = screen.getByRole('button', { name: 'Reproducir carrusel' });
    expect(resume).toBeInTheDocument();
    expect(resume.parentElement).toHaveClass('sr-only');

    fireEvent.click(screen.getByRole('button', { name: 'Reproducir carrusel' }));
    act(() => vi.advanceTimersByTime(29999));
    expectPosition(1, 3);
    act(() => vi.advanceTimersByTime(1));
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
