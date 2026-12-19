import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

function appServiceBlock(): string {
  const compose = readFileSync(resolve(process.cwd(), 'docker-compose.yml'), 'utf8');
  const start = compose.indexOf('\n  app:');
  const end = compose.indexOf('\nvolumes:');
  if (start < 0 || end < 0 || end < start) throw new Error('No se encontró el servicio app');
  return compose.slice(start, end);
}

describe('inyección de SMTP en docker-compose', () => {
  it('pasa las cinco variables SMTP al servicio app con defaults seguros', () => {
    const app = appServiceBlock();

    expect(app).toContain('SMTP_HOST: ${SMTP_HOST:-}');
    expect(app).toContain('SMTP_PORT: ${SMTP_PORT:-587}');
    expect(app).toContain('SMTP_USER: ${SMTP_USER:-}');
    expect(app).toContain('SMTP_PASS: ${SMTP_PASS:-}');
    expect(app).toContain('SMTP_FROM: ${SMTP_FROM:-}');
  });

  it('sin valores reales el puerto por defecto es 587 y el correo queda desactivado', () => {
    const app = appServiceBlock();
    expect(app).toContain('${SMTP_PORT:-587}');
    expect(app).toContain('SMTP_HOST: ${SMTP_HOST:-}');
    expect(app).toContain('SMTP_FROM: ${SMTP_FROM:-}');
  });
});
