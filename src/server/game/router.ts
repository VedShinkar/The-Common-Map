
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { GameError, parseAction } from './engine.ts';
import type { GameService } from './service.ts';

type Identity = { userId: string | undefined; postId: string | undefined };

export function createGameRouter(service: GameService, identity: () => Identity) {
  const router = new Hono();
  router.use('*', async (c, next) => {
    c.header('Cache-Control', 'private, no-store');
    await next();
  });
  router.use('*', bodyLimit({ maxSize: 2048, onError: (c) => c.json({ message: 'Request is too large.' }, 413) }));
  router.onError((error, c) => {
    if (error instanceof GameError) return c.json({ message: error.message }, error.status);
    console.error('Expedition request failed', error.name);
    return c.json({ message: 'Expedition data is temporarily unavailable. Try again.' }, 503);
  });
  const session = () => {
    const current = identity();
    if (!current.postId) throw new GameError(400, 'Open the expedition from its Reddit post.');
    return current;
  };
  const playerIdentity = () => {
    const { userId } = session();
    if (!userId) throw new GameError(401, 'Sign in to Reddit to start an expedition.');
    return userId;
  };
  const json = async (c: Context): Promise<unknown> => {
    try { return await c.req.json<unknown>(); }
    catch { throw new GameError(400, 'Invalid JSON request.'); }
  };

  router.get('/state', async (c) => c.json(await service.state(session().userId)));
  router.post('/survey', async (c) => c.json(await service.action(playerIdentity(), parseAction(await json(c), 'survey'))));
  router.post('/guess', async (c) => c.json(await service.action(playerIdentity(), parseAction(await json(c), 'guess'))));
  router.get('/atlas', async (c) => {
    session();
    return c.json(await service.atlasForDate(c.req.query('date')));
  });
  router.get('/reveal', async (c) => c.json(await service.reveal(session().userId, c.req.query('date') ?? '')));
  router.post('/field-notes', async (c) => {
    const userId = playerIdentity();
    const data = await json(c);
    if (!data || typeof data !== 'object' || !('date' in data) || typeof data.date !== 'string' ||
        !('strategy' in data)) throw new GameError(400, 'Invalid field note request.');
    return c.json(await service.fieldNote(userId, data.date, data.strategy));
  });
  return router;
}
