import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const origin = process.env.PREVIEW_URL ?? 'http://127.0.0.1:4321';
const scenarioPath = '/scenarios/business/ai-financial-analysis';
const scenarioHtml = await fetch(`${origin}${scenarioPath}`).then((response) => response.text());
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
});

try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewport({ width: 1440, height: 900 });
  await page.evaluateOnNewDocument(
    (detailPath, detailHtml) => {
      const entries = [{ path: '/', state: null }];
      let index = 0;
      window.AigoPreview = {
        path: '/',
        state: null,
        ready: false,
        push(state, path) {
          entries.splice(index + 1, entries.length, { path, state });
          index += 1;
          this.path = path;
          this.state = state;
        },
        replace(state, path) {
          entries[index] = { path, state };
          this.path = path;
          this.state = state;
        },
        go(delta) {
          index = Math.max(0, Math.min(entries.length - 1, index + delta));
          this.path = entries[index].path;
          this.state = entries[index].state;
        },
        navigate(path) {
          this.path = path;
        },
        readPage(path) {
          if (path === detailPath) return detailHtml;
          throw new Error(`Unknown preview page: ${path}`);
        },
        registerBase() {
          this.ready = true;
        },
      };
    },
    scenarioPath,
    scenarioHtml,
  );

  await page.goto(origin, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.AigoPreview.ready);
  await page.click(`a[href="${scenarioPath}"]`);
  await page.waitForSelector('.scene-route [data-scenario-detail]');
  await page.waitForFunction(() =>
    [...document.querySelector('.scene-route').getAnimations()].every((animation) => animation.playState !== 'running'),
  );
  await page.$eval('.scene-route', (route) =>
    route.dispatchEvent(new WheelEvent('wheel', { deltaX: -180, bubbles: true, cancelable: true })),
  );
  await page.waitForFunction(() => window.AigoPreview.path === '/' && !document.querySelector('.scene-route'), {
    timeout: 3000,
  });

  assert.deepEqual(errors, []);
  console.log('PASS: swipe dismissal keeps preview history and the visible detail layer in sync.');

  const directPage = await browser.newPage();
  const directErrors = [];
  directPage.on('pageerror', (error) => directErrors.push(error.message));
  await directPage.setViewport({ width: 1440, height: 900 });
  await directPage.evaluateOnNewDocument((detailPath) => {
    const entries = [
      { path: '/', state: null },
      { path: detailPath, state: null },
    ];
    let index = 1;
    window.AigoPreview = {
      path: detailPath,
      state: null,
      ready: false,
      push(state, path) {
        entries.splice(index + 1, entries.length, { path, state });
        index += 1;
        this.path = path;
        this.state = state;
      },
      replace(state, path) {
        entries[index] = { path, state };
        this.path = path;
        this.state = state;
      },
      go(delta) {
        index = Math.max(0, Math.min(entries.length - 1, index + delta));
        this.path = entries[index].path;
        this.state = entries[index].state;
      },
      navigate(path) {
        this.path = path;
        document.querySelector('.page-shell')?.replaceChildren(
          Object.assign(document.createElement('h1'), {
            textContent: path === '/' ? 'Home route rendered' : 'Unexpected route',
          }),
        );
      },
      readPage() {
        throw new Error('Direct-entry history should not fetch an intercepted detail.');
      },
      registerBase() {
        this.ready = true;
      },
    };
  }, scenarioPath);

  await directPage.goto(`${origin}${scenarioPath}`, { waitUntil: 'networkidle0' });
  await directPage.waitForFunction(() => window.AigoPreview.ready);
  assert.equal(await directPage.$eval('body', (body) => body.dataset.page), 'scenario');
  assert.equal(await directPage.$$('.scene-route').then((routes) => routes.length), 0);
  await directPage.evaluate(() => {
    window.AigoPreview.go(-1);
    document.dispatchEvent(new Event('aigo:previewpop'));
  });
  await directPage.waitForFunction(
    () =>
      window.AigoPreview.path === '/' &&
      document.querySelector('.page-shell h1')?.textContent === 'Home route rendered',
    { timeout: 3000 },
  );

  assert.deepEqual(directErrors, []);
  console.log('PASS: direct-entry history renders the destination page after the URL changes.');
} finally {
  await browser.close();
}
