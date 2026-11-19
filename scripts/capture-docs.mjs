import { mkdir } from 'node:fs/promises';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';

const baseURL = process.env.DOCS_BASE_URL ?? 'http://127.0.0.1:4321';
const output = new URL('../docs/screenshots/', import.meta.url);
await mkdir(output, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
});
try {
  const page = await browser.newPage();
  await page.setCacheEnabled(false);
  const capture = async (name) => {
    const png = await page.screenshot({ type: 'png' });
    await sharp(png)
      .webp({ lossless: true, quality: 100 })
      .toFile(new URL(`${name}.webp`, output).pathname);
  };
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  const pages = [
    { name: 'home', path: '/', compact: true },
    { name: 'tools', path: '/tools' },
    { name: 'tool-category', path: '/tools/data' },
    { name: 'scenario-category', path: '/scenarios/productivity', compact: true },
    { name: 'tool', path: '/tools/data/claude' },
    { name: 'guide', path: '/scenarios/productivity/ai-meeting-notes' },
    { name: 'about', path: '/about' },
    { name: 'contact', path: '/contact' },
    { name: 'privacy', path: '/privacy' },
    { name: 'terms', path: '/terms' },
  ];
  const shots = pages.flatMap((item) => [
    { ...item, name: `${item.name}-desktop`, width: 1440, height: 1000 },
    { ...item, name: `${item.name}-mobile`, width: 390, height: 844 },
  ]);
  for (const shot of shots) {
    await page.setViewport({ width: shot.width, height: shot.height, deviceScaleFactor: 2 });
    const response = await page.goto(new URL(shot.path, baseURL).href, { waitUntil: 'networkidle0' });
    if (response.status() !== 200) throw new Error(`Cannot capture ${shot.path}: HTTP ${response.status()}`);
    await page.evaluate(() => document.fonts.ready);
    if (shot.width > 740) {
      const expanded = await page.$eval('#sidebar-toggle', (button) => button.getAttribute('aria-expanded') === 'true');
      if (expanded === Boolean(shot.compact)) await page.click('#sidebar-toggle');
    }
    await capture(shot.name);
    console.log(`Captured ${shot.name}`);
  }
  for (const [device, width, height] of [
    ['desktop', 1440, 1000],
    ['mobile', 390, 844],
  ]) {
    await page.setViewport({ width, height, deviceScaleFactor: 2 });
    await page.goto(baseURL, { waitUntil: 'networkidle0' });
    await page.click('[data-command-search-trigger]');
    await page.waitForSelector('#command-search-input', { visible: true });
    await page.type('#command-search-input', 'Claude');
    await page.waitForFunction(() => document.querySelector('#command-search-results')?.textContent.includes('Claude'));
    await capture(`search-${device}`);
    console.log(`Captured search-${device}`);
  }
  await page.goto(baseURL, { waitUntil: 'networkidle0' });
  await page.click('#menu-toggle');
  await page.waitForFunction(() => document.body.classList.contains('nav-open'));
  await capture('navigation-mobile');
  console.log('Captured navigation-mobile');
} finally {
  await browser.close();
}
