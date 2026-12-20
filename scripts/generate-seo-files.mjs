/**
 * Derives apps/web/public/sitemap.xml and the IIS "Serve prerendered Angular routes" rewrite rule
 * from the shared tool catalog, so registering a tool in packages/processing-core is the only step
 * needed to make it prerendered, routable on IIS and listed in the sitemap.
 *
 * Requires packages/processing-core to be built (pnpm build:packages).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(rootDir, 'apps', 'web', 'public');
const siteUrl = 'https://filezyro.com';

const { TOOL_CATALOG } = await import(pathToFileURL(path.join(rootDir, 'packages', 'processing-core', 'dist', 'index.js')).href);

const slugs = TOOL_CATALOG.map((t) => t.route.replace(/^\//, ''));
const seen = new Set();
for (const slug of slugs) {
  if (!/^[a-z0-9-]+$/.test(slug)) throw new Error(`Invalid tool route "/${slug}": use lowercase letters, digits and hyphens only.`);
  if (seen.has(slug)) throw new Error(`Duplicate tool route "/${slug}" in the tool catalog.`);
  seen.add(slug);
}

// ── sitemap.xml ───────────────────────────────────────────────────────────
const entries = [
  { loc: `${siteUrl}/`, priority: '1.0' },
  { loc: `${siteUrl}/all-tools`, priority: '0.9' },
  ...TOOL_CATALOG.map((t) => ({ loc: `${siteUrl}${t.route}`, priority: t.popular ? '0.9' : '0.8' })),
];
const sitemap =
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  entries.map((e) => `  <url><loc>${e.loc}</loc><priority>${e.priority}</priority></url>`).join('\n') +
  '\n</urlset>\n';
writeFileSync(path.join(publicDir, 'sitemap.xml'), sitemap, 'utf8');

// ── web.config rewrite rule ───────────────────────────────────────────────
const configPath = path.join(publicDir, 'web.config');
const config = readFileSync(configPath, 'utf8');
const ruleRe = /(<rule name="Serve prerendered Angular routes"[\s\S]*?<match url=")[^"]*(")/;
if (!ruleRe.test(config)) throw new Error('Could not find the "Serve prerendered Angular routes" rule in web.config.');
const pattern = `^(${['all-tools', ...slugs].join('|')})/?$`;
// Function replacer: the pattern ends in "$", which a string replacement would misread as a back-reference.
const updated = config.replace(ruleRe, (_m, before, after) => `${before}${pattern}${after}`);
if (!updated.includes(`<match url="${pattern}"`)) throw new Error('web.config rewrite rule was not updated correctly.');
writeFileSync(configPath, updated, 'utf8');

console.log(`Generated sitemap.xml (${entries.length} URLs) and web.config rewrite rule (${slugs.length + 1} routes).`);
