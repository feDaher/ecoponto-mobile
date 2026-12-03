// Simulates the `npm ci` that EAS runs on its Linux builders (npm 11.13), without
// installing anything in the project. A lockfile generated on Windows can pass a
// local `npm ci` and still fail on EAS (e.g. missing @emnapi/* entries), so run
// this before spending a build on the cloud queue.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const EAS_NPM_VERSION = '11.13.0';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const toolDir = join(tmpdir(), `ecoponto-eas-npm-${EAS_NPM_VERSION}`);
const npmCli = join(toolDir, 'node_modules', 'npm', 'bin', 'npm-cli.js');

// `npm run` exports npm_config_* (prefix, cache…) that would leak into the inner npm.
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^npm_/i.test(key)));

// `npx npm@x` does not work here: that npm resolves the project from npx's cache
// folder. Install the exact version once into a temp folder and run it directly.
if (!existsSync(npmCli)) {
  console.log(`Baixando npm ${EAS_NPM_VERSION} (só na primeira vez)…`);
  const install = spawnSync(
    'npm',
    ['install', `npm@${EAS_NPM_VERSION}`, '--prefix', toolDir, '--no-audit', '--no-fund'],
    { env, stdio: 'inherit', shell: process.platform === 'win32' },
  );
  if (install.status !== 0) process.exit(install.status ?? 1);
}

const result = spawnSync(
  process.execPath,
  [
    npmCli,
    'ci',
    '--dry-run',
    '--os=linux',
    '--cpu=x64',
    '--ignore-scripts',
    '--no-audit',
    '--no-fund',
  ],
  { cwd: root, env, stdio: 'inherit' },
);

if (result.status === 0) {
  console.log(`\nOK: o lockfile passa no npm ci do EAS (npm ${EAS_NPM_VERSION}, Linux).`);
} else {
  console.error('\nFALHOU: o npm ci do EAS vai quebrar. Veja os "Missing:" acima.');
}
process.exit(result.status ?? 1);
