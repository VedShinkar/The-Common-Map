import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { getChallenge } from '../src/server/game/challenges.ts';
import { MemoryStore } from '../src/server/game/memoryStore.ts';
import { createGameRouter } from '../src/server/game/router.ts';
import { GameService } from '../src/server/game/service.ts';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.COMMON_MAP_PLAYWRIGHT || 'playwright');
const binary = process.env.COMMON_MAP_CHROMIUM;
const browser = await chromium.launch(binary ? { executablePath: binary } : {});
const origin = 'http://127.0.0.1:4173';
const screenshots = new URL('../dist/qa/', import.meta.url);
const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png' };
const now = new Date('2026-12-07T13:00:00Z');
const service = new GameService(new MemoryStore(), () => now, () => 0);
const chart = new URL('../dist/client/', import.meta.url);
const widths = [
  { width: 1440, height: 900, mobile: false, scale: 1 },
  { width: 1366, height: 768, mobile: false, scale: 1 },
  { width: 390, height: 844, mobile: true, scale: 2 },
  { width: 375, height: 812, mobile: true, scale: 1.5 },
];

try {
  await mkdir(screenshots, { recursive: true });
  for (const { width, height, mobile, scale } of widths) {
    const size = width + 'x' + height;
    const api = createGameRouter(service, () => ({ userId: 't2_view_' + size, postId: 't3_release_fixture' }));
    const context = await browser.newContext({
      viewport: { width, height }, deviceScaleFactor: scale, isMobile: mobile, hasTouch: mobile,
      reducedMotion: mobile ? 'reduce' : 'no-preference',
    });
    await context.route('**/*', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/favicon.ico') return route.fulfill({ status: 204 });
      if (url.pathname.startsWith('/api/game/')) {
        const body = request.postData();
        const reply = await api.request(url.pathname.slice(9) + url.search, {
          method: request.method(), headers: request.headers(), ...(body !== null ? { body } : {}),
        });
        return route.fulfill({
          status: reply.status, headers: Object.fromEntries(reply.headers),
          body: Buffer.from(await reply.arrayBuffer()),
        });
      }
      if (!/^\/[\w.-]+\.(html|js|css|png)$/.test(url.pathname)) return route.abort();
      const asset = url.pathname.slice(1);
      return route.fulfill({ body: await readFile(new URL(asset, chart)), contentType: mime[asset.split('.').pop()] });
    });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('console', (entry) => {
      if (entry.type() === 'error') pageErrors.push(entry.text());
    });
    if (width === 1440 || width === 375) {
      await page.addInitScript((gameUrl) => {
        // A local shell captures the actual installed SDK's expansion message.
        window.devvit = { context: { username: 'local_fixture' }, entrypoints: { game: gameUrl } };
        window.expandedEntry = null;
        window.addEventListener('message', ({ data }) => {
          if (data?.type === 'devvit-internal' && data.immersiveMode?.entryUrl) {
            window.expandedEntry = data.immersiveMode.entryUrl;
          }
        });
      }, origin + '/game.html');
      await page.goto(origin + '/splash.html');
      await page.getByRole('heading', { name: 'The Common Map' }).waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      if (mobile) {
        await page.getByRole('button', { name: 'Open the expedition' }).tap();
      } else {
        await page.getByRole('button', { name: 'Open the expedition' }).press('Enter');
      }
      await page.waitForFunction((gameUrl) => window.expandedEntry === gameUrl, origin + '/game.html');
      if (mobile) {
        await page.screenshot({ path: fileURLToPath(new URL('inline-375x812.png', screenshots)), scale: 'css' });
      }
    }
    const started = performance.now();
    await page.goto(origin + '/game.html');
    await page.getByRole('heading', { name: 'East Cliff Station' }).waitFor();
    await page.locator('.terrain-image').evaluate((image) => image.decode());
    await page.locator('.skip-chart').waitFor({ state: 'hidden' });
    assert.equal(await page.getByRole('gridcell').count(), 49);
    const metrics = await page.evaluate(() => {
      const image = document.querySelector('.terrain-image');
      const imageTiming = performance.getEntriesByName(image.currentSrc).at(-1);
      const documentWidth = document.documentElement.scrollWidth;
      return {
        width: innerWidth, height: innerHeight, documentWidth, documentHeight: document.documentElement.scrollHeight,
        image: image.currentSrc.split('/').pop(), imageResponseMs: Math.round(imageTiming?.responseEnd ?? 0),
        mapColumns: getComputedStyle(document.querySelector('.expedition-layout')).display,
      };
    });
    assert.equal(metrics.width, width);
    assert.equal(metrics.height, height);
    assert.equal(metrics.documentWidth, width, 'Horizontal scroll at ' + size);
    assert.equal(metrics.mapColumns, mobile ? 'flex' : 'grid');
    const session = await context.newCDPSession(page);
    const heap = await session.send('Runtime.getHeapUsage');
    const elapsed = Math.round(performance.now() - started);
    await page.screenshot({ path: fileURLToPath(new URL(size + '.png', screenshots)), scale: 'css' });
    if (mobile) {
      await page.screenshot({ path: fileURLToPath(new URL(size + '-full.png', screenshots)), fullPage: true, scale: 'css' });
      await page.getByRole('button', { name: /^B3,/ }).tap();
      assert.equal(await page.getByRole('gridcell', { selected: true }).getByRole('button').count(), 1);
      await page.getByRole('button', { name: 'Ping B3' }).tap();
      await page.getByText('B3 · Far', { exact: true }).waitFor();
      assert.match(await page.getByRole('button', { name: /^B3,/ }).getAttribute('aria-label'), /ping far/);
    } else {
      const cell = page.getByRole('button', { name: /^D4,/ });
      await cell.focus();
      await cell.press('ArrowRight');
      await page.getByRole('button', { name: /^E4,/ }).evaluate((button) => {
        if (document.activeElement !== button) throw new Error('Chart keyboard navigation failed');
      });
    }
    if (width === 1440) {
      await page.getByRole('button', { name: 'Sweep' }).click();
      await page.getByText('Row 4 · No signal', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Ping E4' }).click();
      await page.getByText('E4 · Medium', { exact: true }).waitFor();
      assert.match(await page.getByRole('button', { name: /^E4,/ }).getAttribute('aria-label'),
        /ping medium, sweep no signal/);
      await page.screenshot({ path: fileURLToPath(new URL('survey-1440x900.png', screenshots)), scale: 'css' });
      const { code } = getChallenge('2026-12-07').sites[0].answer;
      await page.getByRole('button', { name: new RegExp('^' + code + ',') }).click();
      await page.getByRole('button', { name: 'Search sector ' + code }).click();
      await page.getByRole('button', { name: 'Confirm ' + code }).click();
      await page.getByText('Landmark located.', { exact: false }).waitFor();
      assert.match(await page.getByRole('button', { name: new RegExp('^' + code + ',') }).getAttribute('aria-label'),
        /landmark located/);
      await page.getByText('Share Field Notes', { exact: true }).click();
      await page.getByRole('button', { name: 'Prepare note' }).click();
      await page.getByText('Draft saved.', { exact: true }).waitFor();
      await page.reload();
      assert.equal(await page.locator('.skip-chart').count(), 0);
      await page.getByText('Landmark located.', { exact: false }).waitFor();
      await page.getByText('Share Field Notes', { exact: true }).click();
      assert.match(await page.getByRole('textbox', { name: 'Field note draft' }).inputValue(), /100 points/);
      await page.getByRole('button', { name: 'View reveal' }).click();
      await page.getByRole('region', { name: 'Daily reveal' }).waitFor();
      await page.locator('h1').evaluate((title) => {
        if (document.activeElement !== title || scrollY > 1) throw new Error('Archive did not return focus to the title');
      });
      await page.screenshot({ path: fileURLToPath(new URL('archive-1440x900.png', screenshots)), scale: 'css' });
    }
    assert.deepEqual(pageErrors, []);
    console.log(JSON.stringify({ size, ...metrics, loadAndIntroMs: elapsed, jsHeapBytes: heap.usedSize }));
    await context.close();
  }
} finally {
  await browser.close();
}
