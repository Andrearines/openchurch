import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import nextConfig from '../../../../next.config';

describe('límite de Server Actions', () => {
  it('sube a 6mb para admitir imágenes de hasta 5 MB; el audio no viaja por Server Action', () => {
    expect(nextConfig.experimental?.serverActions?.bodySizeLimit).toBe('6mb');
  });

  it('el runner de Docker incluye next.config.ts para no caer al default de 1 MB', () => {
    const dockerfile = fs.readFileSync(path.join(process.cwd(), 'Dockerfile'), 'utf8');
    expect(dockerfile).toContain('COPY --from=builder /app/next.config.ts ./next.config.ts');
  });
});
