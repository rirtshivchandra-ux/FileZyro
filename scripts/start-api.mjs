// Starts ONLY the NestJS API (no web server). Use this when the frontend is deployed separately.
//   pnpm build:api-only && pnpm start:api
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();

function loadDotEnv(envPath) {
  if (!fs.existsSync(envPath)) return;
  for (const rawLine of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    if (process.env[key] === undefined) process.env[key] = value;
  }
}
loadDotEnv(path.join(rootDir, '.env'));

const bundle = path.join(rootDir, 'apps/api/dist/bundle.cjs');
const entry = fs.existsSync(bundle) ? bundle : path.join(rootDir, 'apps/api/dist/main.js');
if (!fs.existsSync(entry)) {
  console.error(`API build not found at ${entry}. Run: pnpm build:api-only`);
  process.exit(1);
}

const port = process.env['PORT'] || process.env['API_PORT'] || '3001';
const child = spawn(process.execPath, [entry], {
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: process.env['NODE_ENV'] || 'production',
    API_PORT: port,
    API_HOST: process.env['API_HOST'] || '0.0.0.0',
    TEMP_DIR: process.env['TEMP_DIR'] || path.join(rootDir, 'tmp', 'filezyro'),
  },
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
child.on('exit', (code) => process.exit(code ?? 0));
