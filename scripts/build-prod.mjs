import { spawnSync } from 'node:child_process';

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
  : `${existingNodeOpts} --max-old-space-size=768`.trim();

const env = {
  ...process.env,
  NODE_OPTIONS: nodeOptions,
  // Cap esbuild Go threads & libuv pool to avoid OOM/deadlock in tight build containers
  GOMAXPROCS: process.env['GOMAXPROCS'] ?? '1',
  UV_THREADPOOL_SIZE: process.env['UV_THREADPOOL_SIZE'] ?? '2',
  NG_CLI_ANALYTICS: 'false',
};

const isWin = process.platform === 'win32';
const pnpmCmd = isWin ? 'pnpm.cmd' : 'pnpm';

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
}
