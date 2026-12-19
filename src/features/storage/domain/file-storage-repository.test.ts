import { describe, expect, it } from 'vitest';
import { parseRange } from './file-storage-repository';

describe('parseRange', () => {
  it('interpreta rangos con inicio y fin', () => {
    expect(parseRange('bytes=0-499')).toEqual({ start: 0, end: 499 });
  });

  it('interpreta rangos abiertos', () => {
    expect(parseRange('bytes=500-')).toEqual({ start: 500 });
  });

  it('ignora cabeceras ausentes o inválidas', () => {
    expect(parseRange(null)).toBeNull();
    expect(parseRange('bytes=abc-def')).toBeNull();
    expect(parseRange('bytes=10-5')).toBeNull();
    expect(parseRange('items=0-5')).toBeNull();
  });
});
