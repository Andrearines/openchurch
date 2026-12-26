import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COOKIE_SECURE_ENV, resolveCookieSecure } from '../cookie-secure';

const originalOverride = process.env[COOKIE_SECURE_ENV];

describe('resolveCookieSecure', () => {
  beforeEach(() => {
    delete process.env[COOKIE_SECURE_ENV];
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    if (originalOverride === undefined) {
      delete process.env[COOKIE_SECURE_ENV];
    } else {
      process.env[COOKIE_SECURE_ENV] = originalOverride;
    }
  });

  it('expone el nombre de la variable de entorno del override', () => {
    expect(COOKIE_SECURE_ENV).toBe('OPENCHURCH_COOKIE_SECURE');
  });

  describe('X-Forwarded-Proto', () => {
    it('devuelve true con https', () => {
      expect(resolveCookieSecure(new Headers({ 'x-forwarded-proto': 'https' }), undefined)).toBe(
        true,
      );
    });

    it('normaliza mayúsculas y espacios', () => {
      expect(
        resolveCookieSecure(new Headers({ 'x-forwarded-proto': '  HTTPS  ' }), undefined),
      ).toBe(true);
    });

    it('toma el primer valor de una lista separada por comas', () => {
      expect(
        resolveCookieSecure(new Headers({ 'x-forwarded-proto': 'https, http' }), undefined),
      ).toBe(true);
      expect(
        resolveCookieSecure(new Headers({ 'x-forwarded-proto': 'http, https' }), undefined),
      ).toBe(false);
    });

    it('devuelve false con http', () => {
      expect(resolveCookieSecure(new Headers({ 'x-forwarded-proto': 'http' }), undefined)).toBe(
        false,
      );
    });
  });

  describe('Origin y Referer', () => {
    it('sin X-Forwarded-Proto usa Origin https', () => {
      expect(resolveCookieSecure(new Headers({ origin: 'https://iglesia.org' }), undefined)).toBe(
        true,
      );
    });

    it('sin X-Forwarded-Proto usa Origin http', () => {
      expect(resolveCookieSecure(new Headers({ origin: 'http://iglesia.org' }), undefined)).toBe(
        false,
      );
    });

    it('si no hay Origin usa Referer https', () => {
      expect(
        resolveCookieSecure(
          new Headers({ referer: 'https://iglesia.org/predicas' }),
          undefined,
        ),
      ).toBe(true);
    });

    it('si no hay Origin usa Referer http', () => {
      expect(
        resolveCookieSecure(
          new Headers({ referer: 'http://iglesia.org/predicas' }),
          undefined,
        ),
      ).toBe(false);
    });

    it('ignora valores no parseables y continúa con la siguiente cabecera', () => {
      expect(
        resolveCookieSecure(
          new Headers({
            'x-forwarded-proto': 'ftp',
            origin: 'no-es-una-url',
            referer: 'https://iglesia.org/admin',
          }),
          undefined,
        ),
      ).toBe(true);
    });
  });

  describe('precedencia', () => {
    it('X-Forwarded-Proto http gana sobre Origin https', () => {
      expect(
        resolveCookieSecure(
          new Headers({ 'x-forwarded-proto': 'http', origin: 'https://iglesia.org' }),
          undefined,
        ),
      ).toBe(false);
    });

    it('X-Forwarded-Proto https gana sobre Origin http', () => {
      expect(
        resolveCookieSecure(
          new Headers({ 'x-forwarded-proto': 'https', origin: 'http://iglesia.org' }),
          undefined,
        ),
      ).toBe(true);
    });

    it('Origin gana sobre Referer', () => {
      expect(
        resolveCookieSecure(
          new Headers({ origin: 'http://iglesia.org', referer: 'https://iglesia.org/admin' }),
          undefined,
        ),
      ).toBe(false);
    });
  });

  describe('por defecto y NODE_ENV', () => {
    it('sin cabeceras devuelve false', () => {
      expect(resolveCookieSecure(new Headers(), undefined)).toBe(false);
    });

    it('con cabeceras irrelevantes o valores inválidos devuelve false', () => {
      expect(
        resolveCookieSecure(
          new Headers({
            host: 'iglesia.org',
            'user-agent': 'vitest',
            'x-forwarded-proto': '',
            origin: 'null',
            referer: 'direccion-invalida',
          }),
          undefined,
        ),
      ).toBe(false);
    });

    it('no depende de NODE_ENV: production con HTTP sigue siendo false', () => {
      vi.stubEnv('NODE_ENV', 'production');
      expect(resolveCookieSecure(new Headers(), undefined)).toBe(false);
      expect(resolveCookieSecure(new Headers({ 'x-forwarded-proto': 'http' }), undefined)).toBe(
        false,
      );
    });
  });

  describe('override OPENCHURCH_COOKIE_SECURE', () => {
    it.each(['true', ' TRUE ', '1'])('fuerza true con %j aunque haya HTTP', (value) => {
      expect(
        resolveCookieSecure(
          new Headers({ 'x-forwarded-proto': 'http' }),
          value,
        ),
      ).toBe(true);
      expect(resolveCookieSecure(new Headers(), value)).toBe(true);
    });

    it.each(['false', ' FALSE ', '0'])(
      'fuerza false con %j aunque haya https',
      (value) => {
        expect(
          resolveCookieSecure(
            new Headers({ 'x-forwarded-proto': 'https', origin: 'https://iglesia.org' }),
            value,
          ),
        ).toBe(false);
      },
    );

    it('vacío o inválido se ignora y decide la cabecera', () => {
      expect(
        resolveCookieSecure(
          new Headers({ 'x-forwarded-proto': 'https' }),
          '   ',
        ),
      ).toBe(true);
      expect(
        resolveCookieSecure(
          new Headers({ 'x-forwarded-proto': 'https' }),
          'quizá',
        ),
      ).toBe(true);
      expect(resolveCookieSecure(new Headers(), 'quizá')).toBe(false);
    });

    it('lee process.env en cada llamada por defecto', () => {
      process.env[COOKIE_SECURE_ENV] = 'true';
      expect(resolveCookieSecure(new Headers({ 'x-forwarded-proto': 'http' }))).toBe(true);

      process.env[COOKIE_SECURE_ENV] = 'false';
      expect(resolveCookieSecure(new Headers({ 'x-forwarded-proto': 'https' }))).toBe(false);

      delete process.env[COOKIE_SECURE_ENV];
      expect(resolveCookieSecure(new Headers({ 'x-forwarded-proto': 'https' }))).toBe(true);
    });
  });

  it('el módulo es puro: no importa Next, Prisma ni React ni lee NODE_ENV', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'src/lib/http/cookie-secure.ts'),
      'utf8',
    );
    expect(source).not.toContain('next/headers');
    expect(source).not.toContain('@prisma');
    expect(source).not.toContain("from 'react'");
    expect(source).not.toContain('NODE_ENV');
  });
});
