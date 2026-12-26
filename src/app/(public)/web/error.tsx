'use client';

import { ErrorScreen } from '@/components/ui/error-screen';

interface PublicErrorProps {
  error: unknown;
  retry: () => void;
}

export default function PublicError({ error, retry }: PublicErrorProps) {
  return (
    <ErrorScreen
      error={error}
      onRetry={retry}
      exitHref="/web"
      exitLabel="Volver al inicio"
      title="No pudimos mostrar esta página"
      description="Algo falló mientras cargábamos el contenido. Puedes intentarlo de nuevo o volver al inicio del sitio."
    />
  );
}
