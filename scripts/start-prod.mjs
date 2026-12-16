import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const rootDir = process.cwd();

/**
 * Load variables from .env without overriding platform-provided environment variables.
 */
function loadDotEnv(envPath) {
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadDotEnv(path.join(rootDir, '.env'));

const apiBundle = path.join(rootDir, 'apps/api/dist/bundle.cjs');
const apiMain = path.join(rootDir, 'apps/api/dist/main.js');
const apiEntry = fs.existsSync(apiBundle) ? apiBundle : apiMain;
const webEntry = path.join(rootDir, 'apps/web/dist/web/server/server.mjs');

const apiPort = process.env['API_PORT'] || '3001';
const webPort = process.env['PORT'] || process.env['WEB_PORT'] || '4000';
const apiUrl = `http://127.0.0.1:${apiPort}`;

const apiProc = spawn(process.execPath, [apiEntry], {
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: process.env['NODE_ENV'] || 'production',
    API_PORT: apiPort,
    API_HOST: process.env['API_HOST'] || '127.0.0.1',
    TEMP_DIR: process.env['TEMP_DIR'] || '/tmp/filezyro',
  },
});

let webProc = null;
let shuttingDown = false;

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (webProc && !webProc.killed) webProc.kill('SIGTERM');
  if (!apiProc.killed) apiProc.kill('SIGTERM');
  setTimeout(() => process.exit(code), 300).unref();
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

apiProc.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`API process exited unexpectedly with code ${code}`);
    shutdown(code ?? 1);
  }
});

function startWeb() {
  webProc = spawn(process.execPath, [webEntry], {
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: process.env['NODE_ENV'] || 'production',
      PORT: webPort,
      API_INTERNAL_URL: apiUrl,
    },
  });

  webProc.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`Web SSR process exited unexpectedly with code ${code}`);
      shutdown(code ?? 1);
    }
  });
}

function waitForApi(attempts = 0) {
  if (shuttingDown) return;
  const req = http.get(`${apiUrl}/api/v1/health`, (res) => {
    res.resume();
    if (res.statusCode && res.statusCode < 500) {
      startWeb();
    } else if (attempts < 40) {
      setTimeout(() => waitForApi(attempts + 1), 250);
    } else {
      startWeb();
    }
  });
  req.on('error', () => {
    if (attempts < 40) {
      setTimeout(() => waitForApi(attempts + 1), 250);
    } else {
      startWeb();
    }
  });
}

waitForApi();
