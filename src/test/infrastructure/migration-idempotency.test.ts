// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = process.cwd();
const MIGRATION_NAME = '20261226000000_site_personalization_per_sede';
const MIGRATION_DIR = path.join(REPO_ROOT, 'prisma', 'migrations', MIGRATION_NAME);
const MIGRATION_FILE = path.join(MIGRATION_DIR, 'migration.sql');
const START_SCRIPT = path.join(REPO_ROOT, 'scripts', 'start.sh');
const SCHEMA_FILE = path.join(REPO_ROOT, 'prisma', 'schema.prisma');

const migrationSql = fs.readFileSync(MIGRATION_FILE, 'utf8');
const startScript = fs.readFileSync(START_SCRIPT, 'utf8');
const schemaPrisma = fs.readFileSync(SCHEMA_FILE, 'utf8');

describe('migration 20261226000000_site_personalization_per_sede idempotency', () => {
  it('guards every SiteImage change with IF NOT EXISTS or a catalog check', () => {
    expect(migrationSql).toContain(
      'ALTER TABLE "SiteImage" ADD COLUMN IF NOT EXISTS "sedeId" TEXT;',
    );
    expect(migrationSql).toContain(
      'CREATE INDEX IF NOT EXISTS "SiteImage_sedeId_slot_position_idx" ON "SiteImage"("sedeId", "slot", "position");',
    );
  });

  it('adds the SiteImage foreign key inside a guarded DO block', () => {
    expect(migrationSql).toMatch(/DO \$\$/);
    expect(migrationSql).toMatch(/\$\$;/);
    expect(migrationSql).toContain('SELECT 1 FROM pg_constraint WHERE conname = \'SiteImage_sedeId_fkey\'');
    expect(migrationSql).toContain(
      'ALTER TABLE "SiteImage" ADD CONSTRAINT "SiteImage_sedeId_fkey" FOREIGN KEY ("sedeId") REFERENCES "Sede"("id") ON DELETE CASCADE ON UPDATE CASCADE;',
    );
    expect(migrationSql).toContain('IF NOT EXISTS (');
    expect(migrationSql).toContain('END IF;');
  });

  it('adds the three nullable Sede personalization columns idempotently', () => {
    for (const column of ['siteTitle', 'contactEmail', 'phone']) {
      expect(migrationSql).toMatch(
        new RegExp(`ADD COLUMN IF NOT EXISTS "${column}" TEXT`),
      );
    }
    expect(migrationSql).toMatch(/ALTER TABLE "Sede" ADD COLUMN IF NOT EXISTS "siteTitle" TEXT/);
  });

  it('contains no backfill or destructive SQL statements', () => {
    const statements = migrationSql
      .split(';')
      .map((statement) => statement.replace(/--.*$/gm, '').trim())
      .filter(Boolean);
    for (const statement of statements) {
      expect(statement).not.toMatch(/^(UPDATE|DELETE|DROP|TRUNCATE|INSERT)\b/i);
    }
    expect(migrationSql).not.toMatch(/\bUPDATE\s+"/i);
    expect(migrationSql).not.toMatch(/\bINSERT\s+INTO\b/i);
    expect(migrationSql).not.toMatch(/\bTRUNCATE\b/i);
    expect(migrationSql).not.toMatch(/\bDROP\s+(TABLE|COLUMN|INDEX|CONSTRAINT)\b/i);
  });

  it('matches the SiteImage/Sede fields declared in prisma/schema.prisma', () => {
    const siteImageModel = schemaPrisma.match(/model SiteImage \{[\s\S]*?\n\}/)?.[0] ?? '';
    const sedeModel = schemaPrisma.match(/model Sede \{[\s\S]*?\n\}/)?.[0] ?? '';

    expect(siteImageModel).toMatch(/sedeId\s+String\?/);
    expect(siteImageModel).toMatch(/sede\s+Sede\?\s+@relation\(fields: \[sedeId\], references: \[id\], onDelete: Cascade\)/);
    expect(siteImageModel).toMatch(/@@index\(\[sedeId, slot, position\]\)/);

    expect(sedeModel).toMatch(/siteTitle\s+String\?/);
    expect(sedeModel).toMatch(/contactEmail\s+String\?/);
    expect(sedeModel).toMatch(/phone\s+String\?/);
  });

  it('is the migration name referenced by scripts/start.sh', () => {
    expect(fs.existsSync(MIGRATION_DIR)).toBe(true);
    expect(startScript).toContain(`npx prisma migrate resolve --rolled-back ${MIGRATION_NAME}`);
  });
});
