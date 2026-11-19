import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
const root = process.argv[2];
const types = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml',
};
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://local').pathname);
    const relative = normalize(pathname)
      .replace(/^(\.\.(\/|\\|$))+/, '')
      .replace(/^\//, '');
    let file = join(root, relative);
    const info = await stat(file).catch(() => undefined);
    if (!info) {
      const htmlFile = `${file.replace(/[\\/]+$/, '')}.html`;
      file = (await stat(htmlFile).catch(() => undefined)) ? htmlFile : join(file, 'index.html');
    } else if (info.isDirectory()) {
      file = join(file, 'index.html');
    }
    await stat(file);
    response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404);
    response.end('Not found');
  }
});
server.listen(0, '127.0.0.1', () => process.stdout.write(`${server.address().port}\n`));
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.close(() => process.exit(0)));
