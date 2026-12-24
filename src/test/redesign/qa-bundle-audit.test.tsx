import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};
const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8')) as {
  packages: Record<string, { version?: string }>;
};

function source(path: string): string {
  return readFileSync(path, 'utf8');
}

function allSourceFiles(dir: string): string[] {
  const result: string[] = [];
  for (const entry of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
    if (
      entry.endsWith('.ts') ||
      entry.endsWith('.tsx') ||
      entry.endsWith('.js') ||
      entry.endsWith('.jsx')
    ) {
      // Los archivos de test contienen estos strings como texto de aserción,
      // no como imports reales de la aplicación; se excluyen de la auditoría.
      if (entry.includes('.test.')) continue;
      result.push(join(dir, entry));
    }
  }
  return result;
}

const ICON_IMPORT_SOURCES = [
  'src/components/ui/theme-toggle.tsx',
  'src/components/ui/dialog.tsx',
  'src/components/ui/drawer.tsx',
  'src/components/ui/toaster.tsx',
  'src/components/ui/copy-button.tsx',
  'src/components/ui/user-avatar.tsx',
  'src/components/ui/filter-bar.tsx',
  'src/components/ui/confirm-dialog.tsx',
  'src/features/shell/presentation/brand-mark.tsx',
  'src/features/shell/presentation/nav-items.ts',
  'src/features/sedes/presentation/sedes-manager.tsx',
  'src/features/auth/presentation/logout-button.tsx',
];

const ICON_CONSUMER_SOURCES = [
  'src/features/shell/presentation/sidebar.tsx',
  'src/features/shell/presentation/mobile-nav.tsx',
  'src/features/shell/presentation/app-bar.tsx',
  'src/features/panel/presentation/admin-list.tsx',
];

const FRAMER_MOTION_PATTERNS = [
  "from 'framer-motion'",
  'from "framer-motion"',
  "require('framer-motion')",
  'require("framer-motion")',
];
const NEXT_THEMES_PATTERNS = ["from 'next-themes'", 'from "next-themes"'];

describe('QA · auditoría de bundle, importaciones y dependencias del rediseño', () => {
  it('solo motion y lucide-react son incorporaciones del rediseño, con versiones exactas', () => {
    expect(manifest.dependencies.motion).toBe('12.23.24');
    expect(lock.packages['node_modules/motion']?.version).toBe('12.23.24');
    expect(manifest.dependencies['lucide-react']).toMatch(/^\d+\.\d+\.\d+$/);
    expect(lock.packages['node_modules/lucide-react']?.version).toBe(
      manifest.dependencies['lucide-react'],
    );
    for (const prohibida of [
      'react-icons',
      '@heroicons/react',
      'embla-carousel-react',
      'swiper',
      'framer-motion',
      'next-themes',
    ]) {
      expect(manifest.dependencies[prohibida], `dependencia prohibida ${prohibida}`).toBeUndefined();
      expect(manifest.devDependencies[prohibida], `devDependency prohibida ${prohibida}`).toBeUndefined();
    }
  });

  it('no hay imports directos de framer-motion ni next-themes en ningún archivo de origen', () => {
    for (const path of allSourceFiles(join(root, 'src'))) {
      const contents = source(path);
      for (const patron of FRAMER_MOTION_PATTERNS) {
        expect(contents, path).not.toContain(patron);
      }
      for (const patron of NEXT_THEMES_PATTERNS) {
        expect(contents, path).not.toContain(patron);
      }
    }
  });

  it('los iconos se importan por nombre desde lucide-react en los módulos que los definen', () => {
    for (const path of ICON_IMPORT_SOURCES) {
      const contents = source(path);
      expect(contents, path).toContain("from 'lucide-react'");
      expect(contents, path).not.toMatch(/import \* as \w+ from 'lucide-react'/);
    }
  });

  it('los consumidores de navegación reusan las fuentes compartidas (sin import directo de lucide)', () => {
    for (const path of ICON_CONSUMER_SOURCES) {
      const contents = source(path);
      expect(contents, path).not.toContain("from 'lucide-react'");
      expect(contents, path).toMatch(
        /(NAV_ITEMS|UserAvatar|ThemeToggle|LogoutButton)/,
      );
    }
  });

  it('no hay letras-iniciales ni SVG inline en los componentes migrados', () => {
    for (const path of [...ICON_IMPORT_SOURCES, ...ICON_CONSUMER_SOURCES]) {
      const contents = source(path);
      expect(contents, path).not.toContain('<svg');
      expect(contents, path).not.toContain('iconPath');
      expect(contents, path).not.toContain('charAt');
      expect(contents, path).not.toContain('initials');
      expect(contents, path).not.toContain('×');
    }
  });

  it('motion/providers usa reducedMotion="user" y el toaster importa proxies desde motion/react-client', () => {
    const provider = source('src/components/providers/motion-provider.tsx');
    const toaster = source('src/components/ui/toaster.tsx');
    const layout = source('src/app/layout.tsx');
    expect(provider).toContain('reducedMotion="user"');
    expect(toaster).toContain('motion/react-client');
    expect(layout).toContain('<MotionProvider>');
    expect(layout).toContain('<ThemeScript />');
    expect(layout).not.toContain('next-themes');
    expect(layout).not.toContain('framer-motion');
  });

  it('no quedan valores activos de Azul de Adviento ni Hearth en globals.css ni en componentes de UI', () => {
    const css = source('src/app/globals.css');
    for (const historico of [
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
      expect(css, `valor histórico ${historico}`).not.toContain(historico);
    }
    expect(css).not.toContain('Azul de Adviento');
    expect(css).not.toContain('Hearth');

    const uiDir = join(root, 'src/components/ui');
    for (const file of readdirSync(uiDir)) {
      if (file.endsWith('.tsx') || file.endsWith('.ts')) {
        const contents = source(join(uiDir, file));
        expect(contents, file).not.toContain('Azul de Adviento');
        expect(contents, file).not.toContain('Hearth');
      }
    }
  });

  it('no hay assets estáticos inventados: las rutas de imagen apuntan a /api/assets (RustFS)', () => {
    const inventados = ['/images/', '/assets/img/', '/public/', 'data/uploads/', 'BYTEA'];
    for (const path of allSourceFiles(join(root, 'src'))) {
      const contents = source(path);
      for (const token of inventados) {
        expect(contents, path).not.toContain(token);
      }
    }
    const route = source('src/app/api/assets/[...key]/route.ts');
    expect(route).toContain('site'); // prefijo site/ dentro de SAFE_KEY (regex)
    expect(route).toContain('Range');
    expect(route).toContain('X-Content-Type-Options');
    expect(route).toContain('nosniff');
  });

  it('el diseño conserva las reglas de movimiento: solo transform/opacity, sin transition: all ni backdrop-blur', () => {
    const css = source('src/app/globals.css');
    expect(css).not.toMatch(/transition:\s*all/);
    expect(css).not.toMatch(/transition-all/);
    expect(css).not.toContain('backdrop-blur');
    for (const dir of [
      join(root, 'src/components/ui'),
      join(root, 'src/components/providers'),
    ]) {
      for (const file of readdirSync(dir)) {
        if (file.endsWith('.tsx') || file.endsWith('.ts')) {
          const contents = source(join(dir, file));
          expect(contents, file).not.toMatch(/transition:\s*all/);
          expect(contents, file).not.toMatch(/transition-all/);
          expect(contents, file).not.toContain('backdrop-blur');
        }
      }
    }
  });
});
