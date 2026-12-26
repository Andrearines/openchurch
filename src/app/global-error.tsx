'use client';

import { THEME_SCRIPT } from '@/components/providers/theme-script';
import { ErrorScreen } from '@/components/ui/error-screen';
import './globals.css';

const CRITICAL_STYLES = `
:root { color-scheme: dark; }
:root[data-theme='dark'] {
  color-scheme: dark;
  --color-background: #1F2429;
  --color-surface: #2A3037;
  --color-surface-2: #343B43;
  --color-ink: #F2F5F8;
  --color-ink-2: #AAB4BF;
  --color-primary: #77A9E8;
  --color-primary-hover: #9CC3EF;
  --color-primary-soft: #243B52;
  --color-accent: #3D7BE0;
  --color-line: #3A424B;
  --color-danger: #F09A9A;
  --color-danger-ink: #F09A9A;
  --color-on-primary: #1F2429;
  --color-on-danger: #1F2429;
}
:root[data-theme='light'] {
  color-scheme: light;
  --color-background: #EEF2F6;
  --color-surface: #F8FAFC;
  --color-surface-2: #E3E9F0;
  --color-ink: #17202A;
  --color-ink-2: #4B5968;
  --color-primary: #245FA8;
  --color-primary-hover: #1B4F8C;
  --color-primary-soft: #D8E6F6;
  --color-accent: #3D7BE0;
  --color-line: #C5D0DC;
  --color-danger: #B23B3B;
  --color-danger-ink: #B23B3B;
  --color-on-primary: #FFFFFF;
  --color-on-danger: #FFFFFF;
}
html, body {
  margin: 0;
  min-height: 100%;
  background-color: var(--color-background);
  color: var(--color-ink);
}
body { font-family: var(--font-body, Arial, sans-serif); }
:where(button, a, [role='button']) { touch-action: manipulation; }
:where(a, button) { min-height: 44px; }
:where(a, button, input, select, textarea, summary, [tabindex]):focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;

interface GlobalErrorProps {
  error: unknown;
  retry: () => void;
}

export default function GlobalError({ error, retry }: GlobalErrorProps) {
  return (
    <html lang="es" data-theme="dark" suppressHydrationWarning>
      <head>
        <title>Error · OpenChurch</title>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <style dangerouslySetInnerHTML={{ __html: CRITICAL_STYLES }} />
      </head>
      <body className="min-h-screen bg-background font-body text-ink antialiased">
        <main className="flex min-h-screen w-full min-w-0 items-center justify-center px-gutter-md py-gutter-xl sm:px-gutter-lg">
          <ErrorScreen
            error={error}
            onRetry={retry}
            exitHref="/web"
            exitLabel="Ir al sitio público"
            title="No pudimos cargar OpenChurch"
            description="Algo falló al iniciar la aplicación. Puedes intentarlo de nuevo o volver al sitio público de la iglesia."
          />
        </main>
      </body>
    </html>
  );
}
