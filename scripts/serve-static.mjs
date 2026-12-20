/**
 * Serves apps/web/dist/web/browser the way the IIS web.config does: only the enumerated prerendered
 * routes map to <route>/index.html, everything else is a real static file or an HTTP 404 (404.html).
 * /api/* is proxied to the NestJS API so end-to-end tests can exercise server-assisted tools.
 *
 * Local test helper only; production uses IIS + web.config.
 *   node scripts/serve-static.mjs            (PORT=4200, API_INTERNAL_URL=http://127.0.0.1:3001)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'apps', 'web', 'dist', 'web', 'browser');
const port = Number(process.env.PORT || 4200);
const api = new URL(process.env.API_INTERNAL_URL || 'http://127.0.0.1:3001');

const config = fs.readFileSync(path.join(root, 'web.config'), 'utf8');
const routePattern = config.match(/name="Serve prerendered[\s\S]*?match url="([^"]+)"/)?.[1];
if (!routePattern) throw new Error('web.config has no "Serve prerendered Angular routes" rule');
const routeRe = new RegExp(routePattern);

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.png': 'image/png', '.ico': 'image/x-icon', '.svg': 'image/svg+xml' };

http
  .createServer((req, res) => {
    const url = (req.url || '/').split('?')[0];
    if (url.startsWith('/api/')) {
      const proxy = http.request({ hostname: api.hostname, port: api.port, path: req.url, method: req.method, headers: { ...req.headers, host: api.host } }, (r) => {
        res.writeHead(r.statusCode || 502, r.headers);
        r.pipe(res);
      });
      proxy.on('error', () => { res.writeHead(502); res.end('API unreachable'); });
      req.pipe(proxy);
      return;
    }
    const rel = decodeURIComponent(url).replace(/^\/+/, '');
    let file = null;
    const m = rel.match(routeRe);
    if (rel === '') file = 'index.html';
    else if (m) file = `${m[1]}/index.html`;
    else {
      const candidate = path.normalize(path.join(root, rel));
      if (candidate.startsWith(root) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) file = path.relative(root, candidate);
    }
    if (!file) {
      res.writeHead(404, { 'content-type': types['.html'] });
      res.end(fs.readFileSync(path.join(root, '404.html')));
      return;
    }
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(path.join(root, file)).pipe(res);
  })
  .listen(port, () => console.log(`Static server on http://localhost:${port}`));
