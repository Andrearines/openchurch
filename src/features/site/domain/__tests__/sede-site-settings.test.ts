import { describe, expect, it } from 'vitest';
import {
  MAX_SEDE_CONTACT_EMAIL_LENGTH,
  MAX_SEDE_PHONE_LENGTH,
  MAX_SEDE_SITE_TITLE_LENGTH,
  resolveSedeSiteTexts,
  validateSedeSiteSettings,
} from '../sede-site-settings';

const church = {
  name: 'Iglesia Gracia',
  contactEmail: 'hola@gracia.org',
  phone: '+57 300 123 4567',
};

const sede = {
  name: 'Templo Principal',
  siteTitle: null,
  contactEmail: null,
  phone: null,
};

describe('validateSedeSiteSettings', () => {
  it('normaliza espacios y convierte campos vacíos en null', () => {
    expect(
      validateSedeSiteSettings({ siteTitle: '   ', contactEmail: ' ', phone: '   ' }),
    ).toEqual({
      fields: { siteTitle: null, contactEmail: null, phone: null },
    });

    expect(
      validateSedeSiteSettings({
        siteTitle: '  Sede Norte  ',
        contactEmail: ' norte@gracia.org ',
        phone: ' +57 300 000 0000 ',
      }),
    ).toEqual({
      fields: {
        siteTitle: 'Sede Norte',
        contactEmail: 'norte@gracia.org',
        phone: '+57 300 000 0000',
      },
    });
  });

  it('rechaza un correo no vacío inválido', () => {
    expect(
      validateSedeSiteSettings({
        siteTitle: '',
        contactEmail: 'no-es-correo',
        phone: '',
      }),
    ).toEqual({ error: 'Escribe un correo de contacto válido.' });
  });

  it('rechaza longitudes excesivas', () => {
    expect(
      validateSedeSiteSettings({
        siteTitle: 'x'.repeat(MAX_SEDE_SITE_TITLE_LENGTH + 1),
        contactEmail: '',
        phone: '',
      }),
    ).toMatchObject({ error: /nombre visible/ });

    expect(
      validateSedeSiteSettings({
        siteTitle: '',
        contactEmail: `${'x'.repeat(MAX_SEDE_CONTACT_EMAIL_LENGTH)}@a.co`,
        phone: '',
      }),
    ).toMatchObject({ error: /correo/ });

    expect(
      validateSedeSiteSettings({
        siteTitle: '',
        contactEmail: '',
        phone: '9'.repeat(MAX_SEDE_PHONE_LENGTH + 1),
      }),
    ).toMatchObject({ error: /teléfono/ });
  });
});

describe('resolveSedeSiteTexts', () => {
  it('usa los textos propios de la sede cuando existen', () => {
    expect(
      resolveSedeSiteTexts(
        {
          name: 'Templo Principal',
          siteTitle: 'Comunidad del Norte',
          contactEmail: 'norte@gracia.org',
          phone: '+57 300 999 9999',
        },
        church,
      ),
    ).toEqual({
      name: 'Comunidad del Norte',
      contactEmail: 'norte@gracia.org',
      phone: '+57 300 999 9999',
    });
  });

  it('cae a Sede.name y al contacto global cuando la sede no define campos', () => {
    expect(resolveSedeSiteTexts(sede, church)).toEqual({
      name: 'Templo Principal',
      contactEmail: 'hola@gracia.org',
      phone: '+57 300 123 4567',
    });
  });

  it('trata textos en blanco como vacíos y conserva el respaldo', () => {
    expect(
      resolveSedeSiteTexts({ ...sede, siteTitle: '   ', contactEmail: '  ', phone: '  ' }, church),
    ).toEqual({
      name: 'Templo Principal',
      contactEmail: 'hola@gracia.org',
      phone: '+57 300 123 4567',
    });
  });
});
