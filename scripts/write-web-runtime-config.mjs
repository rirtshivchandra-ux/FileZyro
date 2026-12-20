import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const measurementId = process.env['FILEZYRO_GA4_MEASUREMENT_ID']?.trim() ?? '';

if (measurementId && !/^G-[A-Z0-9]{10}$/i.test(measurementId)) {
  console.error('FILEZYRO_GA4_MEASUREMENT_ID must be a valid GA4 ID in the form G-XXXXXXXXXX.');
  process.exit(1);
}

const outputPath = path.join(rootDir, 'apps', 'web', 'dist', 'web', 'browser', 'runtime-config.js');
// Optional: point the frontend at a separately hosted API, e.g. https://api.filezyro.com/api/v1
const apiBaseUrl = (process.env['FILEZYRO_API_BASE_URL'] ?? '').trim().replace(/\/+$/, '');
if (apiBaseUrl && !/^https?:\/\/[^\s]+$/.test(apiBaseUrl)) {
  console.error('FILEZYRO_API_BASE_URL must be an absolute http(s) URL, e.g. https://api.filezyro.com/api/v1.');
  process.exit(1);
}
const config = JSON.stringify(apiBaseUrl ? { ga4MeasurementId: measurementId, apiBaseUrl } : { ga4MeasurementId: measurementId });
writeFileSync(outputPath, `window.__FILEZYRO_CONFIG__ = Object.freeze(${config});\n`, 'utf8');
console.log(`Wrote browser runtime config (${measurementId ? 'GA4 configured' : 'GA4 disabled'}, API: ${apiBaseUrl || 'same-origin /api/v1'}).`);

// Deployment marker: curl https://filezyro.com/version.json to confirm which build is live.
let commit = 'unknown';
try {
  commit = execSync('git rev-parse --short HEAD', { cwd: rootDir, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
} catch {}
// Number of sitemap URLs in this build: a quick way to tell an old build from a new one when git is unavailable.
let pages = 0;
try {
  pages = (readFileSync(path.join(path.dirname(outputPath), 'sitemap.xml'), 'utf8').match(/<loc>/g) ?? []).length;
} catch {}
const pkg = JSON.parse(readFileSync(path.join(rootDir, 'apps', 'web', 'package.json'), 'utf8'));
const version = {
  app: 'filezyro-web',
  version: pkg.version,
  commit,
  pages,
  builtAt: new Date().toISOString(),
  renderMode: 'static-prerender',
};
writeFileSync(path.join(path.dirname(outputPath), 'version.json'), JSON.stringify(version, null, 2) + '\n', 'utf8');
console.log(`Wrote version.json (${version.version}+${commit}, ${version.builtAt}).`);
