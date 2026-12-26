import { afterEach, describe, expect, it, vi } from 'vitest';
import { BrevoApiMailer } from '../../data/mailer';
import {
  activeInvitation,
  makeInvitationRepository,
  makeMailer,
  makeUserRepository,
  NOW,
  pastor,
  superadmin,
} from '../../__tests__/fixtures';
import { hashInvitationToken } from '../../domain/invitation';
import { ForbiddenError } from '../../domain/authorize-invite';
import { inviteUser } from '../invite-user';

const input = {
  name: '  María Ruiz  ',
  email: '  MARIA@Gracia.org  ',
  sedeId: 'sede-1',
  role: 'ADMIN',
  churchName: 'Iglesia Gracia',
};

describe('inviteUser', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('crea una invitación pendiente con hash y devuelve el enlace copiable', async () => {
    const { store, repository } = makeInvitationRepository();

    const result = await inviteUser(superadmin, input, {
      invitations: repository,
      users: makeUserRepository(),
      mailer: null,
      origin: 'http://localhost:8000',
      now: NOW,
    });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.link).toMatch(/^http:\/\/localhost:8000\/invitacion\/.+/);
    expect(result.emailSent).toBe(false);
    expect(store).toHaveLength(1);
    expect(store[0]).toMatchObject({
      email: 'maria@gracia.org',
      name: 'María Ruiz',
      status: 'pending',
      sedeId: 'sede-1',
      role: 'ADMIN',
    });
    expect(store[0].tokenHash).not.toBe(result.link.split('/').pop());
    expect(hashInvitationToken(result.link.split('/').pop() ?? '')).toBe(store[0].tokenHash);
  });

  it('envía el correo cuando hay mailer y el texto incluye el enlace', async () => {
    const { repository } = makeInvitationRepository();
    const { mailer, sent } = makeMailer();

    const result = await inviteUser(superadmin, input, {
      invitations: repository,
      users: makeUserRepository(),
      mailer,
      origin: 'http://localhost:8000',
      now: NOW,
    });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.emailSent).toBe(true);
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe('maria@gracia.org');
    expect(sent[0].text).toContain(result.link);
    expect(sent[0].text).toContain('OpenChurch');
  });

  it('si el correo falla mantiene la invitación y no filtra secretos', async () => {
    const { store, repository } = makeInvitationRepository();
    const { mailer } = makeMailer(true);

    const result = await inviteUser(superadmin, input, {
      invitations: repository,
      users: makeUserRepository(),
      mailer,
      origin: 'http://localhost:8000',
      now: NOW,
    });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.link).toBeTruthy();
    expect(result.emailSent).toBe(false);
    expect(result.emailError).toMatch(/Comparte el enlace manualmente/);
    expect(result.emailError).not.toMatch(/secreto|SMTP_PASS/i);
    expect(store).toHaveLength(1);
  });

  it('sin mailer solo entrega el enlace', async () => {
    const { repository } = makeInvitationRepository();
    const result = await inviteUser(superadmin, input, {
      invitations: repository,
      users: makeUserRepository(),
      mailer: null,
      origin: 'http://localhost:8000',
      now: NOW,
    });

    expect(result).toMatchObject({ status: 'ok', emailSent: false, emailError: null });
  });

  it('con BrevoApiMailer real y 201 marca emailSent y envía el enlace en textContent', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 201 });
    vi.stubGlobal('fetch', fetchMock);
    const { store, repository } = makeInvitationRepository();
    const mailer = new BrevoApiMailer({
      apiKey: 'xkeysib-clave-prueba',
      from: 'hola@gracia.org',
    });

    const result = await inviteUser(superadmin, input, {
      invitations: repository,
      users: makeUserRepository(),
      mailer,
      origin: 'http://localhost:8000',
      now: NOW,
    });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.emailSent).toBe(true);
    expect(result.emailError).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(init.headers).toMatchObject({
      'api-key': 'xkeysib-clave-prueba',
      'content-type': 'application/json',
    });
    const body = JSON.parse(init.body as string);
    expect(body.to).toEqual([{ email: 'maria@gracia.org' }]);
    expect(body.sender).toEqual({ email: 'hola@gracia.org' });
    expect(body.textContent).toContain(result.link);
    expect(body.textContent).toContain('OpenChurch');
    expect(store).toHaveLength(1);
    expect(store[0]).toMatchObject({ status: 'pending', email: 'maria@gracia.org' });
  });

  it('con BrevoApiMailer real y fallo de fetch conserva invitación y enlace sin filtrar la API key', async () => {
    const fetchMock = vi.fn().mockRejectedValue(
      new TypeError('fetch failed con xkeysib-clave-prueba'),
    );
    vi.stubGlobal('fetch', fetchMock);
    const { store, repository } = makeInvitationRepository();
    const mailer = new BrevoApiMailer({
      apiKey: 'xkeysib-clave-prueba',
      from: 'hola@gracia.org',
    });

    const result = await inviteUser(superadmin, input, {
      invitations: repository,
      users: makeUserRepository(),
      mailer,
      origin: 'http://localhost:8000',
      now: NOW,
    });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.link).toMatch(/^http:\/\/localhost:8000\/invitacion\/.+/);
    expect(result.emailSent).toBe(false);
    expect(result.emailError).toMatch(/Comparte el enlace manualmente/);
    expect(result.emailError).not.toContain('xkeysib-clave-prueba');
    expect(result.emailError).not.toContain('BREVO_API_KEY');
    expect(result.emailError).not.toContain('fetch failed');
    expect(store).toHaveLength(1);
    expect(store[0]).toMatchObject({ status: 'pending', email: 'maria@gracia.org' });
  });

  it('rechaza correo ya existente y duplicados pendientes sin escribir', async () => {
    const { store, repository } = makeInvitationRepository([
      activeInvitation({ email: 'maria@gracia.org' }),
    ]);
    const deps = {
      invitations: repository,
      users: makeUserRepository(),
      mailer: null,
      origin: 'http://localhost:8000',
      now: NOW,
    };

    const existing = await inviteUser(superadmin, input, {
      ...deps,
      users: makeUserRepository(['MARIA@gracia.org']),
    });
    expect(existing).toMatchObject({ status: 'duplicate', error: /Ya existe un usuario/ });

    const duplicate = await inviteUser(superadmin, input, deps);
    expect(duplicate).toMatchObject({ status: 'duplicate', error: /invitación pendiente/ });
    expect(store).toHaveLength(1);
  });

  it('rechaza a un no superadmin y roles no permitidos sin escribir', async () => {
    const { store, repository } = makeInvitationRepository();
    const deps = {
      invitations: repository,
      users: makeUserRepository(),
      mailer: null,
      origin: 'http://localhost:8000',
      now: NOW,
    };

    await expect(inviteUser(pastor, input, deps)).rejects.toBeInstanceOf(ForbiddenError);
    const badRole = await inviteUser(superadmin, { ...input, role: 'SUPERADMIN' }, deps);
    expect(badRole.status).toBe('invalid');
    expect(store).toHaveLength(0);
  });
});
