import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const isWin = process.platform === 'win32';
const pnpmCmd = isWin ? 'pnpm.cmd' : 'pnpm';

// Railpack runs `pnpm install` before copying `.npmrc` into `/app`, so it falls back to
// isolated `.pnpm` symlinks that break when deployed to Windows IIS. Re-run `pnpm install`
// once `.npmrc` (`node-linker=hoisted`) is present if root `node_modules/uid` is missing.
const hoistedMarker = path.join(rootDir, 'node_modules', 'uid', 'package.json');
if (!existsSync(hoistedMarker)) {
  console.log('\n==> Applying .npmrc hoisted node_modules layout...');
  const installRes = spawnSync(
    pnpmCmd,
    ['install', '--frozen-lockfile', '--prefer-offline'],
    {
      stdio: 'inherit',
      env: { ...process.env, CI: 'true' },
      shell: isWin,
    },
  );
  if (installRes.status !== 0) {
    process.exit(installRes.status ?? 1);
  }
  if (!existsSync(hoistedMarker)) {
    console.error(`Expected hoisted package at ${hoistedMarker}, but it is still missing.`);
    process.exit(1);
  }
}

const steps = [
  ['--filter', '@filesetu/shared-types', 'build'],
  ['--filter', '@filesetu/processing-core', 'build'],
  ['--filter', '@filesetu/api', 'build'],
  ['--filter', '@filesetu/web', 'build'],
];

const existingNodeOpts = process.env['NODE_OPTIONS'] ?? '';
const hasHeapLimit = existingNodeOpts.includes('--max-old-space-size');
const nodeOptions = hasHeapLimit
  ? existingNodeOpts
  : `${existingNodeOpts} --max-old-space-size=640`.trim();

const env = {
  ...process.env,
  NODE_OPTIONS: nodeOptions,
  // Prevent Angular CLI from spawning 4 parallel compilation workers (each parsing large bundles)
  NG_BUILD_MAX_WORKERS: process.env['NG_BUILD_MAX_WORKERS'] ?? '1',
  NG_BUILD_PARALLEL_TS: process.env['NG_BUILD_PARALLEL_TS'] ?? '0',
  // Cap esbuild Go threads & libuv pool to avoid OOM/deadlock in tight build containers
  GOMAXPROCS: process.env['GOMAXPROCS'] ?? '1',
  UV_THREADPOOL_SIZE: process.env['UV_THREADPOOL_SIZE'] ?? '2',
  NG_CLI_ANALYTICS: 'false',
};

for (const args of steps) {
  console.log(`\n==> Running: pnpm ${args.join(' ')}`);
  const res = spawnSync(pnpmCmd, args, {
    stdio: 'inherit',
    env,
    shell: isWin,
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
  if (args.includes('@filesetu/api')) {
    console.log('\n==> Running: node scripts/bundle-api.mjs');
    const bundleRes = spawnSync(process.execPath, [path.join(rootDir, 'scripts', 'bundle-api.mjs')], {
      stdio: 'inherit',
      env,
    });
    if (bundleRes.status !== 0) {
      process.exit(bundleRes.status ?? 1);
    }
  }
}
