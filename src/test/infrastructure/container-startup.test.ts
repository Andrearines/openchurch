// @vitest-environment node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const REPO_ROOT = process.cwd();
const START_SCRIPT = path.join(REPO_ROOT, 'scripts', 'start.sh');
const DOCKERFILE = path.join(REPO_ROOT, 'Dockerfile');
const COMPOSE_FILE = path.join(REPO_ROOT, 'docker-compose.yml');
const FAILED_MIGRATION = '20261226000000_site_personalization_per_sede';

interface Scenario {
  firstDeployFails?: boolean;
  secondDeployFails?: boolean;
  resolveFails?: boolean;
}

interface RunResult {
  status: number | null;
  stdout: string;
  stderr: string;
  calls: string[];
  stubDir: string;
}

let tempRoot: string;

function writeStub(filePath: string, contents: string): void {
  fs.writeFileSync(filePath, contents, 'utf8');
  fs.chmodSync(filePath, 0o755);
}

function createStubs(binDir: string, scenario: Scenario): void {
  const npxStub = `#!/bin/sh
echo "npx $*" >> "$STUB_LOG"
if [ "$*" = "prisma migrate deploy" ]; then
  count=0
  if [ -f "$STUB_DIR/deploy-count" ]; then
    count=$(cat "$STUB_DIR/deploy-count")
  fi
  count=$((count + 1))
  echo "$count" > "$STUB_DIR/deploy-count"
  if [ "$count" -eq 1 ] && [ "$STUB_FIRST_DEPLOY_FAILS" = "1" ]; then
    exit 1
  fi
  if [ "$count" -ge 2 ] && [ "$STUB_SECOND_DEPLOY_FAILS" = "1" ]; then
    exit 1
  fi
  exit 0
fi
if [ "$*" = "prisma migrate resolve --rolled-back ${FAILED_MIGRATION}" ]; then
  if [ "$STUB_RESOLVE_FAILS" = "1" ]; then
    exit 1
  fi
  exit 0
fi
if [ "$*" = "prisma generate" ]; then
  exit 0
fi
exit 0
`;
  const npmStub = `#!/bin/sh
echo "npm $*" >> "$STUB_LOG"
exit 0
`;
  writeStub(path.join(binDir, 'npx'), npxStub);
  writeStub(path.join(binDir, 'npm'), npmStub);

  fs.writeFileSync(
    path.join(binDir, 'scenario.json'),
    JSON.stringify({
      first: scenario.firstDeployFails ? '1' : '0',
      second: scenario.secondDeployFails ? '1' : '0',
      resolve: scenario.resolveFails ? '1' : '0',
    }),
    'utf8',
  );
}

function runStartScenario(scenario: Scenario): RunResult {
  const binDir = path.join(tempRoot, 'bin');
  const stubDir = path.join(tempRoot, 'state');
  const logFile = path.join(tempRoot, 'calls.log');
  fs.mkdirSync(binDir, { recursive: true });
  fs.mkdirSync(stubDir, { recursive: true });
  createStubs(binDir, scenario);

  const result = spawnSync('/bin/sh', [START_SCRIPT], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${binDir}:${process.env.PATH ?? ''}`,
      STUB_LOG: logFile,
      STUB_DIR: stubDir,
      STUB_FIRST_DEPLOY_FAILS: scenario.firstDeployFails ? '1' : '0',
      STUB_SECOND_DEPLOY_FAILS: scenario.secondDeployFails ? '1' : '0',
      STUB_RESOLVE_FAILS: scenario.resolveFails ? '1' : '0',
      PORT: '3999',
    },
  });

  const calls = fs.existsSync(logFile)
    ? fs
        .readFileSync(logFile, 'utf8')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
    : [];

  return {
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    calls,
    stubDir,
  };
}

function appServiceBlock(compose: string): string {
  const start = compose.indexOf('\n  app:');
  expect(start).toBeGreaterThanOrEqual(0);
  const rest = compose.slice(start + '\n  app:'.length);
  const nextService = rest.search(/\n  [a-zA-Z0-9_-]+:/);
  return nextService === -1 ? rest : rest.slice(0, nextService);
}

beforeEach(() => {
  tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'openchurch-start-'));
});

afterEach(() => {
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

describe('scripts/start.sh static contract', () => {
  it('keeps POSIX shell syntax and set -e fail-fast', () => {
    const script = fs.readFileSync(START_SCRIPT, 'utf8');
    expect(script.startsWith('#!/bin/sh\n')).toBe(true);
    expect(script).toContain('\nset -e\n');

    const syntax = spawnSync('/bin/sh', ['-n', START_SCRIPT], { encoding: 'utf8' });
    expect(syntax.status).toBe(0);
  });

  it('runs deploy, generate and exec npm run start in that order', () => {
    const script = fs.readFileSync(START_SCRIPT, 'utf8');
    const deployGuard = 'if ! npx prisma migrate deploy; then';
    const deployIndex = script.indexOf(deployGuard);
    const resolveIndex = script.indexOf(
      `npx prisma migrate resolve --rolled-back ${FAILED_MIGRATION}`,
    );
    const secondDeployIndex = script.indexOf(
      'npx prisma migrate deploy',
      deployIndex + deployGuard.length,
    );
    const generateIndex = script.indexOf('npx prisma generate');
    const startIndex = script.indexOf('exec npm run start');

    expect(deployIndex).toBeGreaterThanOrEqual(0);
    expect(resolveIndex).toBeGreaterThan(deployIndex);
    expect(secondDeployIndex).toBeGreaterThan(resolveIndex);
    expect(generateIndex).toBeGreaterThan(secondDeployIndex);
    expect(startIndex).toBeGreaterThan(generateIndex);
    expect(script.indexOf('exec npm run start')).toBe(script.lastIndexOf('exec npm run start'));
  });

  it('does not contain destructive or error-swallowing commands', () => {
    const script = fs.readFileSync(START_SCRIPT, 'utf8');
    const forbidden = [
      'migrate dev',
      'migrate reset',
      'db push',
      '--accept-data-loss',
      'set +e',
      '|| true',
      'migrate status',
    ];
    for (const token of forbidden) {
      expect(script).not.toContain(token);
    }
  });
});

describe('Docker startup contract', () => {
  it('copies prisma, scripts and next.config.ts into the runner image and uses start.sh as CMD', () => {
    const dockerfile = fs.readFileSync(DOCKERFILE, 'utf8');
    expect(dockerfile).toContain('COPY --from=builder /app/prisma ./prisma');
    expect(dockerfile).toContain('COPY --from=builder /app/scripts ./scripts');
    // Sin next.config.ts en el runner, next start usa el bodySizeLimit por defecto (1 MB).
    expect(dockerfile).toContain('COPY --from=builder /app/next.config.ts ./next.config.ts');
    expect(dockerfile).toContain('chmod +x ./scripts/start.sh');
    expect(dockerfile).toContain('CMD ["sh", "./scripts/start.sh"]');
  });

  it('does not override command or entrypoint for the app service', () => {
    const compose = fs.readFileSync(COMPOSE_FILE, 'utf8');
    const appBlock = appServiceBlock(compose);
    expect(appBlock).not.toMatch(/^\s*command:\s/m);
    expect(appBlock).not.toMatch(/^\s*entrypoint:\s/m);
  });
});

describe('scripts/start.sh runtime behavior with stubbed npx/npm', () => {
  it('healthy database: deploys, generates and starts without resolve', () => {
    const result = runStartScenario({});
    expect(result.status).toBe(0);
    expect(result.calls).toEqual([
      'npx prisma migrate deploy',
      'npx prisma generate',
      'npm run start',
    ]);
  });

  it('failed first deploy: resolves rolled-back migration, redeploys, generates and starts', () => {
    const result = runStartScenario({ firstDeployFails: true });
    expect(result.status).toBe(0);
    expect(result.calls).toEqual([
      'npx prisma migrate deploy',
      `npx prisma migrate resolve --rolled-back ${FAILED_MIGRATION}`,
      'npx prisma migrate deploy',
      'npx prisma generate',
      'npm run start',
    ]);
    expect(result.stdout).toContain('migrate deploy falló');
    expect(result.stdout).toContain('Reintentando migraciones');
  });

  it('both deploys fail: exits non-zero without generate or start', () => {
    const result = runStartScenario({ firstDeployFails: true, secondDeployFails: true });
    expect(result.status).not.toBe(0);
    expect(result.calls).toEqual([
      'npx prisma migrate deploy',
      `npx prisma migrate resolve --rolled-back ${FAILED_MIGRATION}`,
      'npx prisma migrate deploy',
    ]);
    expect(result.calls).not.toContain('npx prisma generate');
    expect(result.calls).not.toContain('npm run start');
  });

  it('resolve failure: exits non-zero without second deploy, generate or start', () => {
    const result = runStartScenario({ firstDeployFails: true, resolveFails: true });
    expect(result.status).not.toBe(0);
    expect(result.calls).toEqual([
      'npx prisma migrate deploy',
      `npx prisma migrate resolve --rolled-back ${FAILED_MIGRATION}`,
    ]);
    expect(result.calls).not.toContain('npx prisma generate');
    expect(result.calls).not.toContain('npm run start');
    expect(result.stdout).not.toContain('Reintentando migraciones');
  });
});
