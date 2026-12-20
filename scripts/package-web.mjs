// Builds ONLY the frontend and zips it for a manual / FTP upload.
//   pnpm package:web
// Optional: FILEZYRO_API_BASE_URL=https://api.filezyro.com/api/v1 pnpm package:web
// Output: deploy/filezyro-web.zip. Extract it so that web.config and index.html sit at the site root.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const isWin = process.platform === 'win32';
const pnpm = isWin ? 'pnpm.cmd' : 'pnpm';
const run = (cmd, args, opts = {}) => {
  console.log(`\n==> ${cmd} ${args.join(' ')}`);
  const res = spawnSync(cmd, args, { stdio: 'inherit', shell: isWin && cmd === pnpm, cwd: rootDir, ...opts });
  if (res.status !== 0) process.exit(res.status ?? 1);
};

run(pnpm, ['build:packages']);
run(pnpm, ['--filter', '@filesetu/web', 'build']);

const browserDir = path.join(rootDir, 'apps', 'web', 'dist', 'web', 'browser');
if (!existsSync(path.join(browserDir, 'index.html')) || !existsSync(path.join(browserDir, 'web.config'))) {
  console.error(`Expected index.html and web.config in ${browserDir}.`);
  process.exit(1);
}

const outDir = path.join(rootDir, 'deploy');
const zipPath = path.join(outDir, 'filezyro-web.zip');
mkdirSync(outDir, { recursive: true });
rmSync(zipPath, { force: true });
// bsdtar (Windows 10+, macOS, most Linux) writes a standard zip with forward-slash paths.
// On Windows use the system bsdtar explicitly: Git Bash puts GNU tar first on PATH, which cannot write zip files.
const tarBin = isWin ? path.join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
run(tarBin, ['-a', '-c', '-f', zipPath, '-C', browserDir, '.']);

const mb = (statSync(zipPath).size / 1024 / 1024).toFixed(1);
console.log(`\nCreated ${path.relative(rootDir, zipPath)} (${mb} MB).`);
console.log('Upload and extract it into the site root, then open /version.json to confirm.');
