'use client';

import { ErrorScreen } from '@/components/ui/error-screen';

interface RootErrorProps {
  error: unknown;
  retry: () => void;
}

export default function RootError({ error, retry }: RootErrorProps) {
  return (
    <main className="flex min-h-screen w-full min-w-0 items-center justify-center bg-background px-gutter-md py-gutter-xl text-ink sm:px-gutter-lg">
      <ErrorScreen
        error={error}
        onRetry={retry}
        exitHref="/web"
        exitLabel="Ir al sitio público"
        title="No pudimos cargar esta página"
        description="Algo falló mientras preparábamos la vista. Puedes intentarlo de nuevo o volver al sitio público de la iglesia."
      />
    </main>
  );
}
