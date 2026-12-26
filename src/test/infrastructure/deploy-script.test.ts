// @vitest-environment node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const REPO_ROOT = process.cwd();
const DEPLOY_SCRIPT = path.join(REPO_ROOT, 'scripts', 'deploy.sh');

const REQUIRED_CALLS = [
  'docker compose version',
  'docker info',
  'docker compose up -d --build',
  'docker compose ps',
  'docker compose logs app --tail=40',
];

interface StubScenario {
  composeVersionFails?: boolean;
  dockerInfoFails?: boolean;
  upFails?: boolean;
}

interface RunOptions {
  cwd?: string;
  envFile?: string;
  env?: Record<string, string>;
  input?: string;
  scenario?: StubScenario;
  emptyPath?: boolean;
}

interface RunResult {
  status: number | null;
  stdout: string;
  stderr: string;
  calls: string[];
  childEnv: Record<string, string>;
}

let tempRoot: string;
let binDir: string;
let runCounter = 0;

function writeStub(filePath: string, contents: string): void {
  fs.writeFileSync(filePath, contents, 'utf8');
  fs.chmodSync(filePath, 0o755);
}

function createDockerStub(dir: string): void {
  const stub = `#!/bin/sh
printf 'docker %s\\n' "$*" >> "$STUB_LOG"
case "$*" in
  "compose version")
    if [ "\${STUB_COMPOSE_VERSION_FAILS:-0}" = "1" ]; then exit 1; fi
    ;;
  "info")
    if [ "\${STUB_DOCKER_INFO_FAILS:-0}" = "1" ]; then exit 1; fi
    ;;
  "compose up -d --build")
    if [ "\${STUB_UP_FAILS:-0}" = "1" ]; then exit 1; fi
    if [ -n "\${STUB_ENV_LOG:-}" ]; then
      env | LC_ALL=C sort > "$STUB_ENV_LOG"
    fi
    ;;
esac
exit 0
`;
  writeStub(path.join(dir, 'docker'), stub);
}

function writeEnvFile(filePath: string, content: string, mode = 0o600): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
  fs.chmodSync(filePath, mode);
}

function readCalls(logFile: string): string[] {
  if (!fs.existsSync(logFile)) return [];
  return fs
    .readFileSync(logFile, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function readEnvLog(envLog: string): Record<string, string> {
  if (!fs.existsSync(envLog)) return {};
  const entries = fs
    .readFileSync(envLog, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const index = line.indexOf('=');
      return [line.slice(0, index), line.slice(index + 1)] as const;
    });
  return Object.fromEntries(entries);
}

function runDeploy(options: RunOptions = {}): RunResult {
  runCounter += 1;
  const logFile = path.join(tempRoot, `calls-${runCounter}.log`);
  const envLog = path.join(tempRoot, `env-${runCounter}.log`);
  const envFile = options.envFile ?? path.join(tempRoot, `missing-env-${runCounter}.env`);
  const emptyBinDir = path.join(tempRoot, 'empty-bin');
  fs.mkdirSync(emptyBinDir, { recursive: true });

  const childEnv: NodeJS.ProcessEnv = {
    PATH: options.emptyPath ? emptyBinDir : `${binDir}:${process.env.PATH ?? ''}`,
    HOME: tempRoot,
    LANG: 'C.UTF-8',
    NODE_ENV: 'test',
    OPENCHURCH_ENV_FILE: envFile,
    STUB_LOG: logFile,
    STUB_ENV_LOG: envLog,
    ...(options.scenario?.composeVersionFails ? { STUB_COMPOSE_VERSION_FAILS: '1' } : {}),
    ...(options.scenario?.dockerInfoFails ? { STUB_DOCKER_INFO_FAILS: '1' } : {}),
    ...(options.scenario?.upFails ? { STUB_UP_FAILS: '1' } : {}),
    ...(options.env ?? {}),
  };

  const result = spawnSync('/bin/bash', [DEPLOY_SCRIPT], {
    cwd: options.cwd ?? REPO_ROOT,
    encoding: 'utf8',
    input: options.input ?? '',
    env: childEnv,
  });

  return {
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    calls: readCalls(logFile),
    childEnv: readEnvLog(envLog),
  };
}

beforeEach(() => {
  tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'openchurch-deploy-'));
  binDir = path.join(tempRoot, 'bin');
  fs.mkdirSync(binDir, { recursive: true });
  createDockerStub(binDir);
  runCounter = 0;
});

afterEach(() => {
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

describe('scripts/deploy.sh static contract', () => {
  it('is an executable bash script with fail-fast and valid syntax', () => {
    const script = fs.readFileSync(DEPLOY_SCRIPT, 'utf8');
    expect(script.startsWith('#!/usr/bin/env bash\n')).toBe(true);
    expect(script).toContain('\nset -eu\n');
    expect(fs.statSync(DEPLOY_SCRIPT).mode & 0o111).not.toBe(0);

    const syntax = spawnSync('/bin/bash', ['-n', DEPLOY_SCRIPT], { encoding: 'utf8' });
    expect(syntax.status).toBe(0);
  });

  it('contains the required deploy flow and hidden input handling', () => {
    const script = fs.readFileSync(DEPLOY_SCRIPT, 'utf8');
    const required = [
      'docker compose up -d --build',
      'docker compose ps',
      'docker compose logs app --tail=40',
      'docker compose logs -f app',
      'OPENCHURCH_ENV_FILE',
      '/etc/openchurch/openchurch.env',
      'set -a',
      'set +a',
      'read -r -s',
      'chmod 600',
    ];
    for (const token of required) {
      expect(script).toContain(token);
    }
    for (const variable of [
      'POSTGRES_PASSWORD',
      'RUSTFS_ACCESS_KEY_ID',
      'RUSTFS_SECRET_ACCESS_KEY',
      'BREVO_API_KEY',
      'SMTP_FROM',
    ]) {
      expect(script).toContain(variable);
    }
    for (const removed of [
      'SMTP_HOST',
      'SMTP_USER',
      'SMTP_PASS',
      'smtp-relay.brevo.com',
    ]) {
      expect(script).not.toContain(removed);
    }
    expect(script).toContain("printf '%s=%q\\n'");
  });

  it('never uses tracing, prints secret values or runs destructive/prohibited commands', () => {
    const script = fs.readFileSync(DEPLOY_SCRIPT, 'utf8');
    const forbidden = [
      'set -x',
      'docker compose down',
      'down -v',
      'volume rm',
      'docker compose config',
      'migrate reset',
      'systemctl',
      'ufw',
      'iptables',
      'nginx',
      'caddy',
      'curl',
      'wget',
      'git',
      'qemu',
      'virt-install',
      'multipass',
      'ssh',
      'scp',
    ];
    for (const token of forbidden) {
      expect(script).not.toContain(token);
    }
    expect(script).not.toMatch(
      /\$(?:POSTGRES_PASSWORD|RUSTFS_ACCESS_KEY_ID|RUSTFS_SECRET_ACCESS_KEY|BREVO_API_KEY|SMTP_FROM)\b/,
    );
    for (const removed of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'smtp-relay.brevo.com']) {
      expect(script).not.toContain(removed);
    }
    expect(script).not.toMatch(/(?:>|>>)\s*\.env\b/);
  });
});

describe('scripts/deploy.sh runtime with stubbed docker', () => {
  const secretEnv = {
    POSTGRES_PASSWORD: 'DbSecret600',
    RUSTFS_ACCESS_KEY_ID: 'RustAccess600',
    RUSTFS_SECRET_ACCESS_KEY: 'RustSecret600',
    BREVO_API_KEY: 'BrevoApiKey600',
    SMTP_FROM: 'smtp-from@example.org',
  };

  function completeEnvFile(overrides: Record<string, string> = {}): string {
    const values = { ...secretEnv, ...overrides };
    return Object.entries(values)
      .map(([key, value]) => `${key}="${value}"`)
      .join('\n')
      .concat('\n');
  }

  it('loads a chmod 600 env file and deploys without prompting', () => {
    const envFile = path.join(tempRoot, 'server.env');
    writeEnvFile(envFile, completeEnvFile(), 0o600);
    const result = runDeploy({ envFile });

    expect(result.status).toBe(0);
    expect(result.calls).toEqual(REQUIRED_CALLS);
    expect(result.stderr).not.toContain('Contraseña de PostgreSQL (');
    expect(result.stderr).not.toContain('¿Guardar');
    expect(result.stdout).toContain('Usando POSTGRES_PASSWORD del entorno del servidor.');
    expect(result.stdout).toContain('Usando RUSTFS_ACCESS_KEY_ID del entorno del servidor.');
    expect(result.stdout).toContain('Usando RUSTFS_SECRET_ACCESS_KEY del entorno del servidor.');
    expect(result.stdout).toContain('Usando BREVO_API_KEY del entorno del servidor.');
    expect(result.stdout).toContain('Usando SMTP_FROM del entorno del servidor.');
    for (const secret of Object.values(secretEnv)) {
      expect(result.stdout).not.toContain(secret);
      expect(result.stderr).not.toContain(secret);
    }
    expect(result.childEnv.POSTGRES_PASSWORD).toBe(secretEnv.POSTGRES_PASSWORD);
  });

  it('accepts a chmod 400 env file', () => {
    const envFile = path.join(tempRoot, 'server-400.env');
    writeEnvFile(envFile, completeEnvFile(), 0o400);
    const result = runDeploy({ envFile });
    expect(result.status).toBe(0);
    expect(result.calls).toEqual(REQUIRED_CALLS);
    expect(result.stdout).not.toContain('¿Guardar');
  });

  it('uses exported environment variables without prompting when no file exists', () => {
    const result = runDeploy({ env: secretEnv });

    expect(result.status).toBe(0);
    expect(result.calls).toEqual(REQUIRED_CALLS);
    expect(result.stdout).toContain('Usando POSTGRES_PASSWORD del entorno del servidor.');
    expect(result.stdout).toContain('Usando RUSTFS_ACCESS_KEY_ID del entorno del servidor.');
    expect(result.stdout).toContain('Usando RUSTFS_SECRET_ACCESS_KEY del entorno del servidor.');
    expect(result.stdout).toContain('Usando BREVO_API_KEY del entorno del servidor.');
    expect(result.stdout).toContain('Usando SMTP_FROM del entorno del servidor.');
    expect(result.stderr).not.toContain('Contraseña de PostgreSQL (');
    expect(result.stderr).not.toContain('¿Guardar');
    for (const secret of Object.values(secretEnv)) {
      expect(result.stdout).not.toContain(secret);
      expect(result.stderr).not.toContain(secret);
    }
  });

  it('prompts hidden for missing PostgreSQL, RustFS and Brevo credentials without leaking values', () => {
    const envFile = path.join(tempRoot, 'partial.env');
    writeEnvFile(envFile, 'POSTGRES_USER="openchurch"\nPOSTGRES_DB="openchurch"\n', 0o600);
    const typed = {
      POSTGRES_PASSWORD: 'TypedDbSecret',
      RUSTFS_ACCESS_KEY_ID: 'TypedRustAccess',
      RUSTFS_SECRET_ACCESS_KEY: 'TypedRustSecret',
      BREVO_API_KEY: 'TypedBrevoApiKey',
      SMTP_FROM: 'typed-from@example.org',
    };
    const input = [
      typed.POSTGRES_PASSWORD,
      typed.RUSTFS_ACCESS_KEY_ID,
      typed.RUSTFS_SECRET_ACCESS_KEY,
      typed.BREVO_API_KEY,
      typed.SMTP_FROM,
      'n',
    ].join('\n');

    const result = runDeploy({ envFile, input: `${input}\n` });

    expect(result.status).toBe(0);
    expect(result.calls).toEqual(REQUIRED_CALLS);
    expect(result.stderr).toContain('Contraseña de PostgreSQL (POSTGRES_PASSWORD): ');
    expect(result.stderr).toContain('Clave de acceso de RustFS (RUSTFS_ACCESS_KEY_ID): ');
    expect(result.stderr).toContain('Clave secreta de RustFS (RUSTFS_SECRET_ACCESS_KEY): ');
    expect(result.stderr).toContain('Clave API de Brevo (API key) (BREVO_API_KEY): ');
    expect(result.stderr).toContain('Remitente verificado (SMTP_FROM) (SMTP_FROM): ');
    expect(result.stderr).not.toContain('Usuario SMTP de Brevo');
    expect(result.stderr).not.toContain('Clave SMTP de Brevo');
    expect(result.stderr).not.toContain('SMTP_HOST');
    expect(result.stdout).toContain('no se guardaron');
    for (const secret of Object.values(typed)) {
      expect(result.stdout).not.toContain(secret);
      expect(result.stderr).not.toContain(secret);
      expect(result.calls.join('\n')).not.toContain(secret);
    }
    expect(result.childEnv.POSTGRES_PASSWORD).toBe(typed.POSTGRES_PASSWORD);
    expect(result.childEnv.RUSTFS_ACCESS_KEY_ID).toBe(typed.RUSTFS_ACCESS_KEY_ID);
    expect(result.childEnv.RUSTFS_SECRET_ACCESS_KEY).toBe(typed.RUSTFS_SECRET_ACCESS_KEY);
    expect(result.childEnv.BREVO_API_KEY).toBe(typed.BREVO_API_KEY);
    expect(result.childEnv.SMTP_FROM).toBe(typed.SMTP_FROM);
    expect(result.childEnv.SMTP_HOST).toBeUndefined();
    expect(result.childEnv.SMTP_USER).toBeUndefined();
    expect(result.childEnv.SMTP_PASS).toBeUndefined();
    expect(fs.readFileSync(envFile, 'utf8')).not.toContain(typed.POSTGRES_PASSWORD);
  });

  it('does not set SMTP_HOST and prompts only for missing Brevo API data', () => {
    const envFile = path.join(tempRoot, 'db-rustfs.env');
    writeEnvFile(
      envFile,
      [
        'POSTGRES_PASSWORD="DbOnly"',
        'RUSTFS_ACCESS_KEY_ID="RustAccessOnly"',
        'RUSTFS_SECRET_ACCESS_KEY="RustSecretOnly"',
        '',
      ].join('\n'),
      0o600,
    );
    const input = 'BrevoApiOnly\nbrevo-from@example.org\nn\n';
    const result = runDeploy({ envFile, input });

    expect(result.status).toBe(0);
    expect(result.calls).toEqual(REQUIRED_CALLS);
    expect(result.stdout).toContain('Usando POSTGRES_PASSWORD del entorno del servidor.');
    expect(result.stdout).not.toContain('smtp-relay.brevo.com');
    expect(result.stdout).not.toContain('SMTP_HOST');
    expect(result.stderr).not.toContain('Contraseña de PostgreSQL (');
    expect(result.stderr).not.toContain('SMTP_HOST');
    expect(result.stderr).toContain('Clave API de Brevo (API key) (BREVO_API_KEY): ');
    expect(result.stderr).toContain('Remitente verificado (SMTP_FROM) (SMTP_FROM): ');
    expect(result.childEnv.BREVO_API_KEY).toBe('BrevoApiOnly');
    expect(result.childEnv.SMTP_FROM).toBe('brevo-from@example.org');
    expect(result.childEnv.SMTP_HOST).toBeUndefined();
    expect(result.childEnv.SMTP_USER).toBeUndefined();
    expect(result.childEnv.SMTP_PASS).toBeUndefined();
    for (const secret of ['DbOnly', 'RustAccessOnly', 'RustSecretOnly', 'BrevoApiOnly']) {
      expect(result.stdout).not.toContain(secret);
      expect(result.stderr).not.toContain(secret);
    }
  });

  it('aborts without deploying when the prompted BREVO_API_KEY is empty', () => {
    const envFile = path.join(tempRoot, 'brevo-empty.env');
    writeEnvFile(
      envFile,
      [
        'POSTGRES_PASSWORD="DbOnly"',
        'RUSTFS_ACCESS_KEY_ID="RustAccessOnly"',
        'RUSTFS_SECRET_ACCESS_KEY="RustSecretOnly"',
        '',
      ].join('\n'),
      0o600,
    );
    const result = runDeploy({ envFile, input: '\n' });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('BREVO_API_KEY no puede estar vacío.');
    expect(result.calls).not.toContain('docker compose up -d --build');
  });

  it('aborts without deploying on EOF at the BREVO_API_KEY prompt', () => {
    const envFile = path.join(tempRoot, 'brevo-eof.env');
    writeEnvFile(
      envFile,
      [
        'POSTGRES_PASSWORD="DbOnly"',
        'RUSTFS_ACCESS_KEY_ID="RustAccessOnly"',
        'RUSTFS_SECRET_ACCESS_KEY="RustSecretOnly"',
        '',
      ].join('\n'),
      0o600,
    );
    const result = runDeploy({ envFile, input: '' });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('No se pudo leer BREVO_API_KEY (entrada cerrada).');
    expect(result.calls).not.toContain('docker compose up -d --build');
  });

  it('aborts without deploying when a prompted credential is empty', () => {
    const envFile = path.join(tempRoot, 'empty-answer.env');
    const result = runDeploy({ envFile, input: '\n' });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('POSTGRES_PASSWORD no puede estar vacío.');
    expect(result.calls).not.toContain('docker compose up -d --build');
  });

  it('aborts without deploying on EOF at the first prompt', () => {
    const envFile = path.join(tempRoot, 'eof.env');
    const result = runDeploy({ envFile, input: '' });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('No se pudo leer POSTGRES_PASSWORD (entrada cerrada).');
    expect(result.calls).not.toContain('docker compose up -d --build');
  });

  it('saves prompted credentials with chmod 600 and a second run asks nothing', () => {
    const envFile = path.join(tempRoot, 'server-config', 'openchurch.env');
    const typed = {
      POSTGRES_PASSWORD: 'Saved Db Pass 123',
      RUSTFS_ACCESS_KEY_ID: 'Saved Rust Access',
      RUSTFS_SECRET_ACCESS_KEY: 'Saved Rust Secret',
      BREVO_API_KEY: 'Saved Brevo Api Key',
      SMTP_FROM: 'saved-from@example.org',
    };
    const firstInput = [
      typed.POSTGRES_PASSWORD,
      typed.RUSTFS_ACCESS_KEY_ID,
      typed.RUSTFS_SECRET_ACCESS_KEY,
      typed.BREVO_API_KEY,
      typed.SMTP_FROM,
      's',
    ].join('\n');

    const first = runDeploy({ envFile, input: `${firstInput}\n` });
    expect(first.status).toBe(0);
    expect(first.calls).toEqual(REQUIRED_CALLS);
    expect(fs.existsSync(envFile)).toBe(true);
    expect(fs.statSync(envFile).mode & 0o777).toBe(0o600);
    const savedContents = fs.readFileSync(envFile, 'utf8');
    for (const key of Object.keys(typed)) {
      expect(savedContents).toContain(`${key}=`);
    }
    for (const removed of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS']) {
      expect(savedContents).not.toContain(removed);
    }
    for (const value of Object.values(typed)) {
      expect(first.stdout).not.toContain(value);
      expect(first.stderr).not.toContain(value);
    }
    expect(fs.existsSync(path.join(REPO_ROOT, '.env'))).toBe(false);

    const second = runDeploy({ envFile, input: '' });
    expect(second.status).toBe(0);
    expect(second.calls).toEqual(REQUIRED_CALLS);
    expect(second.stderr).not.toContain('Contraseña de PostgreSQL (');
    expect(second.stderr).not.toContain('¿Guardar');
    expect(second.childEnv.POSTGRES_PASSWORD).toBe(typed.POSTGRES_PASSWORD);
    expect(second.childEnv.RUSTFS_ACCESS_KEY_ID).toBe(typed.RUSTFS_ACCESS_KEY_ID);
    expect(second.childEnv.RUSTFS_SECRET_ACCESS_KEY).toBe(typed.RUSTFS_SECRET_ACCESS_KEY);
    expect(second.childEnv.BREVO_API_KEY).toBe(typed.BREVO_API_KEY);
    expect(second.childEnv.SMTP_FROM).toBe(typed.SMTP_FROM);
    expect(second.childEnv.SMTP_HOST).toBeUndefined();
    expect(second.childEnv.SMTP_USER).toBeUndefined();
    expect(second.childEnv.SMTP_PASS).toBeUndefined();
    for (const value of Object.values(typed)) {
      expect(second.stdout).not.toContain(value);
      expect(second.stderr).not.toContain(value);
    }
  });

  it('does not create the env file when the user declines to save', () => {
    const envFile = path.join(tempRoot, 'declined.env');
    const input = [
      'DeclinedDb',
      'DeclinedRustAccess',
      'DeclinedRustSecret',
      'DeclinedBrevoApiKey',
      'declined-from@example.org',
      'n',
    ].join('\n');
    const result = runDeploy({ envFile, input: `${input}\n` });

    expect(result.status).toBe(0);
    expect(fs.existsSync(envFile)).toBe(false);
    expect(result.calls).toEqual(REQUIRED_CALLS);
    expect(result.stdout).toContain('no se guardaron');
    for (const secret of [
      'DeclinedDb',
      'DeclinedRustAccess',
      'DeclinedRustSecret',
      'DeclinedBrevoApiKey',
    ]) {
      expect(result.stdout).not.toContain(secret);
      expect(result.stderr).not.toContain(secret);
    }
  });

  it('aborts before prompting or deploying when an existing env file has open permissions', () => {
    const envFile = path.join(tempRoot, 'open-perms.env');
    writeEnvFile(envFile, completeEnvFile(), 0o644);
    const result = runDeploy({ envFile, input: '\n' });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('chmod 600');
    expect(result.stderr).not.toContain('Contraseña de PostgreSQL (');
    expect(result.calls).not.toContain('docker compose up -d --build');
  });

  it('fails cleanly when docker is not installed', () => {
    const result = runDeploy({ emptyPath: true, env: secretEnv });
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('Docker no está instalado');
    expect(result.calls).toEqual([]);
  });

  it('fails without deploying when docker compose version fails', () => {
    const result = runDeploy({ env: secretEnv, scenario: { composeVersionFails: true } });
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Docker Compose ('docker compose') no está disponible.");
    expect(result.calls).toEqual(['docker compose version']);
  });

  it('fails without deploying when the docker daemon is unavailable', () => {
    const result = runDeploy({ env: secretEnv, scenario: { dockerInfoFails: true } });
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('El daemon de Docker no está accesible');
    expect(result.calls).toEqual(['docker compose version', 'docker info']);
  });

  it('fails without invoking docker when run outside the project root', () => {
    const outside = path.join(tempRoot, 'outside');
    fs.mkdirSync(outside, { recursive: true });
    const result = runDeploy({ cwd: outside, env: secretEnv });
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('Ejecuta este script desde la raíz del proyecto');
    expect(result.calls).toEqual([]);
  });

  it('warns about a project .env without reading, modifying or printing it', () => {
    const projectDir = path.join(tempRoot, 'project');
    fs.mkdirSync(projectDir, { recursive: true });
    fs.copyFileSync(path.join(REPO_ROOT, 'docker-compose.yml'), path.join(projectDir, 'docker-compose.yml'));
    fs.copyFileSync(path.join(REPO_ROOT, 'Dockerfile'), path.join(projectDir, 'Dockerfile'));
    const envFile = path.join(tempRoot, 'no-file.env');
    const dotEnvContents = 'POSTGRES_PASSWORD="ProjectDotEnvSecret"\n';
    fs.writeFileSync(path.join(projectDir, '.env'), dotEnvContents, 'utf8');

    const result = runDeploy({ cwd: projectDir, envFile, env: secretEnv });

    expect(result.status).toBe(0);
    expect(result.calls).toEqual(REQUIRED_CALLS);
    expect(result.stderr).toContain('existe .env en la raíz del proyecto');
    expect(result.stdout).not.toContain('ProjectDotEnvSecret');
    expect(result.stderr).not.toContain('ProjectDotEnvSecret');
    expect(fs.readFileSync(path.join(projectDir, '.env'), 'utf8')).toBe(dotEnvContents);
  });
});
