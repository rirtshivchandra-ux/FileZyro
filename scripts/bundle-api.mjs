import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const rootDir = process.cwd();
const apiDir = path.join(rootDir, 'apps', 'api');
const apiDistDir = path.join(apiDir, 'dist');
const apiEntry = path.join(apiDistDir, 'main.js');
const bundleOut = path.join(apiDistDir, 'bundle.cjs');
const distNodeModules = path.join(apiDistDir, 'node_modules');

function resolveEsbuild() {
  const candidates = [
    rootDir,
    path.join(rootDir, 'apps', 'web'),
    apiDir,
  ];
  for (const base of candidates) {
    try {
      const req = createRequire(path.join(base, 'package.json'));
      return req('esbuild');
    } catch {
      // try next resolution root
    }
  }
  try {
    const webReq = createRequire(path.join(rootDir, 'apps', 'web', 'package.json'));
    const ngBuildPkg = webReq.resolve('@angular/build/package.json');
    const ngReq = createRequire(ngBuildPkg);
    return ngReq('esbuild');
  } catch {
    // ignore
  }
  throw new Error('Could not resolve esbuild from workspace root or apps/web.');
}

/**
 * Copy a package and all of its runtime/optional dependencies into dist/node_modules
 * as real dereferenced directories so Node never depends on workspace or .pnpm symlinks.
 */
function copyRuntimePackageTree(pkgName, fromDir, targetRoot, visited = new Set()) {
  if (visited.has(pkgName)) return;

  const pkgDir = resolvePackageDir(pkgName, fromDir);
  if (!pkgDir) return;
  visited.add(pkgName);

  const destDir = path.join(targetRoot, ...pkgName.split('/'));
  if (!existsSync(destDir)) {
    mkdirSync(path.dirname(destDir), { recursive: true });
    cpSync(pkgDir, destDir, { recursive: true, dereference: true });
  }

  const pkgJsonPath = path.join(pkgDir, 'package.json');
  if (!existsSync(pkgJsonPath)) return;

  const pkgJson = JSON.parse(readFileSync(pkgJsonPath, 'utf8'));
  const deps = {
    ...(pkgJson.dependencies ?? {}),
    ...(pkgJson.optionalDependencies ?? {}),
  };

  for (const depName of Object.keys(deps)) {
    copyRuntimePackageTree(depName, pkgDir, targetRoot, visited);
  }
}

function resolvePackageDir(pkgName, fromDir) {
  const searchRoots = [fromDir, apiDir, rootDir];
  for (const base of searchRoots) {
    try {
      const req = createRequire(pathToFileURL(path.join(base, 'package.json')).href);
      return path.dirname(req.resolve(`${pkgName}/package.json`));
    } catch {
      // Optional platform binaries (e.g. darwin/arm64) won't exist on linux/win32 x64
    }
  }

  // Fallback walk-up check for packages without ./package.json exported
  let cur = fromDir;
  while (true) {
    const candidate = path.join(cur, 'node_modules', ...pkgName.split('/'));
    if (existsSync(path.join(candidate, 'package.json'))) {
      return candidate;
    }
    const parent = path.dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  return null;
}

const esbuild = resolveEsbuild();

await esbuild.build({
  entryPoints: [apiEntry],
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  outfile: bundleOut,
  banner: {
    js: "var __import_meta_url = require('node:url').pathToFileURL(__filename).href;",
  },
  define: {
    'import.meta.url': '__import_meta_url',
  },
  external: [
    'sharp',
    'swagger-ui-dist',
    '@nestjs/microservices',
    '@nestjs/microservices/microservices-module',
    '@nestjs/websockets',
    '@nestjs/websockets/socket-module',
    'cache-manager',
    '@fastify/static',
    '@fastify/view',
  ],
  logLevel: 'info',
});

rmSync(distNodeModules, { recursive: true, force: true });
mkdirSync(distNodeModules, { recursive: true });

const copied = new Set();
copyRuntimePackageTree('sharp', apiDir, distNodeModules, copied);
copyRuntimePackageTree('swagger-ui-dist', apiDir, distNodeModules, copied);

console.log(`==> Bundled self-contained API to ${path.relative(rootDir, bundleOut)} (${copied.size} external runtime packages materialized)`);
