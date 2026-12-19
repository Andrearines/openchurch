export interface InvitationMessage {
  subject: string;
  text: string;
}

export function invitationEmail(
  link: string,
  opts: { name: string; churchName: string },
): InvitationMessage {
  return {
    subject: 'Tu invitación a OpenChurch',
    text: [
      `Hola ${opts.name}:`,
      '',
      `${opts.churchName} te invita a formar parte de su comunidad en OpenChurch.`,
      'Abre este enlace para elegir tu contraseña y activar tu cuenta:',
      link,
      '',
      'El enlace es de un solo uso y caduca en 7 días.',
      'Si no esperabas esta invitación, puedes ignorar este correo.',
      '',
      'OpenChurch',
    ].join('\n'),
  };
}
