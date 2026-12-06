
import { context, redis } from '@devvit/web/server';
import { createGameRouter } from '../game/router.ts';
import { GameService } from '../game/service.ts';

export const game = createGameRouter(new GameService(redis), () => ({
  userId: context.userId,
  postId: context.postId,
}));
