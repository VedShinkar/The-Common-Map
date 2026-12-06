
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { createGameRouter } from '../src/server/game/router.ts';
import { GameService } from '../src/server/game/service.ts';
import { MemoryStore } from '../src/server/game/memoryStore.ts';

// Local browser QA against the built client and the real game routes.
const service = new GameService(new MemoryStore(), () => new Date('2026-12-07T13:00:00Z'), () => 0);
const app = createGameRouter(service, () => ({ userId: 't2_local_preview', postId: 't3_local_preview' }));
const mime = { html: 'text/html', js: 'text/javascript', png: 'image/png', css: 'text/css', map: 'application/json' };
const port = Number(process.env.COMMON_MAP_PREVIEW_PORT ?? 4173);
const server = createServer(async (incoming, response) => {
  try {
    const url = new URL(incoming.url ?? '/', `http://127.0.0.1:${port}`);
    if (url.pathname.startsWith('/api/game/')) {
      const init = { method: incoming.method, headers: new Headers(incoming.headers) };
      if (incoming.method === 'POST') {
        init.body = Readable.toWeb(incoming);
        init.duplex = 'half';
      }
      const route = await app.fetch(new Request(`http://127.0.0.1:${port}${url.pathname.slice(9)}${url.search}`, init));
      response.writeHead(route.status, Object.fromEntries(route.headers));
      response.end(Buffer.from(await route.arrayBuffer()));
      return;
    }
    const path = url.pathname === '/' ? '/game.html' : url.pathname;
    if (!/^\/[\w.-]+\.(html|js|png|css|map)$/.test(path)) throw new Error('Invalid preview path');
    const data = await readFile(new URL(`../dist/client${path}`, import.meta.url));
    response.writeHead(200, { 'Content-Type': mime[path.split('.').pop()] });
    response.end(data);
  } catch {
    response.writeHead(404);
    response.end('Preview asset missing. Run npm run build first.');
  }
});
server.listen(port, '127.0.0.1', () => console.log(`Common Map local preview at http://127.0.0.1:${port}`));
