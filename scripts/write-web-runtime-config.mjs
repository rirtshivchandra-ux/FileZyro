import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const measurementId = process.env['FILEZYRO_GA4_MEASUREMENT_ID']?.trim() ?? '';

if (measurementId && !/^G-[A-Z0-9]{10}$/i.test(measurementId)) {
  console.error('FILEZYRO_GA4_MEASUREMENT_ID must be a valid GA4 ID in the form G-XXXXXXXXXX.');
  process.exit(1);
}

const outputPath = path.join(rootDir, 'apps', 'web', 'dist', 'web', 'browser', 'runtime-config.js');
const config = JSON.stringify({ ga4MeasurementId: measurementId });
writeFileSync(outputPath, `window.__FILEZYRO_CONFIG__ = Object.freeze(${config});\n`, 'utf8');
console.log(`Wrote browser runtime config (${measurementId ? 'GA4 configured' : 'GA4 disabled'}).`);
