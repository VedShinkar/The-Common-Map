
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { setTimeout as sleep } from 'node:timers/promises';
import { getChallenge } from '../src/server/game/challenges.ts';
import { MemoryStore } from '../src/server/game/memoryStore.ts';
import { createGameRouter } from '../src/server/game/router.ts';
import { GameService } from '../src/server/game/service.ts';
import { formatCoordinateCode } from '../src/shared/geography.ts';

const require = createRequire(new URL('../node_modules/@devvit/cli/package.json', import.meta.url));
const { JSDOM } = require('jsdom');
const today = '2026-12-07';
const service = new GameService(new MemoryStore(), () => new Date(`${today}T13:00:00Z`), () => 0);
const api = createGameRouter(service, () => ({ userId: 't2_frontend_test', postId: 't3_frontend_test' }));
const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'https://local.invalid/game.html' });
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
globalThis.MutationObserver = window.MutationObserver;
window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });

let releaseInitialLoad;
const initialLoad = new Promise((resolve) => { releaseInitialLoad = resolve; });
let firstState = true;
const guessIds = [];
let loseGuessReply = true;
globalThis.fetch = async (url, init) => {
  const path = url.slice('/api/game'.length);
  if (path === '/state' && firstState) {
    firstState = false;
    await initialLoad;
    return new Response(JSON.stringify({ message: 'Preview could not open the expedition.' }), { status: 503 });
  }
  const response = await api.request(path, init);
  if (path === '/guess') {
    guessIds.push(JSON.parse(init.body).requestId);
    if (loseGuessReply) {
      loseGuessReply = false;
      return new Response(JSON.stringify({ message: 'Preview lost the first reply.' }), { status: 503 });
    }
  }
  return response;
};

const body = () => document.body.textContent;
const buttons = () => [...document.querySelectorAll('button')];
const named = (name) => buttons().find((button) => button.textContent.trim() === name);
const cell = (code) => document.querySelector(`[role="gridcell"] button[aria-label^="${code},"]`);
const until = async (predicate, message) => {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (predicate()) return;
    await sleep(20);
  }
  assert.fail(message);
};

try {
  await import('../dist/client/game.js');
  await until(() => /Opening expedition/.test(body()), 'Loading state did not render');
  releaseInitialLoad();
  await until(() => /Preview could not open the expedition/.test(body()), 'Loading error did not render');
  named('Reload expedition').click();
  await until(() => named('Sweep'), 'Mission did not load after retry');
  assert.match(body(), /Private clue/);
  assert.equal(document.querySelectorAll('[role="gridcell"] button').length, 49);
  assert.equal(document.querySelectorAll('[role="gridcell"] button[tabindex="0"]').length, 1);
  assert.equal(named('Skip intro'), undefined);
  const codes = [...document.querySelectorAll('[role="gridcell"] button')].map((button) =>
    button.getAttribute('aria-label').split(',')[0]);
  for (const code of codes) {
    cell(code).click();
    await until(() => named(`Search sector ${code}`), `Sector ${code} cannot be selected`);
  }

  cell('D4').click();
  await until(() => named('Search sector D4'), 'D4 did not select');
  cell('D4').focus();
  cell('D4').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  await until(() => named('Search sector E4'), 'Arrow navigation did not select E4');
  assert.equal(document.activeElement, cell('E4'));

  named('Sweep').click();
  await until(() => /No signal|Signal detected/.test(body()), 'Sweep result missing');
  assert.match(cell('E4').getAttribute('aria-label'), /sweep no signal/);
  named('Ping E4').click();
  await until(() => /E4 · (Near|Medium|Far)/.test(body()), 'Proximity result missing');
  assert.match(cell('E4').getAttribute('aria-label'), /ping medium/);
  cell('A1').click();
  await until(() => named('Search sector A1'), 'A1 did not select');
  named('Search sector A1').click();
  await until(() => named('Confirm A1'), 'Confirmation missing');
  named('Cancel').click();
  await until(() => named('Search sector A1'), 'Cancel did not restore the search button');
  assert.equal(guessIds.length, 0);

  named('Search sector A1').click();
  await until(() => named('Confirm A1'), 'Confirmation missing after cancel');
  named('Confirm A1').click();
  await until(() => /Preview lost the first reply/.test(body()), 'Missing recoverable action error');
  named('View reveal').click();
  await until(() => named('Back to today'), 'Archive could not open after a lost reply');
  named('Back to today').click();
  await until(() => named('Retry action'), 'Pending retry disappeared after using the archive');
  named('Retry action').click();
  await until(() => /A1 · Ruled out/.test(body()), 'Retried guess did not display its result');
  assert.match(cell('A1').getAttribute('aria-label'), /ruled out/);
  assert.deepEqual(guessIds, [guessIds[0], guessIds[0]]);
  assert.match(body(), /1 guess left/);

  const target = getChallenge(today).sites[0].answer.coordinate;
  const code = formatCoordinateCode(target.x, target.y);
  cell(code).click();
  await until(() => named(`Search sector ${code}`), 'Final chart selection failed');
  named(`Search sector ${code}`).click();
  await until(() => named(`Confirm ${code}`), 'Second confirmation missing');
  named(`Confirm ${code}`).click();
  await until(() => /Landmark located/.test(body()), 'Win not shown');
  assert.match(body(), /70 pts/);
  assert.match(document.querySelector('tbody').textContent, /East Cliff Station11/);

  named('Prepare note').click();
  await until(() => document.querySelector('textarea')?.value.includes('Located · 70 points'), 'Field note draft missing');
  named('View reveal').click();
  await until(() => /Daily reveal/.test(body()), 'Archive reveal did not render');
  assert.equal(document.querySelectorAll('.chart-site').length, 3);
  named('Back to today').click();
  await until(() => /Landmark located/.test(body()), 'Could not return to today');
  assert.equal(document.querySelectorAll('.chart-site').length, 1);
  assert.match(cell(code).getAttribute('aria-label'), /landmark located/);
  console.log('Built React client passed: 49 selections, keyboard navigation, reduced motion, both surveys, retry, two guesses, score, atlas, field notes and reveal.');
} finally {
  window.close();
}
