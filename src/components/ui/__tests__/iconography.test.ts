import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

type Manifest = {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};

const manifest = JSON.parse(readFileSync('package.json', 'utf8')) as Manifest;
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')) as {
  packages: Record<string, { version?: string }>;
};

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

const ICON_SOURCES = [...ICON_IMPORT_SOURCES, ...ICON_CONSUMER_SOURCES];

function source(path: string): string {
  return readFileSync(path, 'utf8');
}

describe('dependencia e iconografía Lucide', () => {
  it('fija lucide-react con versión exacta en manifest y lock, conservando motion', () => {
    expect(manifest.dependencies['lucide-react']).toMatch(/^\d+\.\d+\.\d+$/);
    expect(lock.packages['node_modules/lucide-react']?.version).toBe(
      manifest.dependencies['lucide-react'],
    );
    expect(manifest.dependencies.motion).toBe('12.23.24');
    expect(lock.packages['node_modules/motion']?.version).toBe('12.23.24');
  });

  it('no añade gestores de tema, iconos alternativos ni imports directos de framer-motion', () => {
    for (const group of [manifest.dependencies, manifest.devDependencies]) {
      expect(group['next-themes']).toBeUndefined();
      expect(group['framer-motion']).toBeUndefined();
      expect(group['react-icons']).toBeUndefined();
      expect(group['@heroicons/react']).toBeUndefined();
    }
    for (const path of ICON_SOURCES) {
      expect(source(path), path).not.toContain('framer-motion');
      expect(source(path), path).not.toContain('next-themes');
    }
    expect(source('src/components/providers/motion-provider.tsx')).toContain(
      'reducedMotion="user"',
    );
    expect(source('src/components/ui/toaster.tsx')).toContain('motion/react-client');
  });

  it('importa los iconos por nombre desde lucide-react y los compone desde fuentes compartidas', () => {
    for (const path of ICON_IMPORT_SOURCES) {
      const contents = source(path);
      expect(contents, path).toContain("from 'lucide-react'");
      expect(contents, path).not.toMatch(/import \* as \w+ from 'lucide-react'/);
    }
    for (const path of ICON_CONSUMER_SOURCES) {
      const contents = source(path);
      expect(contents, path).not.toContain("from 'lucide-react'");
      expect(contents, path).toMatch(/(NAV_ITEMS|UserAvatar|ThemeToggle|LogoutButton)/);
    }
  });

  it('no quedan SVG inline, rutas de icono ni letras-iniciales en los componentes migrados', () => {
    for (const path of ICON_SOURCES) {
      const contents = source(path);
      expect(contents, path).not.toContain('<svg');
      expect(contents, path).not.toContain('iconPath');
      expect(contents, path).not.toContain('charAt');
      expect(contents, path).not.toContain('initials');
      expect(contents, path).not.toContain('×');
    }
  });

  it('conserva el apagado de movimiento y la ausencia de transiciones globales', () => {
    const css = source('src/app/globals.css');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).not.toMatch(/transition:\s*all/);
    expect(css).not.toContain('backdrop-blur');
    expect(css).not.toContain('transition-all');
  });
});
