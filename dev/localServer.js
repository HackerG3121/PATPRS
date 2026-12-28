/**
 * PATPRS v3 — Local Static Dev Server (http://localhost:3100)
 * Completely separate from old v2 server (port 3000).
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 3100);
const WEB_DIR = path.resolve(__dirname, '..', 'web-app', 'web');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const server = http.createServer((req, res) => {
  const reqPath = (req.url || '/').split('?')[0];
  if (reqPath === '/api/desktop-sessions') {
    const deskFile = path.resolve(__dirname, '..', 'windows-app', 'desktop-monitor', 'sessions.json');
    if (!fs.existsSync(deskFile)) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ active: null, sessions: [] }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    fs.createReadStream(deskFile).pipe(res);
    return;
  }
  let rel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
  let fullPath = path.resolve(WEB_DIR, rel);
  if (!fullPath.startsWith(WEB_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    fullPath = path.join(WEB_DIR, 'index.html');
  }
  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(fullPath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`PATPRS v3 local server running at http://localhost:${PORT}`);
});
