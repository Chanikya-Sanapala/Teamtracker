/**
 * Zero-dependency local development server.
 * Serves static frontend from ./public and mounts Vercel-style handlers from ./api/*.js.
 *
 * Usage:
 *   node server.js
 *   (loads .env if present in project root)
 */

const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const API_DIR = path.join(ROOT, 'api');
const PORT = Number(process.env.PORT || 3000);

// Minimal .env loader (no external dependencies)
const envPath = path.join(ROOT, '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  for (const line of envContent.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
    if (!(key in process.env)) process.env[key] = val;
  }
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
};

function enhanceRes(res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data) => {
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }
    res.end(JSON.stringify(data));
    return res;
  };
  return res;
}

const server = http.createServer(async (req, res) => {
  enhanceRes(res);
  const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(reqUrl.pathname);

  // Route /api/* to ./api/<name>.js
  if (pathname.startsWith('/api/')) {
    const routeName = pathname.slice('/api/'.length).replace(/\/$/, '');
    const safeName = path.basename(routeName);
    const handlerPath = path.join(API_DIR, `${safeName}.js`);
    if (routeName.includes('..') || !fs.existsSync(handlerPath)) {
      return res.status(404).json({ error: `API route not found: ${pathname}` });
    }
    try {
      const handler = require(handlerPath);
      return await handler(req, res);
    } catch (err) {
      console.error(`Error in ${pathname}:`, err);
      if (!res.headersSent) {
        return res.status(500).json({ error: err.message || 'Internal server error' });
      }
      return;
    }
  }

  // Static files from ./public
  let filePath = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname);
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.statusCode = 403;
    return res.end('Forbidden');
  }
  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    filePath = path.join(PUBLIC_DIR, 'index.html');
  } else {
    filePath = resolved;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, () => {
  console.log(`Team EGO Utilization Tracker running at http://localhost:${PORT}`);
  console.log(`  Frontend: ${PUBLIC_DIR}`);
  console.log(`  API dir:  ${API_DIR}`);
});
