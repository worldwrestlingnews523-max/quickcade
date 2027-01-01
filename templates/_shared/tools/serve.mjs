// Development server: serves app/ and reloads the page when you save a file.
//
//   npm start               play on this computer
//   npm run phone           also allow phones on the same Wi-Fi
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { watch } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../app', import.meta.url));
const shared = process.argv.includes('--phone');
const firstPort = Number(process.env.PORT) || 5173;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
};

const RELOAD = `<script>new EventSource('__reload').onmessage = () => location.reload();</script>`;
const listeners = new Set();

let timer;
watch(ROOT, { recursive: true }, () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    for (const response of listeners) response.write('data: reload\n\n');
  }, 80);
});

const server = createServer(async (request, response) => {
  let path;
  try {
    path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    response.writeHead(400).end('Bad address');
    return;
  }

  if (path === '/__reload') {
    response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
    response.write('\n');
    listeners.add(response);
    request.on('close', () => listeners.delete(response));
    return;
  }

  const file = normalize(join(ROOT, path.endsWith('/') ? `${path}index.html` : path));
  if (!file.startsWith(ROOT + sep)) {
    response.writeHead(403).end('Outside the app folder');
    return;
  }
  try {
    let body = await readFile(file);
    if (extname(file) === '.html') body = body.toString().replace('</body>', `${RELOAD}</body>`);
    response.writeHead(200, {
      'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    response.end(body);
  } catch {
    response.writeHead(404).end('Not found');
  }
});

let port = firstPort;
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE' && port < firstPort + 20) {
    port += 1;
    listen();
  } else {
    console.error(error.message);
    process.exit(1);
  }
});
server.on('listening', () => {
  console.log(`\n  Play here:      http://localhost:${port}/`);
  if (shared) {
    for (const address of Object.values(networkInterfaces()).flat()) {
      if (address.family === 'IPv4' && !address.internal) {
        console.log(`  On your phone:  http://${address.address}:${port}/`);
      }
    }
  }
  console.log('\n  Edit a file in app/ and the page reloads. Press Ctrl+C to stop.\n');
});

function listen() {
  server.listen(port, shared ? '0.0.0.0' : '127.0.0.1');
}
listen();
