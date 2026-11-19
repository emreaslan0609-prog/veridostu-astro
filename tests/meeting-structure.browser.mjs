import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
});
try {
  const page = await browser.newPage(),
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const origin = process.env.PREVIEW_URL ?? 'http://127.0.0.1:4322';
  await browser
    .defaultBrowserContext()
    .overridePermissions(origin, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
  const settle = () =>
    page.evaluate(
      () =>
        new Promise((resolve) => {
          let n = 0;
          function f() {
            if (++n > 55) resolve();
            else requestAnimationFrame(f);
          }
          f();
        }),
    );
  for (const width of [1440, 900, 390]) {
    await page.setViewport({ width, height: 1000 });
    await page.goto(`${origin}/scenarios/productivity/ai-meeting-notes/`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-motion-ready]');
    await page.evaluate(() => document.fonts.ready);
    await settle();
    assert.equal(await page.$$eval('.meeting-toc a', (e) => e.length), 7);
    assert.equal(await page.$$eval('.meeting-story', (e) => e.length), 0);
    assert.equal(await page.$$eval('.meeting-paired-example', (e) => e.length), 1);
    assert.equal(await page.$$eval('.meeting-tool-detail', (e) => e.length), 10);
    assert.equal(await page.$$eval('.meeting-quick-decisions>a', (e) => e.length), 10);
    assert.equal(await page.$$eval('.meeting-comparison tbody tr', (e) => e.length), 10);
    assert.equal(await page.$$eval('.meeting-comparison thead th', (e) => e.length), 8);
    assert.equal(await page.$$eval('.meeting-table-tool', (e) => e.length), 10);
    assert.equal(await page.$$eval('.meeting-table-tool img', (e) => e.length), 9);
    assert.ok(await page.$eval('.meeting-comparison', (e) => e.getBoundingClientRect().width >= 680));
    assert.ok(
      await page.$$eval('.meeting-comparison small', (items) => items.every((e) => e.scrollWidth <= e.clientWidth)),
    );
    assert.equal(await page.$$eval('.meeting-steps li', (e) => e.length), 5);
    assert.equal(await page.$$eval('.meeting-faq-item', (e) => e.length), 5);
    assert.equal(await page.$$eval('.meeting-related-card', (e) => e.length), 0);
    for (const id of ['choose', 'compare', 'tool-details', 'example']) {
      await page.$eval(`#${id}`, (el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
      await settle();
      if (id === 'tool-details') {
        await page.$$eval('.meeting-tool-detail img', (images) =>
          images.forEach((image) => {
            image.loading = 'eager';
          }),
        );
        await page.waitForFunction(() =>
          [...document.querySelectorAll('.meeting-tool-detail img')].every((e) => e.complete && e.naturalWidth > 0),
        );
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (process.env.SCREENSHOT_DIR)
        await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/complete-${id}-${width}.png` });
    }
    await page.$eval('.meeting-table-scroll', (e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const captionX = await page.$eval('.meeting-table-caption', (e) => e.getBoundingClientRect().x);
    await page.focus('.meeting-table-scroll');
    await page.keyboard.press('ArrowRight');
    await settle();
    assert.equal(await page.$eval('.meeting-table-caption', (e) => e.getBoundingClientRect().x), captionX);
    assert.ok(
      await page.$eval(
        '.meeting-table-caption',
        (e) => !e.closest('.meeting-table-scroll') && e.scrollWidth <= e.clientWidth,
      ),
    );
    if (width === 390) assert.ok(await page.$eval('.meeting-table-scroll', (e) => e.scrollLeft > 0));
    await page.click('[data-meeting-copy]');
    await page.waitForFunction(() => document.querySelector('.meeting-copy-status').textContent.includes('copied'));
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /ACTION ITEMS/);
    await page.click('.meeting-checklist input');
    assert.match(await page.$eval('.meeting-check-count', (e) => e.textContent), /1 of 4/);
    assert.equal(await page.$$eval('.meeting-layout-test', (e) => e.length), 0);
    assert.ok(
      await page.$$eval('.meeting-quick-decisions>a', (links) =>
        links.every((link) => document.querySelector(link.getAttribute('href'))),
      ),
    );
  }
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await settle();
  assert.equal(await page.$eval('meeting-guide', (e) => e.dataset.motionReady), undefined);
  await page.setJavaScriptEnabled(false);
  await page.reload({ waitUntil: 'domcontentloaded' });
  assert.equal(await page.$$eval('.meeting-comparison tbody tr', (e) => e.length), 10);
  assert.equal(await page.$$eval('.meeting-faq-item', (e) => e.length), 5);
  assert.deepEqual(errors, []);
  console.log(
    'PASS: 10 recommendations, 10 comparison rows, 10 details, three widths, real images, keyboard comparison scroll, copy, checklist, reduced motion, no JS.',
  );
} finally {
  await browser.close();
}
