import { describe, expect, it } from 'vitest';
import nextConfig from '../../../../next.config';

describe('límite de Server Actions', () => {
  it('sigue en 3mb: el audio no viaja por Server Action', () => {
    expect(nextConfig.experimental?.serverActions?.bodySizeLimit).toBe('3mb');
  });
});
