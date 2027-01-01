import { describe, expect, it } from 'vitest';
import nextConfig from '../../../../next.config';

describe('límite de Server Actions', () => {
  it('sube a 6mb para admitir imágenes de hasta 5 MB; el audio no viaja por Server Action', () => {
    expect(nextConfig.experimental?.serverActions?.bodySizeLimit).toBe('6mb');
  });
});
