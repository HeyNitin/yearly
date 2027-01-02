// Shows the app's screens in a phone's browser over Wi-Fi, and reloads them
// after each change. Run with `npm run phone`.
import { createServer } from 'node:http';
import { existsSync, readFileSync, watch } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import qrcode from 'qrcode-terminal';
import './build.js';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const PORT = Number(process.env.PORT) || 8100;
const RELOAD = '<script>new EventSource("/changes").onmessage = () => location.reload();</script></body>';

const phones = new Set();
const server = createServer((request, response) => {
  const path = new URL(request.url, 'http://x').pathname;
  if (path === '/changes') {
    response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
    response.write('\n');
    phones.add(response);
    request.on('close', () => phones.delete(response));
    return;
  }
  // Only the three files the build makes
  const name = { '/': 'index.html', '/app.js': 'app.js', '/app.css': 'app.css' }[path];
  if (!name || !existsSync(join(at('www'), name))) {
    response.writeHead(404).end();
    return;
  }
  let body = readFileSync(join(at('www'), name), 'utf8');
  if (name === 'index.html') body = body.replace('</body>', () => RELOAD);
  response.writeHead(200, { 'Content-Type': types[extname(name)], 'Cache-Control': 'no-store' }).end(body);
});

// Editors save in bursts, so this waits for a quiet moment
let timer;
let build = 0;
const changed = () => {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    build += 1;
    await import(`./build.js?${build}`).then(
      () => phones.forEach((phone) => phone.write('data: changed\n\n')),
      (error) => console.error(error.message));
  }, 150);
};
['src', '../newtab/src', '../newtab/styles', '../newtab/index.html'].forEach((path) => watch(at(path), { recursive: true }, changed));

server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${PORT} is in use. Try: PORT=8101 npm run phone` : error.message);
  process.exit(1);
});
server.listen(PORT, () => {
  const address = Object.values(networkInterfaces()).flat().find(({ family, internal }) => family === 'IPv4' && !internal)?.address;
  const url = `http://${address || 'localhost'}:${PORT}`;
  qrcode.generate(url, { small: true });
  console.log(`Open ${url} on a phone on the same Wi-Fi. Press Ctrl+C to stop.`);
});
