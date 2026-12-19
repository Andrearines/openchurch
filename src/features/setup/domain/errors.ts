import type { FieldErrors } from './install-input';

export class ValidationError extends Error {
  readonly fields: FieldErrors;

  constructor(fields: FieldErrors) {
    super('Los datos de instalación no son válidos.');
    this.name = 'ValidationError';
    this.fields = fields;
  }
}

export class AlreadyInstalledError extends Error {
  constructor() {
    super('OpenChurch ya está instalado.');
    this.name = 'AlreadyInstalledError';
  }
}
