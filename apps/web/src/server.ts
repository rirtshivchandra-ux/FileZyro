import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import http from 'node:http';
import { join } from 'node:path';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();
const apiInternalUrl = new URL(process.env['API_INTERNAL_URL'] || 'http://127.0.0.1:3001');

app.use((req, res, next) => {
  const host = req.hostname.toLowerCase();
  const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0].trim().toLowerCase();
  const isHttps = req.secure || forwardedProto === 'https';

  if (host === 'www.filezyro.com' || (host === 'filezyro.com' && !isHttps)) {
    res.redirect(301, `https://filezyro.com${req.originalUrl}`);
    return;
  }
  next();
});

/**
 * Forward /api requests to the NestJS backend when running SSR standalone without Nginx
 */
app.use('/api', (req, res) => {
  const proxyReq = http.request(
    {
      hostname: apiInternalUrl.hostname,
      port: apiInternalUrl.port || 3001,
      path: req.originalUrl,
      method: req.method,
      headers: {
        ...req.headers,
        host: apiInternalUrl.host,
      },
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res, { end: true });
    },
  );

  proxyReq.on('error', (err) => {
    if (!res.headersSent) {
      res.status(502).json({
        statusCode: 502,
        errorCode: 'API_PROXY_ERROR',
        message: `Backend API unreachable: ${err.message}`,
      });
    }
  });

  req.pipe(proxyReq, { end: true });
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: 0,
    index: false,
    redirect: false,
    setHeaders: (response, filePath) => {
      if (/-[A-Z0-9]{8}\.(?:m?js|css)$/i.test(filePath)) {
        response.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else if (/\.html$/i.test(filePath)) {
        response.setHeader('Cache-Control', 'no-cache');
      }
    },
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  const server = app.listen(port, (error) => {
    if (error) {
      throw error;
    }
    console.log(`Node Express server listening on http://localhost:${port}`);
  });
  const shutdown = () => {
    server.closeAllConnections?.();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

export const reqHandler = createNodeRequestHandler(app);
