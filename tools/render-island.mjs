
import { writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { renderIslandTerrain } from '../src/client/utils/terrainRenderer.ts';

function chunk(type, data) {
  const tag = Buffer.from(type);
  const header = Buffer.alloc(8);
  const crc = Buffer.alloc(4);
  header.writeUInt32BE(data.length, 0);
  tag.copy(header, 4);
  crc.writeUInt32BE(crc32(Buffer.concat([tag, data])));
  return Buffer.concat([header, data, crc]);
}

function render(size, filename) {
  let rgba;
  const canvas = {
    getContext: () => ({
      createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4) }),
      putImageData: ({ data }) => { rgba = data; },
    }),
  };
  const metrics = renderIslandTerrain(canvas, size, 1);
  const stride = size * 3;
  const bytes = Buffer.alloc((stride + 1) * size);
  const filters = [Buffer.alloc(stride), Buffer.alloc(stride), Buffer.alloc(stride)];
  let previous = Buffer.alloc(stride);
  // Pick a lossless row filter based on the smallest residuals.
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(stride);
    for (let x = 0; x < size; x++) {
      const position = 4 * (y * size + x);
      row[x * 3] = rgba[position];
      row[x * 3 + 1] = rgba[position + 1];
      row[x * 3 + 2] = rgba[position + 2];
    }
    const costs = [0, 0, 0];
    for (let index = 0; index < stride; index++) {
      const left = index < 3 ? 0 : row[index - 3];
      const above = previous[index];
      const predictions = [left, above, (left + above) >> 1];
      for (let filter = 0; filter < 3; filter++) {
        const residual = row[index] - predictions[filter];
        costs[filter] += Math.min(Math.abs(residual), 256 - Math.abs(residual));
        filters[filter][index] = residual;
      }
    }
    const best = costs.indexOf(Math.min(...costs));
    const offset = y * (stride + 1);
    bytes[offset] = best + 1;
    filters[best].copy(bytes, offset + 1);
    previous = row;
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 2;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(bytes, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  writeFileSync(new URL('../public/' + filename, import.meta.url), png);
  console.log(size + ' x ' + size + ', ' + png.length + ' PNG bytes, ' + metrics.renderTimeMs + ' ms offline render');
}

render(560, 'charted-island-small.png');
render(1120, 'charted-island.png');