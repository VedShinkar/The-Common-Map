
import type { ActionRequest, Mission, Survey } from '../../shared/game.ts';
import { isCoordinate, isIndex, sameCoordinate } from '../../shared/game.ts';
import { compassMatches, proximityBand, type Challenge } from './challenges.ts';

export type Player = {
  version: 1;
  site: number;
  variant: number;
  compass: Mission['compass'];
  proximity: Mission['proximity'];
  guesses: Mission['guesses'];
  requests: { id: string; action: ActionRequest['action'] }[];
  noteAt: number;
  fieldNote?: string;
};

export class GameError extends Error {
  constructor(readonly status: 400 | 401 | 404 | 409 | 429 | 503, message: string) {
    super(message);
  }
}

export function makePlayer(challenge: Challenge, site: number, variant: number): Player {
  if (!challenge.sites[site]?.private[variant]) throw new Error('Invalid assignment');
  return { version: 1, site, variant, compass: null, proximity: null, guesses: [], requests: [], noteAt: 0 };
}

export function projectMission(challenge: Challenge, player: Player): Mission {
  const site = challenge.sites[player.site];
  const clue = site?.private[player.variant];
  if (!site || !clue) throw new Error('Stored assignment is invalid');
  const solved = player.guesses.findIndex((guess) => guess.correct);
  return {
    landmark: { id: site.id, name: site.name },
    sharedClues: [site.shared[0].text, site.shared[1].text],
    privateClue: clue.text,
    compass: player.compass,
    proximity: player.proximity,
    guesses: player.guesses,
    status: solved >= 0 ? 'solved' : player.guesses.length === 2 ? 'unresolved' : 'active',
    score: solved === 0 ? 100 : solved === 1 ? 70 : 0,
    remaining: solved >= 0 ? 0 : 2 - player.guesses.length,
  };
}

function parseSurvey(value: unknown): Survey | null {
  if (typeof value !== 'object' || value === null || !('kind' in value)) return null;
  if (value.kind === 'compass' && 'axis' in value && 'index' in value &&
    (value.axis === 'row' || value.axis === 'col') && isIndex(value.index)) {
    return { kind: 'compass', axis: value.axis, index: value.index };
  }
  if (value.kind === 'proximity' && 'coordinate' in value && isCoordinate(value.coordinate)) {
    return { kind: 'proximity', coordinate: { x: value.coordinate.x, y: value.coordinate.y } };
  }
  return null;
}

export function parseAction(value: unknown, expected: ActionRequest['action']['kind']): ActionRequest {
  if (typeof value === 'object' && value !== null &&
    'date' in value && typeof value.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.date) &&
    'requestId' in value && typeof value.requestId === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(value.requestId) &&
    'action' in value && typeof value.action === 'object' && value.action !== null &&
    'kind' in value.action && value.action.kind === expected) {
    const { date, requestId, action } = value;
    if (action.kind === 'guess' && 'coordinate' in action && isCoordinate(action.coordinate)) {
      return { date, requestId, action: { kind: 'guess', coordinate: { x: action.coordinate.x, y: action.coordinate.y } } };
    }
    if (action.kind === 'survey' && 'survey' in action) {
      const survey = parseSurvey(action.survey);
      if (survey) return { date, requestId, action: { kind: 'survey', survey } };
    }
  }
  throw new GameError(400, 'Invalid expedition action.');
}

export function applyAction(challenge: Challenge, player: Player, request: ActionRequest): Player {
  if (request.date !== challenge.date) throw new GameError(409, 'This expedition has closed. Reload the daily chart.');
  const existing = player.requests.find(({ id }) => id === request.requestId);
  if (existing) {
    if (JSON.stringify(existing.action) !== JSON.stringify(request.action)) {
      throw new GameError(409, 'This request ID belongs to another action.');
    }
    return player;
  }
  const mission = projectMission(challenge, player);
  if (mission.status !== 'active') throw new GameError(409, 'This investigation has ended.');

  const target = challenge.sites[player.site]!.answer.coordinate;
  const { action } = request;
  const next = { ...player, requests: [...player.requests, { id: request.requestId, action }] };
  if (action.kind === 'guess') {
    if (player.guesses.some((guess) => sameCoordinate(guess.coordinate, action.coordinate))) {
      throw new GameError(409, 'You have already searched that sector.');
    }
    next.guesses = [...player.guesses, { coordinate: action.coordinate, correct: sameCoordinate(target, action.coordinate) }];
  } else if (action.survey.kind === 'compass') {
    if (player.compass) throw new GameError(409, 'The Compass Sweep has already been used.');
    next.compass = { ...action.survey, found: compassMatches(action.survey, target) };
  } else {
    if (player.proximity) throw new GameError(409, 'The Proximity Ping has already been used.');
    next.proximity = { ...action.survey, band: proximityBand(action.survey.coordinate, target) };
  }
  return next;
}
