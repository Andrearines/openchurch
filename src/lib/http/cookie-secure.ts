export const COOKIE_SECURE_ENV = 'OPENCHURCH_COOKIE_SECURE';

export interface HeaderReader {
  get(name: string): string | null;
}

const SCHEME_PATTERN = /^([a-z][a-z0-9+.-]*):\/\//;

function parseOverride(value: string | undefined): boolean | null {
  if (value === undefined) return null;
  const normalized = value.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1') return true;
  if (normalized === 'false' || normalized === '0') return false;
  return null;
}

function parseForwardedProto(value: string | null): boolean | null {
  if (value === null) return null;
  const first = value.split(',')[0].trim().toLowerCase();
  if (first === 'https') return true;
  if (first === 'http') return false;
  return null;
}

function parseUrlScheme(value: string | null): boolean | null {
  if (value === null) return null;
  const match = SCHEME_PATTERN.exec(value.trim().toLowerCase());
  if (!match) return null;
  if (match[1] === 'https') return true;
  if (match[1] === 'http') return false;
  return null;
}

export function resolveCookieSecure(
  requestHeaders: HeaderReader,
  envValue: string | undefined = process.env[COOKIE_SECURE_ENV],
): boolean {
  const override = parseOverride(envValue);
  if (override !== null) return override;

  const forwarded = parseForwardedProto(requestHeaders.get('x-forwarded-proto'));
  if (forwarded !== null) return forwarded;

  const origin = parseUrlScheme(requestHeaders.get('origin'));
  if (origin !== null) return origin;

  const referer = parseUrlScheme(requestHeaders.get('referer'));
  if (referer !== null) return referer;

  return false;
}
