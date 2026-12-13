import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const url = (process.env.REVIEW_URL || 'http://127.0.0.1:4321').replace(/\/$/, '');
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
    if (r.status() >= 400 && r.url().startsWith(url)) errors.push(`${r.status()} ${r.url()}`);
  });
  await page.setViewport({ width: 1440, height: 1080, deviceScaleFactor: 1 });
  await page.goto(url + '/araclar/', { waitUntil: 'networkidle0' });
  assert.equal(await page.$eval('html', (el) => el.lang), 'tr');
  assert.equal(await page.$$eval('.card', (els) => els.length), 24);
  const first = await page.$eval('.card h3', (el) => el.textContent);
  await page.click('[data-next]');
  await page.waitForFunction((name) => document.querySelector('.card h3')?.textContent !== name, {}, first);
  assert.match(await page.$eval('[data-explorer] [data-page]', (el) => el.textContent), /^2 /);
  await page.type('input[type="search"]', 'ChatGPT');
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('.card h3')].length > 0 &&
      [...document.querySelectorAll('.card')].every((el) => el.textContent.toLowerCase().includes('chatgpt')),
  );
  await page.$eval('input[type="search"]', (el) => {
    el.value = '';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.select('select', 'Kodlama');
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.card .category')].every((el) => el.textContent === 'Kodlama'),
  );
  assert.ok((await page.$$eval('.card', (els) => els.length)) > 0);
  await page.select('select', '');
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: '.local-review/desktop.png', fullPage: false });
  const tool = await page.$eval('.card-bottom a', (el) => el.href);
  await page.goto(tool, { waitUntil: 'networkidle0' });
  assert.match(await page.$eval('h1', (el) => el.textContent), /ChatGPT/);
  assert.match(await page.$eval('meta[name="robots"]', (el) => el.content), /noindex/);
  for (const [path, query] of [
    ['modeller', 'gemini'],
    ['fiyatlar', 'chatgpt'],
  ]) {
    await page.goto(url + '/' + path + '/', { waitUntil: 'networkidle0' });
    await page.type('input[type="search"]', query);
    await page.waitForFunction(
      (query) =>
        [...document.querySelectorAll('.card h3')].length > 0 &&
        [...document.querySelectorAll('.card')].every((el) => el.textContent.toLowerCase().includes(query)),
      {},
      query,
    );
  }
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  for (const path of ['', 'araclar/', 'modeller/', 'fiyatlar/', 'rehber/', 'contact/']) {
    await page.goto(url + '/' + path, { waitUntil: 'networkidle0' });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
      `Mobile overflow: ${path}`,
    );
  }
  await page.goto(url + '/araclar/', { waitUntil: 'networkidle0' });
  await page.screenshot({ path: '.local-review/mobile.png', fullPage: false });
  await page.setJavaScriptEnabled(false);
  await page.goto(url + '/araclar/dizin/', { waitUntil: 'networkidle0' });
  assert.equal(await page.$$eval('.prose li', (els) => els.length), 812);
  await page.setJavaScriptEnabled(true);
  await page.setViewport({ width: 1440, height: 1080, deviceScaleFactor: 1 });
  await page.goto(url + '/', { waitUntil: 'networkidle0' });
  assert.ok(await page.$('.scenario-hero'));
  assert.ok(await page.$('.hero-doodle img'));
  assert.equal(await page.$('.site-header'), null);
  assert.ok((await page.$$eval('.topic-card', (els) => els.length)) > 0);
  await page.screenshot({ path: '.local-review/restored-home.png', fullPage: false });
  assert.deepEqual(errors, []);
  console.log(
    'PASS: desktop/mobile, tool details, 3 searches, category, pagination, no-JS full index and zero browser/HTTP errors at ' +
      url,
  );
} finally {
  await browser.close();
}
