import { describe, expect, it } from 'vitest';
import { isActiveScope, scopeLabel, scopeSedeId, SCOPE_COOKIE_NAME } from '../active-scope';

describe('ActiveScope', () => {
  it('usa la cookie openchurch_scope', () => {
    expect(SCOPE_COOKIE_NAME).toBe('openchurch_scope');
  });

  it('valida la forma del ámbito', () => {
    expect(isActiveScope({ kind: 'global' })).toBe(true);
    expect(
      isActiveScope({ kind: 'sede', slug: 'a', sedeId: 'sede-1', name: 'Sede A' }),
    ).toBe(true);
    expect(isActiveScope({ kind: 'sede', slug: 'a' })).toBe(false);
    expect(isActiveScope(null)).toBe(false);
    expect(isActiveScope('global')).toBe(false);
  });

  it('expone sedeId y etiqueta para la UI', () => {
    expect(scopeSedeId({ kind: 'global' })).toBeNull();
    expect(scopeSedeId({ kind: 'sede', slug: 'a', sedeId: 'sede-1', name: 'Sede A' })).toBe(
      'sede-1',
    );
    expect(scopeLabel({ kind: 'global' })).toBe('Global');
    expect(scopeLabel({ kind: 'sede', slug: 'a', sedeId: 'sede-1', name: 'Sede A' })).toBe('Sede A');
  });
});
