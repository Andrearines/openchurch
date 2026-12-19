import { describe, expect, it } from 'vitest';
import { settingsFixture, settingsInput } from '../../__tests__/fixtures';
import { siteSettingsLogoUrl, validateSiteSettings } from '../site-settings';

describe('SiteSettings', () => {
  it('valida los campos reales y normaliza espacios', () => {
    const result = validateSiteSettings({ ...settingsInput, name: '  Iglesia Renovada  ' });

    expect(result).toEqual({ fields: { ...settingsInput, name: 'Iglesia Renovada' } });
  });

  it('rechaza correo, moneda y zona horaria inválidos', () => {
    expect(validateSiteSettings({ ...settingsInput, contactEmail: 'no-correo' })).toMatchObject({
      error: /correo/,
    });
    expect(validateSiteSettings({ ...settingsInput, currency: 'XXX' })).toMatchObject({
      error: /moneda/,
    });
    expect(validateSiteSettings({ ...settingsInput, timezone: '   ' })).toMatchObject({
      error: /zona horaria/i,
    });
  });

  it('compone la URL del logo desde RustFS', () => {
    expect(siteSettingsLogoUrl(settingsFixture)).toBe('/api/assets/logos/antiguo.png');
    expect(siteSettingsLogoUrl({ ...settingsFixture, logoKey: null })).toBeNull();
  });
});
