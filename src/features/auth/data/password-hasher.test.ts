import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password-hasher';

describe('password-hasher', () => {
  it('guarda un hash scrypt con salt y verifica la contraseña correcta', async () => {
    const stored = await hashPassword('contraseña-segura');

    expect(stored).toMatch(/^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/);
    await expect(verifyPassword('contraseña-segura', stored)).resolves.toBe(true);
  });

  it('rechaza una contraseña incorrecta', async () => {
    const stored = await hashPassword('contraseña-segura');

    await expect(verifyPassword('otra-contraseña', stored)).resolves.toBe(false);
  });

  it('usa un salt distinto en cada hash', async () => {
    const first = await hashPassword(' igual ');
    const second = await hashPassword(' igual ');

    expect(first).not.toBe(second);
  });

  it('rechaza formatos de hash desconocidos', async () => {
    await expect(verifyPassword('secreto', 'md5:abc')).resolves.toBe(false);
    await expect(verifyPassword('secreto', 'scrypt:abc')).resolves.toBe(false);
  });
});
