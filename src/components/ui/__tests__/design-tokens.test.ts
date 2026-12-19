import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const css = readFileSync(join(root, 'src/app/globals.css'), 'utf8');
const designSystem = readFileSync(
  join(root, 'docs/pantatallas/graphite_blue_design_system.md'),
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

function blend(foreground: string, background: string, alpha: number): string {
  const channels = [1, 3, 5].map((index) =>
    Math.round(
      alpha * parseInt(foreground.slice(index, index + 2), 16) +
        (1 - alpha) * parseInt(background.slice(index, index + 2), 16),
    ),
  );
  return `#${channels.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

// @theme declara la base oscura inicial; la variante clara la sobrescribe por atributo.
const dark = variables(block('@theme {'));
const light = variables(block(":root[data-theme='light'] {"));

const LIGHT_PAIRS: readonly [string, string][] = [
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
  ['warning-ink', 'surface'],
  ['danger-ink', 'background'],
  ['on-danger', 'danger'],
  ['on-success-ink', 'success-solid'],
  ['on-inverse', 'inverse'],
  ['on-secondary', 'secondary'],
  ['on-tertiary', 'tertiary'],
];

const DARK_PAIRS: readonly [string, string][] = [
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
  ['on-primary', 'inverse'],
  ['on-secondary', 'secondary'],
  ['on-tertiary', 'tertiary'],
];

describe('tokens Gris oscuro + azul', () => {
  it('declara la variante dark por atributo y la escala fluida', () => {
    expect(css).toContain(
      '@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *))',
    );
    expect(css).toContain('clamp(3rem, 8vw, 7rem)');
    expect(css).toContain('clamp(2.5rem, 5vw, 5rem)');
    expect(css).toContain('clamp(2rem, 3vw, 3.25rem)');
    expect(css).toContain('clamp(1.5rem, 2vw, 2rem)');
  });

  it('fija la paleta oscura inicial y la clara de papel frío', () => {
    expect(dark.background).toBe('#1F2429');
    expect(dark.surface).toBe('#2A3037');
    expect(dark['surface-2']).toBe('#343B43');
    expect(dark.line).toBe('#3A424B');
    expect(dark.ink).toBe('#F2F5F8');
    expect(dark['ink-2']).toBe('#AAB4BF');
    expect(dark.accent).toBe('#3D7BE0');
    expect(dark.primary).toBe('#77A9E8');
    expect(dark['primary-soft']).toBe('#243B52');

    expect(light.background).toBe('#EEF2F6');
    expect(light.surface).toBe('#F8FAFC');
    expect(light['surface-2']).toBe('#E3E9F0');
    expect(light.line).toBe('#C5D0DC');
    expect(light.ink).toBe('#17202A');
    expect(light['ink-2']).toBe('#4B5968');
    expect(light.accent).toBe('#3D7BE0');
    expect(light.primary).toBe('#245FA8');
    expect(light['primary-soft']).toBe('#D8E6F6');
  });

  it('no deja valores activos de Azul de Adviento ni Hearth', () => {
    for (const old of [
      '#F3F6FA',
      '#EDF2F8',
      '#101C2C',
      '#5B6775',
      '#244C8C',
      '#DCE8F6',
      '#C08A3E',
      '#D3DDE9',
      '#0C1622',
      '#14202F',
      '#1B2B3D',
      '#2A3A4D',
      '#E6EDF5',
      '#A9B8C9',
      '#1E3A5C',
      '#1A3A6B',
      '#A8C9F0',
    ]) {
      expect(css, `valor histórico ${old}`).not.toContain(old);
    }
    expect(css).not.toContain('Azul de Adviento');
    expect(css).not.toContain('Hearth');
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
    expect(light.inverse).toBe(light['primary-hover']);
    expect(dark.inverse).toBe(dark['primary-hover']);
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

  it('restringe #3D7BE0 a acentos gráficos y usa variantes accesibles para interacción', () => {
    expect(contrast('#FFFFFF', dark.accent)).toBeLessThan(4.5);
    expect(contrast(dark.accent, dark.background)).toBeLessThan(4.5);
    expect(contrast(dark.accent, dark.surface)).toBeLessThan(4.5);
    expect(contrast(dark.accent, dark['surface-2'])).toBeLessThan(3);
    expect(contrast(dark.accent, dark.surface)).toBeGreaterThanOrEqual(3);
    expect(contrast(dark.primary, dark.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(light.primary, light.surface)).toBeGreaterThanOrEqual(4.5);
    expect(css).toContain(":where([data-theme='dark']) .dark\\:text-accent { color: var(--color-primary); }");
    expect(css).toContain('outline: 2px solid var(--color-primary)');
    expect(designSystem).toContain('#3D7BE0');
    expect(designSystem).toContain('4.11:1');
  });

  it('el texto del badge con tinte de acento queda legible gracias al puente', () => {
    const tint = blend(dark.accent, dark.surface, 0.15);
    expect(contrast(dark.accent, tint)).toBeLessThan(4.5);
    expect(contrast(dark.primary, tint)).toBeGreaterThanOrEqual(4.5);
  });

  it('el puente de contraste mantiene legibles los indicadores claros', () => {
    expect(css).toContain('.text-success { color: var(--color-success-ink); }');
    expect(css).toContain('.text-warning { color: var(--color-warning-ink); }');
    expect(css).toContain('.text-danger { color: var(--color-danger-ink); }');
    expect(css).toContain('.bg-success { background-color: var(--color-success-solid); }');
    expect(css).toContain('.text-on-success { color: var(--color-on-success-ink); }');
    expect(designSystem).toContain('no se usa para texto normal');
  });

  it('aplica color-scheme oscuro por defecto, guardia de switching, foco y press accesible', () => {
    expect(css).toContain(':root {\n  color-scheme: dark;\n}');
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
