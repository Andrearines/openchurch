import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const css = readFileSync(join(root, 'src/app/globals.css'), 'utf8');
const designSystem = readFileSync(
  join(root, 'docs/pantatallas/advent_blue_editorial_design_system.md'),
  'utf8',
);

function block(start: string): string {
  const from = css.indexOf(start);
  if (from < 0) throw new Error(`Bloque CSS no encontrado: ${start}`);
  const end = css.indexOf('}', from);
  return css.slice(from, end);
}

function variables(source: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const match of source.matchAll(/--(color-[\w-]+):\s*(#[0-9A-Fa-f]{6})\s*;/g)) {
    result[match[1].replace('color-', '')] = match[2];
  }
  return result;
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

const light = variables(block('@theme {'));
const dark = variables(block(":root[data-theme='dark'] {"));

const LIGHT_PAIRS: readonly [string, string][] = [
  ['ink', 'background'],
  ['ink', 'surface'],
  ['ink-2', 'background'],
  ['ink-2', 'surface'],
  ['primary', 'surface'],
  ['on-primary', 'primary'],
  ['primary', 'primary-soft'],
  ['ink', 'accent'],
  ['danger', 'surface'],
  ['on-danger', 'danger'],
  ['success-ink', 'surface'],
  ['success-ink', 'surface-2'],
  ['warning-ink', 'surface'],
  ['danger-ink', 'background'],
  ['on-success-ink', 'success-solid'],
];

const DARK_PAIRS: readonly [string, string][] = [
  ['ink', 'background'],
  ['ink', 'surface'],
  ['ink-2', 'background'],
  ['ink-2', 'surface'],
  ['primary', 'surface'],
  ['on-primary', 'primary'],
  ['primary', 'primary-soft'],
  ['accent', 'surface'],
  ['success', 'surface'],
  ['danger', 'surface'],
  ['success-ink', 'surface'],
  ['on-success-ink', 'success-solid'],
];

describe('tokens Azul de Adviento', () => {
  it('declara la variante dark por atributo y la escala fluida', () => {
    expect(css).toContain(
      '@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *))',
    );
    expect(css).toContain('clamp(3rem, 8vw, 7rem)');
    expect(css).toContain('clamp(2.5rem, 5vw, 5rem)');
    expect(css).toContain('clamp(2rem, 3vw, 3.25rem)');
    expect(css).toContain('clamp(1.5rem, 2vw, 2rem)');
  });

  it('fija la paleta clara y oscura aprobada', () => {
    expect(light.background).toBe('#F3F6FA');
    expect(light.surface).toBe('#FFFFFF');
    expect(light.ink).toBe('#101C2C');
    expect(light.primary).toBe('#244C8C');
    expect(light.accent).toBe('#C08A3E');
    expect(dark.background).toBe('#0C1622');
    expect(dark.surface).toBe('#14202F');
    expect(dark.ink).toBe('#E6EDF5');
    expect(dark.primary).toBe('#77A9E8');
    expect(dark.accent).toBe('#E2B45E');
  });

  it('conserva los alias que aún consumen las pantallas sin migrar', () => {
    for (const alias of [
      'on-primary',
      'on-primary-soft',
      'secondary',
      'on-secondary',
      'tertiary',
      'on-tertiary',
      'on-background',
      'on-surface',
      'surface-2',
      'on-surface-2',
      'inverse',
      'on-inverse',
      'on-success',
      'on-warning',
      'on-danger',
    ]) {
      expect(light[alias], `alias claro ${alias}`).toMatch(/^#[0-9A-F]{6}$/);
      expect(dark[alias], `alias oscuro ${alias}`).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it('cada par de texto documentado alcanza 4.5:1 en claro', () => {
    for (const [foreground, background] of LIGHT_PAIRS) {
      expect(light[foreground], `token ${foreground}`).toBeDefined();
      expect(light[background], `token ${background}`).toBeDefined();
      expect(
        contrast(light[foreground], light[background]),
        `${foreground} / ${background}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('cada par de texto documentado alcanza 4.5:1 en oscuro', () => {
    for (const [foreground, background] of DARK_PAIRS) {
      expect(dark[foreground], `token ${foreground}`).toBeDefined();
      expect(dark[background], `token ${background}`).toBeDefined();
      expect(
        contrast(dark[foreground], dark[background]),
        `${foreground} / ${background}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('los indicadores claros no se usan como texto pequeño sobre blanco', () => {
    expect(contrast(light.success, light.surface)).toBeLessThan(4.5);
    expect(contrast(light.warning, light.surface)).toBeLessThan(4.5);
    expect(contrast(light.accent, light.surface)).toBeLessThan(4.5);
    expect(css).toContain('.text-success { color: var(--color-success-ink); }');
    expect(css).toContain('.text-warning { color: var(--color-warning-ink); }');
    expect(css).toContain('.bg-success { background-color: var(--color-success-solid); }');
    expect(css).toContain('.text-on-success { color: var(--color-on-success-ink); }');
    expect(designSystem).toContain('no como texto pequeño sobre blanco');
  });

  it('aplica color-scheme, guardia de switching, foco y press accesible', () => {
    expect(css).toContain('color-scheme: light');
    expect(css).toContain('color-scheme: dark');
    expect(css).toContain('[data-theme-switching] *');
    expect(css).toContain('transition: none !important');
    expect(css).toContain('outline: 2px solid var(--color-primary)');
    expect(css).toContain('touch-action: manipulation');
    expect(css).toContain('transform: scale(0.97)');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });

  it('con reduced motion desaparece el press con transform y solo queda feedback por color/opacidad', () => {
    const pressable = block('.pressable {');
    expect(pressable).toContain('transition-property: color, background-color, border-color, opacity');
    expect(pressable).not.toContain('transform');

    const mediaBlock = (query: string) => {
      const start = css.indexOf(`@media (prefers-reduced-motion: ${query})`);
      expect(start, `bloque @media ${query}`).toBeGreaterThanOrEqual(0);
      return css.slice(start, css.indexOf('\n}', start));
    };
    const motionAllowed = mediaBlock('no-preference');
    const reduced = mediaBlock('reduce');

    expect(motionAllowed).toContain('.pressable:active:not(:disabled)');
    expect(motionAllowed).toContain('transform: scale(0.97)');
    expect(reduced).not.toContain('transform: scale');
    expect(reduced).toContain('transition-duration: 0.01ms !important');
    expect(reduced).toContain('animation-iteration-count: 1 !important');
  });

  it('no usa transiciones globales, blur, sombras pesadas ni layout animado', () => {
    const sources = [css];
    const uiDir = join(root, 'src/components/ui');
    const providersDir = join(root, 'src/components/providers');
    for (const file of readdirSync(uiDir).filter((name) => name.endsWith('.tsx') || name.endsWith('.ts'))) {
      sources.push(readFileSync(join(uiDir, file), 'utf8'));
    }
    for (const file of readdirSync(providersDir).filter((name) => name.endsWith('.tsx'))) {
      sources.push(readFileSync(join(providersDir, file), 'utf8'));
    }
    for (const source of sources) {
      expect(source).not.toMatch(/transition:\s*all/);
      expect(source).not.toMatch(/transition-all/);
      expect(source).not.toMatch(/backdrop-blur/);
      expect(source).not.toMatch(/shadow-(lg|xl|2xl)/);
      expect(source).not.toMatch(/animate-\[?(width|height|top|left)/);
    }
  });
});
