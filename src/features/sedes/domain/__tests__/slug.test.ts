import { describe, expect, it } from 'vitest';
import { SlugService } from '../slug';

describe('SlugService', () => {
  const service = new SlugService();

  it('normaliza acentos, mayúsculas y espacios', () => {
    expect(service.normalize('Sede Cántico Nuevo!')).toBe('sede-cantico-nuevo');
    expect(service.normalize('  Iglesia   del Valle  ')).toBe('iglesia-del-valle');
  });

  it('valida el formato resultante', () => {
    expect(service.isValid('sede-norte')).toBe(true);
    expect(service.isValid('Sede-Norte')).toBe(false);
    expect(service.isValid('-sede')).toBe(false);
    expect(service.isValid('sede--norte')).toBe(false);
  });
});
