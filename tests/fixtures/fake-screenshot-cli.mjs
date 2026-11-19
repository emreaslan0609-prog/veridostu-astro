#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const [command, url, ...args] = process.argv.slice(2);
const outputDir = args[args.indexOf('--output-dir') + 1];
mkdirSync(outputDir, { recursive: true });
if (process.env.AIGOTOOLS_FAKE_MODE === 'page-error') {
  process.stdout.write(
    JSON.stringify({
      success: false,
      command,
      url,
      finalUrl: url,
      screenshot: null,
      favicon: null,
      errors: [{ artifact: 'page', message: 'controlled error page' }],
    }),
  );
  process.exitCode = 1;
} else if (process.env.AIGOTOOLS_FAKE_MODE === 'bad-metadata') {
  const data = await sharp({ create: { width: 1, height: 1, channels: 4, background: '#c65b32' } })
    .webp()
    .toBuffer();
  const path = join(outputDir, 'screenshot.webp');
  writeFileSync(path, data);
  process.stdout.write(
    JSON.stringify({
      success: false,
      command,
      url,
      finalUrl: url,
      screenshot: { path, format: 'png', mimeType: 'image/png', width: 2, height: 2, bytes: data.length },
      favicon: null,
      errors: [{ artifact: 'favicon', message: 'controlled failure' }],
    }),
  );
  process.exitCode = 1;
} else if (command === 'capture') {
  const data = await sharp({ create: { width: 1, height: 1, channels: 4, background: '#c65b32' } })
    .webp()
    .toBuffer();
  const path = join(outputDir, 'screenshot.webp');
  writeFileSync(path, data);
  process.stdout.write(
    JSON.stringify({
      success: false,
      command,
      url,
      finalUrl: `${url}/`,
      screenshot: { path, format: 'webp', mimeType: 'image/webp', width: 1, height: 1, bytes: data.length },
      favicon: null,
      errors: [{ artifact: 'favicon', message: 'controlled favicon failure' }],
    }),
  );
  process.exitCode = 1;
} else if (command === 'favicon') {
  const data = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><rect width="4" height="4"/></svg>',
  );
  const path = join(outputDir, 'favicon.svg');
  writeFileSync(path, data);
  process.stdout.write(
    JSON.stringify({
      success: true,
      command,
      url,
      finalUrl: `${url}/`,
      screenshot: null,
      favicon: {
        path,
        format: 'svg',
        mimeType: 'image/svg+xml',
        width: 4,
        height: 4,
        bytes: data.length,
        sourceUrl: `${url}/favicon.svg`,
      },
      errors: [],
    }),
  );
} else {
  process.stdout.write(
    JSON.stringify({
      success: false,
      command,
      url,
      finalUrl: null,
      screenshot: null,
      favicon: null,
      errors: [{ artifact: 'page', message: 'unexpected command' }],
    }),
  );
  process.exitCode = 1;
}
