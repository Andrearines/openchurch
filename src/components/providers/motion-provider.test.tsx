import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { MotionConfigContext } from 'motion/react';
import { useContext } from 'react';
import { describe, expect, it } from 'vitest';
import { MotionProvider } from './motion-provider';

function ConfigConsumer() {
  const config = useContext(MotionConfigContext);
  return <p data-testid="reduced-motion">{config.reducedMotion}</p>;
}

describe('MotionProvider', () => {
  it('fija reducedMotion="user" para todo el árbol', () => {
    render(
      <MotionProvider>
        <ConfigConsumer />
      </MotionProvider>,
    );

    expect(screen.getByTestId('reduced-motion')).toHaveTextContent('user');
  });

  it('compone la región viva del toaster sin añadir contenido visible', () => {
    const { container } = render(
      <MotionProvider>
        <p>Hola</p>
      </MotionProvider>,
    );

    expect(screen.getByText('Hola')).toBeVisible();
    const viewport = screen.getByTestId('toast-viewport');
    expect(viewport).toHaveAttribute('aria-live', 'polite');
    expect(viewport.className).toContain('fixed');
    expect(viewport.className).toContain('pointer-events-none');
    expect(container.querySelectorAll('[role="status"], [role="alert"]')).toHaveLength(0);
  });

  it('usa la dependencia motion autorizada, sin gestores de tema ni framer-motion directo', () => {
    const manifest = JSON.parse(readFileSync('package.json', 'utf8')) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    const source = readFileSync('src/components/providers/motion-provider.tsx', 'utf8');
    const toaster = readFileSync('src/components/ui/toaster.tsx', 'utf8');
    const layout = readFileSync('src/app/layout.tsx', 'utf8');

    expect(manifest.dependencies.motion).toBeDefined();
    expect(manifest.dependencies['framer-motion']).toBeUndefined();
    expect(manifest.dependencies['next-themes']).toBeUndefined();
    expect(manifest.devDependencies['framer-motion']).toBeUndefined();
    expect(source).toContain('reducedMotion="user"');
    expect(source).not.toContain('next-themes');
    expect(toaster).toContain('motion/react-client');
    expect(layout).toContain('<MotionProvider>');
    expect(layout).toContain('<ThemeScript />');
    expect(layout).toContain('suppressHydrationWarning');
  });
});
