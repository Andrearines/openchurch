// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

function readCompose(): string {
  return readFileSync(resolve(process.cwd(), 'docker-compose.yml'), 'utf8');
}

function serviceBlock(compose: string, service: string): string {
  const start = compose.indexOf(`\n  ${service}:`);
  if (start < 0) throw new Error(`No se encontró el servicio ${service}`);
  const rest = compose.slice(start + `\n  ${service}:`.length);
  const nextService = rest.search(/\n  [a-zA-Z0-9_-]+:/);
  const end = nextService === -1 ? rest.length : nextService;
  return rest.slice(0, end);
}

describe('docker-compose de producción', () => {
  it('conserva los puertos públicos intactos sin bind a loopback', () => {
    const compose = readCompose();
    const app = serviceBlock(compose, 'app');
    const rustfs = serviceBlock(compose, 'rustfs');
    const postgres = serviceBlock(compose, 'postgres');

    expect((app.match(/- "8000:3000"/g) ?? []).length).toBe(1);
    expect(rustfs).toContain('"${RUSTFS_S3_PORT:-9000}:9000"');
    expect(rustfs).toContain('"${RUSTFS_CONSOLE_PORT:-9001}:9001"');
    expect(postgres).not.toMatch(/^\s*ports:\s*$/m);
    expect(compose).not.toMatch(
      /^\s*-\s*"[^"]*(?:127\.0\.0\.1|localhost)[^"]*"/m,
    );
  });

  it('exige las variables sensibles con interpolación obligatoria', () => {
    const compose = readCompose();
    const postgres = serviceBlock(compose, 'postgres');
    const rustfs = serviceBlock(compose, 'rustfs');
    const app = serviceBlock(compose, 'app');

    expect(postgres).toContain(
      'POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?Falta POSTGRES_PASSWORD en el entorno del servidor}',
    );
    expect(rustfs).toContain(
      'RUSTFS_ACCESS_KEY: ${RUSTFS_ACCESS_KEY_ID:?Falta RUSTFS_ACCESS_KEY_ID en el entorno del servidor}',
    );
    expect(rustfs).toContain(
      'RUSTFS_SECRET_KEY: ${RUSTFS_SECRET_ACCESS_KEY:?Falta RUSTFS_SECRET_ACCESS_KEY en el entorno del servidor}',
    );
    expect(app).toContain(
      'RUSTFS_ACCESS_KEY_ID: ${RUSTFS_ACCESS_KEY_ID:?Falta RUSTFS_ACCESS_KEY_ID en el entorno del servidor}',
    );
    expect(app).toContain(
      'RUSTFS_SECRET_ACCESS_KEY: ${RUSTFS_SECRET_ACCESS_KEY:?Falta RUSTFS_SECRET_ACCESS_KEY en el entorno del servidor}',
    );
  });

  it('deriva DATABASE_URL de POSTGRES_* sin credenciales por defecto', () => {
    const compose = readCompose();
    const app = serviceBlock(compose, 'app');

    expect(app).toContain(
      'DATABASE_URL: postgresql://${POSTGRES_USER:-openchurch}:${POSTGRES_PASSWORD:?Falta POSTGRES_PASSWORD en el entorno del servidor}@postgres:5432/${POSTGRES_DB:-openchurch}?schema=public',
    );
    expect(compose).not.toContain('rustfsadmin');
    expect(compose).not.toContain('POSTGRES_PASSWORD:-openchurch');
    expect(compose).not.toContain('DATABASE_URL:-');
    expect(compose).not.toContain('openchurch:openchurch@');
  });

  it('conserva los defaults opcionales y las cinco variables SMTP', () => {
    const compose = readCompose();
    const postgres = serviceBlock(compose, 'postgres');
    const app = serviceBlock(compose, 'app');

    expect(postgres).toContain('POSTGRES_USER: ${POSTGRES_USER:-openchurch}');
    expect(postgres).toContain('POSTGRES_DB: ${POSTGRES_DB:-openchurch}');
    expect(app).toContain('RUSTFS_ENDPOINT: ${RUSTFS_ENDPOINT:-http://rustfs:9000}');
    expect(app).toContain('RUSTFS_BUCKET: ${RUSTFS_BUCKET:-openchurch}');
    expect(app).toContain('RUSTFS_REGION: ${RUSTFS_REGION:-us-east-1}');
    expect(app).toContain('SMTP_HOST: ${SMTP_HOST:-}');
    expect(app).toContain('SMTP_PORT: ${SMTP_PORT:-587}');
    expect(app).toContain('SMTP_USER: ${SMTP_USER:-}');
    expect(app).toContain('SMTP_PASS: ${SMTP_PASS:-}');
    expect(app).toContain('SMTP_FROM: ${SMTP_FROM:-}');
    expect(app).toContain('BREVO_API_KEY: ${BREVO_API_KEY:-}');
    expect((app.match(/^\s*BREVO_API_KEY:/gm) ?? []).length).toBe(1);
  });

  it('conserva volúmenes persistentes y restart unless-stopped', () => {
    const compose = readCompose();
    const volumes = compose.slice(compose.indexOf('\nvolumes:'));

    expect(volumes).toContain('postgres_data:');
    expect(volumes).toContain('rustfs_data:');
    expect(volumes).toContain('rustfs_logs:');
    for (const service of ['postgres', 'rustfs', 'app']) {
      expect(serviceBlock(compose, service)).toContain('restart: unless-stopped');
    }
  });
});
