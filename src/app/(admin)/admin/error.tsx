'use client';

import { ErrorScreen } from '@/components/ui/error-screen';

interface AdminErrorProps {
  error: unknown;
  retry: () => void;
}

export default function AdminError({ error, retry }: AdminErrorProps) {
  return (
    <ErrorScreen
      error={error}
      onRetry={retry}
      exitHref="/admin/panel"
      exitLabel="Volver al panel"
      title="No pudimos mostrar esta sección del panel"
      description="Tu sesión sigue activa. Puedes reintentar la carga o volver al panel de control."
      note="Si estabas guardando, comprueba el registro antes de volver a enviarlo."
      showTechnicalDetail
    />
  );
}
