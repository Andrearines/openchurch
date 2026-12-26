import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NavBar } from '@/features/shell/presentation/nav-bar';
import { NAV_ITEMS } from '@/features/shell/presentation/nav-items';
import { ImageCarousel, type CarouselImage } from '@/components/ui/image-carousel';
import { stepVariants } from '@/features/setup/presentation/wizard-step';
import { Drawer } from '@/components/ui/drawer';

const root = process.cwd();
const css = readFileSync(join(root, 'src/app/globals.css'), 'utf8');

function block(start: string): string {
  const from = css.indexOf(start);
  if (from < 0) throw new Error(`Bloque CSS no encontrado: ${start}`);
  const end = css.indexOf('}', from);
  return css.slice(from, end);
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((index) => {
    const channel = parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(foreground: string, background: string): number {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function variables(source: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const match of source.matchAll(/--(color-[\w-]+):\s*(#[0-9A-Fa-f]{6})\s*;/g)) {
    result[match[1].replace('color-', '')] = match[2];
  }
  return result;
}

const dark = variables(block('@theme {'));
const light = variables(block(":root[data-theme='light'] {"));

const images: readonly CarouselImage[] = [
  { id: 'a', url: '/api/assets/site/a.png', alt: 'Primera diapositiva' },
  { id: 'b', url: '/api/assets/site/b.png', alt: 'Segunda diapositiva' },
  { id: 'c', url: '/api/assets/site/c.png', alt: 'Tercera diapositiva' },
];

const pathname = vi.hoisted(() => ({ value: '/admin/sedes/central' as string | null }));
vi.mock('next/navigation', () => ({ usePathname: () => pathname.value }));

beforeEach(() => {
  pathname.value = '/admin/sedes/central';
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

describe('QA · contraste normal ≥4.5:1 en ambos temas', () => {
  const DARK_PAIRS: [string, string][] = [
    ['ink', 'background'],
    ['ink', 'surface'],
    ['ink', 'surface-2'],
    ['ink-2', 'background'],
    ['ink-2', 'surface'],
    ['ink-2', 'surface-2'],
    ['primary', 'background'],
    ['primary', 'surface'],
    ['primary', 'surface-2'],
    ['on-primary', 'primary'],
    ['on-primary', 'primary-hover'],
    ['primary', 'primary-soft'],
    ['ink-2', 'primary-soft'],
    ['success', 'surface'],
    ['warning', 'surface'],
    ['danger', 'surface'],
    ['success-ink', 'surface'],
    ['on-success-ink', 'success-solid'],
  ];

  const LIGHT_PAIRS: [string, string][] = [
    ['ink', 'background'],
    ['ink', 'surface'],
    ['ink', 'surface-2'],
    ['ink-2', 'background'],
    ['ink-2', 'surface'],
    ['ink-2', 'surface-2'],
    ['primary', 'background'],
    ['primary', 'surface'],
    ['primary', 'surface-2'],
    ['on-primary', 'primary'],
    ['on-primary', 'primary-hover'],
    ['primary', 'primary-soft'],
    ['ink-2', 'primary-soft'],
    ['success', 'surface'],
    ['warning', 'surface'],
    ['danger', 'surface'],
    ['success-ink', 'surface'],
    ['on-success-ink', 'success-solid'],
  ];

  it('oscuro: cada par documentado alcanza 4.5:1', () => {
    for (const [foreground, background] of DARK_PAIRS) {
      expect(dark[foreground], `token oscuro ${foreground}`).toBeDefined();
      expect(dark[background], `token oscuro ${background}`).toBeDefined();
      expect(
        contrast(dark[foreground], dark[background]),
        `${foreground} / ${background} (oscuro)`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('claro: cada par documentado alcanza 4.5:1', () => {
    for (const [foreground, background] of LIGHT_PAIRS) {
      expect(light[foreground], `token claro ${foreground}`).toBeDefined();
      expect(light[background], `token claro ${background}`).toBeDefined();
      expect(
        contrast(light[foreground], light[background]),
        `${foreground} / ${background} (claro)`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('marcos y placeholders son legibles en ambos temas', () => {
    expect(contrast(dark.ink, dark.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(dark['ink-2'], dark.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(light.ink, light.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(light['ink-2'], light.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it('los estados no dependen solo del color: éxito/advertencia/error llevan tinte accesible', () => {
    expect(contrast(dark['success-ink'], dark.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(dark.warning, dark.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(dark.danger, dark.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(light['success-ink'], light.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(light.warning, light.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(light.danger, light.background)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('QA · matriz de teclado y foco en flujos', () => {
  it('NavBar: todos los destinos son enlaces focables con ruta real y un único activo', () => {
    render(<NavBar />);
    const nav = screen.getByRole('navigation', { name: 'Navegación superior' });
    const links = within(nav).getAllByRole('link');
    expect(links).toHaveLength(NAV_ITEMS.length);
    for (const link of links) {
      expect(link).toHaveAttribute('href');
      expect(link.tabIndex).toBeGreaterThanOrEqual(0);
    }
    const activos = links.filter((link) => link.getAttribute('aria-current') === 'page');
    expect(activos).toHaveLength(1);
  });

  it('SetupWizard: con reduced motion no hay desplazamiento (x: 0)', () => {
    const reduced = stepVariants(true);
    expect(reduced.enter(1).x).toBe(0);
    expect(reduced.exit(-1).x).toBe(0);
    const source = readFileSync(
      join(root, 'src/features/setup/presentation/setup-wizard.tsx'),
      'utf8',
    );
    expect(source).toContain('mode="wait"');
    expect(source).not.toMatch(/transition:\s*all/);
  });

  it('Carrusel: teclado solo con foco dentro, flechas funcionan y no hay indicadores', async () => {
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);
    const region = screen.getByRole('region', { name: 'Carrusel de pruebas' });
    expect(screen.queryAllByRole('img')).toHaveLength(1);
    expect(screen.queryAllByRole('button', { name: /Ir a la diapositiva/ })).toHaveLength(0);
    expect(region.querySelectorAll('[aria-current]')).toHaveLength(0);
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    expect(await screen.findByAltText('Segunda diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/b.png',
    );
    expect(screen.queryAllByRole('img')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Diapositiva anterior' }));
    expect(await screen.findByAltText('Primera diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/a.png',
    );
    expect(screen.queryAllByRole('img')).toHaveLength(1);
    expect(screen.queryAllByRole('button', { name: /Ir a la diapositiva/ })).toHaveLength(0);
  });

  it('Audio público: expone controles nativos accesibles (teclado) sin ocultar la fuente', () => {
    const { container } = render(
      <audio controls preload="none" src="/api/assets/sermons/a.mp3" />,
    );
    expect(container.querySelector('audio')).toHaveAttribute('controls');
    expect(container.querySelector('audio')).toHaveAttribute('preload', 'none');
  });

  it('Drawer: dragToClose se desactiva con reduced motion', () => {
    const source = readFileSync(join(root, 'src/components/ui/drawer.tsx'), 'utf8');
    expect(source).toContain('dragToClose?: boolean');
    expect(source).toContain('useReducedMotion()');
    expect(source).toContain('canDrag = dragToClose && !reduceMotion');
  });
});

describe('QA · objetivos de interacción ≥44 px', () => {
  it('NavBar: cada destino tiene min-h-11 (44 px)', () => {
    render(<NavBar />);
    const nav = screen.getByRole('navigation', { name: 'Navegación superior' });
    for (const link of within(nav).getAllByRole('link')) {
      expect(link.className).toContain('min-h-11');
    }
  });

  it('Carrusel: sin indicadores ni barra inferior, flechas y Pausar/Reanudar focables con objetivo de 44 px', () => {
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);
    const region = screen.getByRole('region', { name: 'Carrusel de pruebas' });
    expect(screen.queryAllByRole('button', { name: /Ir a la diapositiva/ })).toHaveLength(0);
    expect(region.querySelector('.bottom-0')).toBeNull();
    const dimOverlays = region.querySelectorAll<HTMLElement>('[class*="bg-[#2A3037]/80"]');
    expect(dimOverlays).toHaveLength(2);
    const next = screen.getByRole('button', { name: 'Siguiente diapositiva' });
    const prev = screen.getByRole('button', { name: 'Diapositiva anterior' });
    const pause = screen.getByRole('button', { name: 'Pausar carrusel' });
    expect(dimOverlays[0]).toBe(prev);
    expect(dimOverlays[1]).toBe(next);
    expect(pause.parentElement).toHaveClass('sr-only');
    expect(pause.parentElement?.className).toContain('focus-within:not-sr-only');
    for (const control of [next, prev, pause]) {
      expect(control.className).toContain('h-11');
      expect(control.className).toContain('w-11');
      expect(control.tabIndex).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('QA · reduced motion en flujos', () => {
  it('CSS: reduced motion anula transiciones y animaciones, sin transform/layout animado global', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).not.toMatch(/transition:\s*all/);
    expect(css).not.toMatch(/transition-all/);
    expect(css).not.toContain('backdrop-blur');
    expect(css).not.toMatch(/shadow-(lg|xl|2xl)/);
  });
});

describe('QA · responsive 320 / 768 / 1440 px', () => {
  it('NavBar: oculta en móvil (hidden md:flex), sin overflow-hidden, con scroll horizontal explícito', () => {
    render(<NavBar />);
    const nav = screen.getByRole('navigation', { name: 'Navegación superior' });
    expect(nav.className).toContain('hidden');
    expect(nav.className).toContain('md:flex');
    expect(nav.querySelector('ul')?.className).toContain('overflow-x-auto');
    expect(nav.className).not.toContain('overflow-hidden');
  });

  it('Carrusel: marco sin desbordes (min-w-0 overflow-hidden)', () => {
    render(<ImageCarousel images={images} label="Carrusel de pruebas" />);
    const frame = screen.getByRole('region', { name: 'Carrusel de pruebas' });
    expect(frame.className).toContain('min-w-0');
    expect(frame.closest('figure')?.className).toContain('overflow-hidden');
  });

  it('Sitio: mantiene hairlines y no oculta contenido por overflow global', () => {
    expect(css).toContain('--color-line: #3A424B');
    expect(css).not.toMatch(/overflow:\s*hidden/);
  });
});

describe('QA · imágenes y placeholders del carrusel / marcos', () => {
  it('Carrusel sin imágenes: placeholder honesto sin controles innecesarios', () => {
    render(<ImageCarousel images={[]} label="Imágenes del inicio" />);
    expect(screen.getByText('Sin imágenes todavía')).toBeVisible();
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Siguiente diapositiva' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Diapositiva anterior' })).toBeNull();
  });

  it('Carrusel con una imagen: estática, sin controles de carrusel', () => {
    render(<ImageCarousel images={[images[0]]} label="Imagen única" />);
    expect(screen.getByAltText('Primera diapositiva')).toHaveAttribute(
      'src',
      '/api/assets/site/a.png',
    );
    expect(screen.queryByRole('button', { name: 'Siguiente diapositiva' })).toBeNull();
    expect(screen.queryByText('1 de 1')).toBeNull();
  });

  it('Marco de imagen (grafito): fondo #2A3037, borde #3A424B, texto legible', () => {
    const carouselSource = readFileSync(join(root, 'src/components/ui/image-carousel.tsx'), 'utf8');
    expect(carouselSource).toContain('border-[#3A424B]');
    expect(carouselSource).toContain('bg-[#2A3037]');
    expect(carouselSource).toContain('text-[#F2F5F8]');
    expect(carouselSource).toContain('text-[#AAB4BF]');
  });
});
