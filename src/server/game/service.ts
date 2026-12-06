
import { randomInt } from 'node:crypto';
import type { ActionRequest, Atlas, GameState, Reveal } from '../../shared/game.ts';
import { CHALLENGES, getChallenge, nextMidnight, utcDate, type Challenge } from './challenges.ts';
import { applyAction, GameError, makePlayer, projectMission, type Player } from './engine.ts';

type Transaction = {
  multi(): Promise<unknown>;
  unwatch(): Promise<unknown>;
  discard(): Promise<unknown>;
  set(key: string, value: string): Promise<unknown>;
  hIncrBy(key: string, field: string, value: number): Promise<unknown>;
  exec(): Promise<unknown[]>;
};

export type Store = {
  get(key: string): Promise<string | undefined>;
  hGetAll(key: string): Promise<Record<string, string>>;
  watch(key: string): Promise<Transaction>;
};
const playerKey = (date: string, identity: string) => `cm:v1:player:${date}:${identity}`;
const atlasKey = (date: string) => `cm:v1:atlas:${date}`;
const decodePlayer = (raw: string | undefined): Player | null => {
  if (raw === undefined) return null;
  const player: Player = JSON.parse(raw);
  if (player.version !== 1) throw new Error('Unexpected player schema');
  return player;
};

const countField = (kind: 'joined' | 'solved', id: string) => `${kind}:${id}`;
const noteStrategies = {
  elevation: 'Compare the elevation readings in sectors that have the same terrain.',
  terrain: 'Start with the terrain label, then compare sectors that share an edge.',
  compass: 'Use the Compass Sweep on a row or column that splits your candidate sectors.',
  distance: 'Choose a ping origin that gives your remaining candidates different distance bands.',
};

const isStrategy = (value: unknown): value is keyof typeof noteStrategies =>
  typeof value === 'string' && Object.hasOwn(noteStrategies, value);

export class GameService {
  constructor(
    private readonly store: Store,
    private readonly now: () => Date = () => new Date(),
    private readonly pick: (size: number) => number = randomInt,
  ) {}

  private async update(
    challenge: Challenge,
    identity: string,
    change: (player: Player) => Player,
  ): Promise<Player> {
    const key = playerKey(challenge.date, identity);
    for (let attempt = 0; attempt < 5; attempt++) {
      const tx = await this.store.watch(key);
      let queued = false;
      let executed = false;
      try {
        const existing = decodePlayer(await this.store.get(key));
        if (utcDate(this.now()) !== challenge.date) {
          throw new GameError(409, 'This expedition has closed. Reload the daily chart.');
        }
        const player = existing ?? makePlayer(challenge, this.pick(3), this.pick(3));
        const next = change(player);
        if (existing === next) return next;
        const site = challenge.sites[player.site]!;
        const firstSolve = projectMission(challenge, player).status !== 'solved' &&
          projectMission(challenge, next).status === 'solved';
        await tx.multi();
        queued = true;
        await tx.set(key, JSON.stringify(next));
        if (!existing) await tx.hIncrBy(atlasKey(challenge.date), countField('joined', site.id), 1);
        if (firstSolve) await tx.hIncrBy(atlasKey(challenge.date), countField('solved', site.id), 1);
        if (utcDate(this.now()) !== challenge.date) {
          throw new GameError(409, 'This expedition has closed. Reload the daily chart.');
        }
        const result = await tx.exec();
        executed = true;
        if (result.length > 0) return next;
      } finally {
        if (!executed) {
          await (queued ? tx.discard() : tx.unwatch()).catch(() => undefined);
        }
      }
    }
    throw new GameError(503, 'An expedition update is in progress. Try again.');
  }

  async atlas(challenge: Challenge): Promise<Atlas> {
    const counts = await this.store.hGetAll(atlasKey(challenge.date));
    return {
      title: challenge.title,
      date: challenge.date,
      tracks: challenge.sites.map(({ id, name }) => ({
        id, name,
        participants: Number(counts[countField('joined', id)] ?? 0),
        discoveries: Number(counts[countField('solved', id)] ?? 0),
      })),
    };
  }

  async atlasForDate(date?: string): Promise<Atlas> {
    const today = utcDate(this.now());
    const challenge = getChallenge(date ?? today);
    if (!challenge || challenge.date > today) throw new GameError(404, 'Expedition not found.');
    return this.atlas(challenge);
  }

  async state(identity: string | undefined): Promise<GameState> {
    const now = this.now();
    const today = utcDate(now);
    const challenge = getChallenge(today);
    const player = challenge && identity ? await this.update(challenge, identity, (current) => current) : null;
    return {
      today,
      serverTime: now.toISOString(),
      closesAt: nextMidnight(now),
      date: challenge?.date ?? null,
      title: challenge?.title ?? null,
      signedIn: Boolean(identity),
      mission: challenge && player ? projectMission(challenge, player) : null,
      fieldNote: player?.fieldNote ?? null,
      atlas: challenge ? await this.atlas(challenge) : null,
      history: CHALLENGES.filter(({ date }) => date < today)
        .map(({ date, title }) => ({ date, title })).reverse(),
    };
  }

  async action(identity: string, request: ActionRequest) {
    const challenge = this.active(request.date);
    const player = await this.update(challenge, identity, (current) => applyAction(challenge, current, request));
    return { mission: projectMission(challenge, player), atlas: await this.atlas(challenge) };
  }

  async reveal(identity: string | undefined, date: string): Promise<Reveal> {
    const challenge = getChallenge(date);
    if (!challenge) throw new GameError(404, 'Expedition not found.');
    if (date >= utcDate(this.now())) throw new GameError(409, 'Solutions unlock after the expedition closes at 00:00 UTC.');
    const record = identity ? decodePlayer(await this.store.get(playerKey(date, identity))) : null;
    const mission = record ? projectMission(challenge, record) : null;
    return {
      atlas: await this.atlas(challenge),
      solutions: challenge.sites.map(({ id, name, answer, shared }) => ({
        id, name, coordinate: answer.coordinate,
        explanation: `${name} is in sector ${answer.code}, charted as ${answer.terrainLabel.toLowerCase()} at ${answer.elevationMeters} m. ${shared[0].text} ${shared[1].text}`,
      })),
      mission: mission && {
        landmark: mission.landmark, status: mission.status, score: mission.score,
        guesses: mission.guesses, privateClue: mission.privateClue,
      },
      fieldNote: record?.fieldNote ?? null,
    };
  }

  async fieldNote(identity: string, date: string, strategy: unknown) {
    if (!isStrategy(strategy)) throw new GameError(400, 'Choose a field note observation.');
    const challenge = this.active(date);
    const player = await this.update(challenge, identity, (current) => {
      const now = this.now().getTime();
      if (current.noteAt && now - current.noteAt < 20_000) {
        throw new GameError(429, 'Wait 20 seconds before preparing another field note.');
      }
      const { landmark, status, score } = projectMission(challenge, current);
      const result = status === 'solved' ? `Located · ${score} points.` :
        status === 'unresolved' ? 'Awaiting the daily reveal.' : 'Investigation in progress.';
      const fieldNote = `Field notes · ${date} · ${landmark.name}\n${result} ${noteStrategies[strategy]}`;
      return { ...current, noteAt: now, fieldNote };
    });
    return { note: player.fieldNote };
  }

  active(date: string): Challenge {
    if (date !== utcDate(this.now())) throw new GameError(409, 'This expedition has closed. Reload the daily chart.');
    const challenge = getChallenge(date);
    if (!challenge) throw new GameError(404, 'No expedition is scheduled for this date.');
    return challenge;
  }
}
