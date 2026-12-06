
import type { Coordinate } from './island.ts';

export type Band = 'Near' | 'Medium' | 'Far';
export type Survey =
  | { kind: 'compass'; axis: 'row' | 'col'; index: number }
  | { kind: 'proximity'; coordinate: Coordinate };

export type CompassResult = Extract<Survey, { kind: 'compass' }> & { found: boolean };
export type ProximityResult = Extract<Survey, { kind: 'proximity' }> & { band: Band };
export type Guess = { coordinate: Coordinate; correct: boolean };
export type LandmarkId = 'observatory' | 'archive' | 'beacon';

export type Track = { id: LandmarkId; name: string; participants: number; discoveries: number };
export type Atlas = { date: string; title: string; tracks: Track[] };
export type MissionStatus = 'active' | 'solved' | 'unresolved';
export type Mission = {
  landmark: { id: LandmarkId; name: string };
  sharedClues: readonly [string, string];
  privateClue: string;
  compass: CompassResult | null;
  proximity: ProximityResult | null;
  guesses: Guess[];
  remaining: number;
  status: MissionStatus;
  score: 0 | 70 | 100;
};

export type GameState = {
  today: string;
  serverTime: string;
  closesAt: string;
  date: string | null;
  title: string | null;
  signedIn: boolean;
  mission: Mission | null;
  fieldNote: string | null;
  atlas: Atlas | null;
  history: { date: string; title: string }[];
};

export type Reveal = {
  atlas: Atlas;
  solutions: { id: LandmarkId; name: string; coordinate: Coordinate; explanation: string }[];
  mission: Pick<Mission, 'landmark' | 'status' | 'score' | 'guesses' | 'privateClue'> | null;
  fieldNote: string | null;
};

export type Action =
  | { kind: 'survey'; survey: Survey }
  | { kind: 'guess'; coordinate: Coordinate };
export type ActionRequest = { date: string; requestId: string; action: Action };

export const isIndex = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < 7;

export const isCoordinate = (value: unknown): value is Coordinate =>
  typeof value === 'object' && value !== null &&
  'x' in value && 'y' in value && isIndex(value.x) && isIndex(value.y);

export const sameCoordinate = (a: Coordinate, b: Coordinate): boolean => a.x === b.x && a.y === b.y;
