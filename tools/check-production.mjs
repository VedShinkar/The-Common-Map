
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { CHALLENGES } from '../src/server/game/challenges.ts';

const client = new URL('../dist/client/', import.meta.url);
const expected = ['game.html', 'splash.html', 'charted-island.png', 'charted-island-small.png'];
const files = await readdir(client);
for (const asset of expected) assert.ok(files.includes(asset), `Missing client asset: ${asset}`);
const artifacts = await Promise.all(files.filter((file) => /\.(?:css|html|js|map)$/.test(file))
  .map(async (file) => [file, await readFile(new URL(file, client), 'utf8')]));
const definitions = CHALLENGES.flatMap(({ sites }) => sites);
for (const [file, content] of artifacts) {
  assert.ok(!/LandmarkPreview|mockIsland|\/server\/game\/challenges/.test(content), `Server game data in ${file}`);
  assert.ok(!definitions.some(({ name, private: clues }) =>
    content.includes(name) || clues.some(({ text }) => content.includes(text))),
  `Private expedition data in ${file}`);
}
const raster = await readFile(new URL('charted-island.png', client));
const small = await readFile(new URL('charted-island-small.png', client));
assert.deepEqual([raster.readUInt32BE(16), raster.readUInt32BE(20)], [1120, 1120]);
assert.deepEqual([small.readUInt32BE(16), small.readUInt32BE(20)], [560, 560]);
assert.ok(small.length < raster.length / 2, 'The smaller chart should provide a meaningful transfer reduction');
const server = await readFile(new URL('../dist/server/index.cjs', import.meta.url), 'utf8');
assert.ok(definitions.every(({ name }) => server.includes(name)), 'Server bundle omitted expedition content');
console.log(`Verified ${artifacts.length} client assets, server-only expedition content, and chart rasters of ${small.length} and ${raster.length} bytes.`);
