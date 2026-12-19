import { NextResponse, type NextRequest } from 'next/server';
import { authRedirectFor, getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { installRedirectFor, isInstalled } from '@/lib/config/install-state';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  let installed = false;
  try {
    installed = await isInstalled();
  } catch {
    // Si PostgreSQL aún no responde, dejamos pasar /setup para mostrar el asistente.
    installed = false;
  }

  const needsAuth = installed && (pathname.startsWith('/admin') || pathname === '/login');
  let authenticated = false;
  if (needsAuth) {
    try {
      authenticated =
        (await getCurrentUser(request.cookies.get(SESSION_COOKIE_NAME)?.value)) !== null;
    } catch {
      authenticated = false;
    }
  }

  const destination =
    authRedirectFor(pathname, authenticated, installed) ?? installRedirectFor(pathname, installed);
  return destination ? NextResponse.redirect(new URL(destination, request.url)) : NextResponse.next();
}

export const config = {
  matcher: ['/', '/web/:path*', '/admin/:path*', '/setup', '/login'],
};
