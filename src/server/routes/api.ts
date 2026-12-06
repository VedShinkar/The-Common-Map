import { Hono } from 'hono';
import { context, reddit } from '@devvit/web/server';
import type { ApiErrorResponse, InitResponse } from '../../shared/api';

import { game } from './game';

export const api = new Hono();

api.route('/game', game);

api.get('/init', async (c) => {
  const { postId } = context;

  if (!postId) {
    console.error('API Init Error: postId not found in devvit context');
    return c.json<ApiErrorResponse>(
      {
        status: 'error',
        message: 'postId is required but missing from context',
      },
      400
    );
  }

  try {
    const username = await reddit.getCurrentUsername();

    return c.json<InitResponse>({
      type: 'init',
      postId,
      username: username ?? 'anonymous',
      status: 'ready',
    });
  } catch (error) {
    console.error(`API Init Error for post ${postId}:`, error);
    const errorMessage =
      error instanceof Error
        ? `Initialization failed: ${error.message}`
        : 'Unknown error during initialization';

    return c.json<ApiErrorResponse>(
      { status: 'error', message: errorMessage },
      500
    );
  }
});
