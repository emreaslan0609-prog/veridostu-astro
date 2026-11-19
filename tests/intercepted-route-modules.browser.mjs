import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const origin = process.env.PREVIEW_URL ?? 'http://127.0.0.1:4321';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
});

try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`${origin}/tools`, { waitUntil: 'networkidle0' });

  const toolPath = await page.$eval('.all-tool-card', (card) => card.getAttribute('href'));
  assert.ok(toolPath, 'the directory exposes a tool detail link');
  await page.evaluate(() => {
    window.__routeFirstContentPaint = null;
    const observer = new MutationObserver(() => {
      const route = document.querySelector('.scene-route');
      const main = route?.querySelector('.scene-route-main');
      if (!main || window.__routeFirstContentPaint) return;
      requestAnimationFrame(() => {
        if (window.__routeFirstContentPaint) return;
        window.__routeFirstContentPaint = {
          loadingVisible: Boolean(route.querySelector('.scene-route-loading')),
          moduleReady: Boolean(main.querySelector('.tool-profile[data-navigation-ready="true"]')),
        };
        observer.disconnect();
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await page.click(`.all-tool-card[href="${toolPath}"]`);
  await page.waitForSelector('.scene-route [data-tool-detail]');

  assert.equal(new URL(page.url()).pathname, toolPath);
  await page.waitForFunction(
    () => document.querySelector('.scene-route .tool-profile')?.dataset.navigationReady === 'true',
  );
  await page.waitForFunction(() => window.__routeFirstContentPaint);
  assert.deepEqual(
    await page.evaluate(() => window.__routeFirstContentPaint),
    { loadingVisible: true, moduleReady: true },
    'the first content frame is initialized and crossfades over the loading surface',
  );
  assert.equal(
    await page.$eval('.scene-route .profile-nav a[aria-current="location"]', (link) => link.getAttribute('href')),
    '#features',
  );
  assert.equal(
    await page.$eval('.scene-route .profile-nav', (nav) => getComputedStyle(nav).display),
    'flex',
    'the intercepted detail applies its component styles',
  );
  assert.deepEqual(
    await page.$eval('.scene-route', (route) => ({
      position: getComputedStyle(route).position,
      bodyOverflow: getComputedStyle(document.body).overflow,
      scrollable: route.scrollHeight > route.clientHeight,
    })),
    { position: 'fixed', bodyOverflow: 'hidden', scrollable: true },
  );
  const lastSection = await page.$eval('.scene-route .profile-nav a:last-child', (link) => link.getAttribute('href'));
  await page.$eval('.scene-route', (route) => route.scrollTo({ top: route.scrollHeight, behavior: 'instant' }));
  await page.waitForFunction(
    (href) =>
      document.querySelector('.scene-route .profile-nav a[aria-current="location"]')?.getAttribute('href') === href,
    {},
    lastSection,
  );
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.scene-route'));
  assert.notEqual(await page.evaluate(() => getComputedStyle(document.body).overflow), 'hidden');
  await page.click(`.all-tool-card[href="${toolPath}"]`);
  await page.waitForSelector('.scene-route .tool-profile[data-navigation-ready]');
  assert.equal(
    await page.$eval('.scene-route .profile-nav a[aria-current="location"]', (link) => link.getAttribute('href')),
    '#features',
  );
  assert.deepEqual(errors, []);
  await page.close();

  const scenarioPage = await browser.newPage();
  const scenarioErrors = [];
  scenarioPage.on('pageerror', (error) => scenarioErrors.push(error.message));
  await scenarioPage.setViewport({ width: 1440, height: 900 });
  await scenarioPage.goto(origin, { waitUntil: 'networkidle0' });
  assert.equal(
    await scenarioPage.evaluate(() => customElements.get('meeting-guide')),
    undefined,
    'the home page does not eagerly register the meeting scenario module',
  );
  await scenarioPage.click('a[href="/scenarios/productivity/ai-meeting-notes"]');
  await scenarioPage.waitForSelector('.scene-route meeting-guide[data-motion-ready]');
  await scenarioPage.click('.scene-route .meeting-checklist input');
  assert.match(await scenarioPage.$eval('.scene-route .meeting-check-count', (count) => count.textContent), /1 of 4/);
  assert.deepEqual(scenarioErrors, []);
  console.log('PASS: intercepted details load and initialize only their page-owned CSS and JavaScript.');
} finally {
  await browser.close();
}
