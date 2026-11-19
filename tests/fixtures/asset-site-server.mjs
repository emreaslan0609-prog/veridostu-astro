import { createServer } from 'node:http';

const icon =
  '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="12" fill="#c65b32"/><path d="M18 44 32 16l14 28" fill="none" stroke="white" stroke-width="7"/></svg>';
const page = `<!doctype html><html><head><title>Controlled Tool</title><link rel="icon" href="/favicon.svg"></head><body><main><h1>Controlled Tool</h1><p>Stable local fixture for asset acquisition.</p></main></body></html>`;
const server = createServer((request, response) => {
  if (request.url === '/favicon.svg') {
    response.writeHead(200, { 'content-type': 'image/svg+xml' });
    response.end(icon);
    return;
  }
  response.writeHead(200, { 'content-type': 'text/html' });
  response.end(page);
});
server.listen(0, '127.0.0.1', () => process.stdout.write(`${server.address().port}\n`));
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.close(() => process.exit(0)));
