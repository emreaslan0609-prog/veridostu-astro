import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const base = (process.env.REVIEW_URL || 'http://127.0.0.1:4322/veridostu-astro').replace(/\/$/, '');
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--no-sandbox'],
});
const errors = [];
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400 && r.url().startsWith(base)) errors.push(`${r.status()} ${r.url()}`);
  });
  await page.setViewport({ width: 1440, height: 1080 });
  await page.goto(base + '/', { waitUntil: 'networkidle0' });
  assert.equal(await page.$eval('html', (el) => el.lang), 'tr');
  assert.ok((await page.$eval('main', (el) => el.innerText)).includes('VeriDostu nasıl kullanılır?'));
  assert.equal(
    await page.$$eval('main,aside,footer', (els) => els.some((el) => /aigotools/i.test(el.innerText))),
    false,
  );
  await page.click('#home-search-trigger');
  await page.type('#command-search-input', 'toplantı');
  await page.waitForFunction(() => document.querySelectorAll('#command-search-results a').length > 0);
  const searchText = await page.$eval('#command-search', (el) => el.innerText);
  assert.match(searchText, /sonuç/);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#command-search').open);
  // Keep the source project's intercepted detail-sheet interaction.
  await page.click('.topic-card-main');
  await page.waitForSelector('.scene-route [data-scenario-document]', { timeout: 30000 });
  assert.equal(
    await page.$eval('.scene-route', (el) => /aigotools|Visit website|How to use|Best AI Tools/.test(el.innerText)),
    false,
  );
  assert.ok((await page.$eval('.scene-route', (el) => el.innerText)).length > 2000);
  await page.screenshot({ path: '.local-review/turkish-detail.png' });
  await page.click('[data-sheet-close]');
  await page.waitForFunction(() => !document.querySelector('.scene-route'));
  await page.goto(base + '/tools/', { waitUntil: 'networkidle0' });
  const firstCount = await page.$$eval('.all-tool-card', (els) => els.length);
  await page.click('#tools-load-more button');
  await page.waitForFunction((n) => document.querySelectorAll('.all-tool-card').length > n, {}, firstCount);
  assert.match(await page.$eval('#tools-load-status', (el) => el.innerText), /gösteriliyor/);
  await page.type('#tools-search-input', 'Claude');
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.all-tool-card h2')].some((el) => el.textContent === 'Claude'),
  );
  await page.click('#tool-category-trigger');
  const option = await page.$('#tool-category-menu [data-value="writing"]');
  await option.click();
  await page.waitForFunction(() => document.querySelector('#tools-title').textContent.includes('Yazı'));
  assert.equal(await page.$eval('#tools-title', (el) => el.textContent.includes(' tools')), false);
  await page.goto(base + '/araclar/', { waitUntil: 'networkidle0' });
  assert.ok((await page.$eval('h1', (el) => el.textContent)).includes('Diğer araçlar'));
  assert.equal(await page.$$eval('[data-catalogue-logo]', (els) => els.length), 24);
  const logos = await page.$$eval('[data-catalogue-logo]', (els) =>
    els.every((el) => el.src.startsWith('https://www.google.com/s2/favicons?')),
  );
  assert.ok(logos);
  await page.goto(base + '/about/', { waitUntil: 'networkidle0' });
  assert.match(await page.$eval('h1', (el) => el.textContent), /Hakkımızda/);
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(base + '/', { waitUntil: 'networkidle0' });
  await page.click('#menu-toggle');
  await page.waitForFunction(() => document.body.classList.contains('nav-open'));
  assert.match(await page.$eval('#site-nav', (el) => el.innerText), /Diğer araçlar/);
  await page.click('#menu-toggle');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.screenshot({ path: '.local-review/turkish-mobile.png' });
  await page.setViewport({ width: 1440, height: 1080 });
  await page.goto(base + '/', { waitUntil: 'networkidle0' });
  await page.screenshot({ path: '.local-review/turkish-home-final.png' });
  assert.deepEqual(errors, []);
  console.log(
    'PASS: Turkish main search, intercepted detail sheet, tool search/category/lazy loading, Google favicons, mobile drawer, branding and zero local HTTP/JS errors.',
  );
} finally {
  await browser.close();
}
