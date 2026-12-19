import { prisma } from '@/lib/db/prisma-client';

export async function isInstalled(): Promise<boolean> {
  const settings = await prisma.appSettings.findUnique({ where: { id: 1 } });
  return settings?.installed ?? false;
}

/**
 * Decide de forma pura hacia dónde debe ir cada ruta según el estado de instalación.
 * Se usa en el guard de `src/proxy.ts` y se prueba sin base de datos.
 */
export function installRedirectFor(pathname: string, installed: boolean): string | null {
  if (!installed && pathname !== '/setup') {
    return '/setup';
  }
  if (installed && pathname === '/setup') {
    return '/admin/panel';
  }
  if (installed && pathname === '/') {
    return '/web';
  }
  return null;
}
