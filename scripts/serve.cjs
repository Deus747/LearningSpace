'use strict';
/**
 * Local preview server for the rendered site: `node scripts/serve.cjs [port=8765] [dir=_site]`.
 *
 * Like `python -m http.server`, but every response carries `Cache-Control: no-store`. The plain Python server sends only
 * Last-Modified, so a browser reuses a script it loaded earlier for a while after it changed on disk, which makes a
 * freshly rendered page run old library code and report errors that do not exist. Binds to 127.0.0.1 only and refuses
 * any path that resolves outside the served directory.
 */
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8', '.xml': 'application/xml; charset=utf-8'
};

/** Absolute file path for a request URL inside `root`, or null when it would escape the root or is malformed. */
function resolveRequest(root, requestUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(requestUrl, 'http://localhost').pathname);
  } catch (e) {
    return null;
  }
  if (pathname.includes('\0')) return null;
  const full = path.resolve(root, '.' + path.posix.normalize('/' + pathname));
  const rel = path.relative(root, full);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return full;
}

function createServer(root) {
  const base = path.resolve(root);
  return http.createServer((req, res) => {
    const headers = {'Cache-Control': 'no-store'};
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, Object.assign({Allow: 'GET, HEAD'}, headers));
      res.end();
      return;
    }
    let file = resolveRequest(base, req.url);
    if (!file) {
      res.writeHead(400, headers);
      res.end('Bad request');
      return;
    }
    try {
      if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
      const body = fs.readFileSync(file);
      res.writeHead(200, Object.assign({'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': body.length}, headers));
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch (e) {
      res.writeHead(404, Object.assign({'Content-Type': 'text/plain; charset=utf-8'}, headers));
      res.end('Not found');
    }
  });
}

if (require.main === module) {
  const port = Number(process.argv[2]) || 8765;
  const root = path.resolve(process.argv[3] || path.join(__dirname, '..', '_site'));
  createServer(root).listen(port, '127.0.0.1', () => console.log(`Serving ${root} at http://127.0.0.1:${port}/ (no-store)`));
}

module.exports = {createServer, resolveRequest, TYPES};
