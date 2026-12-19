import { describe, expect, it } from 'vitest';
import type { InstallInput } from './install-input';
import { slugify, validateInstallInput } from './install-input';

function validInput(): InstallInput {
  return {
    churchName: 'Iglesia Gracia',
    contactEmail: 'hola@gracia.org',
    phone: '',
    currency: 'USD',
    timezone: 'America/Bogota',
    sedeName: 'Templo principal',
    sedeSlug: 'templo-principal',
    location: 'Centro',
    pastorName: 'Ana Pérez',
    pastorEmail: 'pastor@gracia.org',
    adminName: 'Luis Gómez',
    adminEmail: 'admin@gracia.org',
    adminPassword: 'contraseña-segura',
    adminPasswordConfirm: 'contraseña-segura',
  };
}

describe('validateInstallInput', () => {
  it('acepta un asistente completo y válido', () => {
    expect(validateInstallInput(validInput())).toEqual({});
  });

  it('rechaza correos inválidos en contacto, pastor y administrador', () => {
    const input = validInput();
    input.contactEmail = 'sin-arroba';
    input.pastorEmail = 'pastor@';
    input.adminEmail = 'correo raro';

    const errors = validateInstallInput(input);
    expect(errors.contactEmail).toBeDefined();
    expect(errors.pastorEmail).toBeDefined();
    expect(errors.adminEmail).toBeDefined();
  });

  it('rechaza contraseñas cortas y confirmaciones distintas', () => {
    const input = validInput();
    input.adminPassword = 'corta';
    input.adminPasswordConfirm = 'otra-cosa';

    const errors = validateInstallInput(input);
    expect(errors.adminPassword).toMatch(/8 caracteres/);
    expect(errors.adminPasswordConfirm).toMatch(/no coinciden/);
  });

  it('rechaza slugs con mayúsculas o espacios', () => {
    const input = validInput();
    input.sedeSlug = 'Templo Principal';

    expect(validateInstallInput(input).sedeSlug).toBeDefined();
  });

  it('rechaza una moneda fuera de la lista', () => {
    const input = validInput();
    input.currency = 'BTC';

    expect(validateInstallInput(input).currency).toBeDefined();
  });

  it('marca los campos obligatorios vacíos', () => {
    const input = validInput();
    input.churchName = '  ';
    input.sedeName = '';
    input.pastorName = '';
    input.adminName = '';

    const errors = validateInstallInput(input);
    expect(Object.keys(errors).sort()).toEqual([
      'adminName',
      'churchName',
      'pastorName',
      'sedeName',
    ]);
  });
});

describe('slugify', () => {
  it('normaliza acentos, espacios y mayúsculas', () => {
    expect(slugify('Iglesia Comunidad de Gracia')).toBe('iglesia-comunidad-de-gracia');
    expect(slugify('Sede Catedral San José')).toBe('sede-catedral-san-jose');
  });
});
