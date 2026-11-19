import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

// Run against the component preview server: npm run components.
// CHROME_PATH can select a local Chromium executable on other platforms.
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const width of [1440, 1100, 900, 390, 320]) {
    await page.setViewport({ width, height: 1000 });
    await page.goto(`${process.env.PREVIEW_URL ?? 'http://127.0.0.1:4322'}/scenarios/productivity/ai-meeting-notes/`, {
      waitUntil: 'domcontentloaded',
    });
    await page.waitForSelector('meeting-guide[data-motion-ready]');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() =>
      [...document.querySelectorAll('.meeting-title-line > span')].every((el) => {
        const style = getComputedStyle(el);
        return Math.abs(new DOMMatrixReadOnly(style.transform).m42) < 0.1 && Number(style.opacity) === 1;
      }),
    );
    assert.equal(await page.$$eval('h1', (nodes) => nodes.length), 1);
    assert.equal(await page.$eval('.meeting-art img', (el) => getComputedStyle(el).transform), 'none');
    assert.equal(await page.$eval('.meeting-art', (el) => getComputedStyle(el).clipPath), 'none');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.ok(
      await page.$$eval('.meeting-title-line', (nodes) => nodes.every((el) => el.scrollWidth <= el.clientWidth + 1)),
    );
    assert.equal(await page.$eval('.meeting-cta', (el) => getComputedStyle(el).color), 'rgb(7, 7, 7)');
    if (process.env.SCREENSHOT_DIR)
      await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/impact-hero-${width}.png` });
    await page.click('.meeting-toc a[href="#example"]');
    await page.waitForFunction(
      () => document.querySelector('.meeting-toc a[href="#example"]').getAttribute('aria-current') === 'location',
    );
    assert.equal(await page.$eval('#example', (el) => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
    assert.equal(await page.$$eval('.meeting-faq-item', (nodes) => nodes.length), 5);
    if (process.env.SCREENSHOT_DIR)
      await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/impact-example-${width}.png` });
  }
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!customElements.get('meeting-guide'));
  assert.equal(await page.$eval('meeting-guide', (el) => el.dataset.motionReady), undefined);
  await page.setJavaScriptEnabled(false);
  await page.reload({ waitUntil: 'domcontentloaded' });
  assert.match(await page.$eval('.meeting-template', (el) => el.textContent), /ACTION ITEMS/);
  assert.deepEqual(errors, []);
  console.log(
    'PASS: five widths, unclipped titles, static hero, example contrast, anchors, FAQ, reduced motion and no-JS content.',
  );
} finally {
  await browser.close();
}
