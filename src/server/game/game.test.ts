
import assert from 'node:assert/strict';
import test from 'node:test';
import { ISLAND } from '../../shared/geography.ts';
import type { ActionRequest, GameState, Mission, Reveal } from '../../shared/game.ts';
import {
  CHALLENGES, compassMatches, getChallenge, nextMidnight, proximityBand, utcDate, validateChallenges,
} from './challenges.ts';
import { applyAction, makePlayer, projectMission } from './engine.ts';
import { MemoryStore } from './memoryStore.ts';
import { createGameRouter } from './router.ts';
import { GameService } from './service.ts';

const date = '2026-12-07';
const challenge = getChallenge(date)!;
const target = challenge.sites[0].answer.coordinate;
const wrong = { x: 0, y: 0 };
const secondWrong = { x: 1, y: 0 };
const guess = (requestId: string, coordinate = target, day = date): ActionRequest =>
  ({ date: day, requestId, action: { kind: 'guess', coordinate } });
const sweep: ActionRequest = {
  date, requestId: 'compass-001', action: { kind: 'survey', survey: { kind: 'compass', axis: 'col', index: target.x } },
};
const ping: ActionRequest = {
  date, requestId: 'proximity-001', action: { kind: 'survey', survey: { kind: 'proximity', coordinate: wrong } },
};

function setup(choices = [0, 0, 0, 1]) {
  let now = new Date(`${date}T23:59:00Z`);
  const store = new MemoryStore();
  const service = new GameService(store, () => now, () => choices.shift() ?? 0);
  const client = (userId: string | undefined, postId: string | undefined = 't3_test') =>
    createGameRouter(service, () => ({ userId, postId }));
  const changeTime = (value: string) => { now = new Date(value); };
  const post = (app: ReturnType<typeof client>, path: string, body: unknown) =>
    app.request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { client, changeTime, post, service, store };
}

void test('the submission window and seven reserves validate against the chart and reset at midnight UTC', () => {
  assert.equal(CHALLENGES.length, 18);
  assert.equal(ISLAND.sectors.flat().length, 49);
  const report = validateChallenges();
  assert.equal(report.dossiers, 162);
  assert.ok(report.directDeductions < report.dossiers / 2);
  assert.ok(report.upperCandidates >= 4);
  const before = new Date('2026-12-08T05:29:59+05:30');
  const after = new Date('2026-12-08T05:30:00+05:30');
  assert.equal(utcDate(before), date);
  assert.equal(utcDate(after), '2026-12-08');
  assert.equal(nextMidnight(before), '2026-12-08T00:00:00.000Z');
});

void test('survey semantics hold for every target and every valid probe', () => {
  const sectors = ISLAND.sectors.flat();
  for (const challenge of CHALLENGES) {
    for (const { answer } of challenge.sites) {
      for (const { coordinate } of sectors) {
        const steps = Math.abs(coordinate.x - answer.coordinate.x) + Math.abs(coordinate.y - answer.coordinate.y);
        assert.equal(proximityBand(coordinate, answer.coordinate), ['Near', 'Near', 'Medium', 'Medium'][steps] ?? 'Far');
        assert.equal(compassMatches({ kind: 'compass', axis: 'row', index: coordinate.y }, answer.coordinate), coordinate.y === answer.coordinate.y);
        assert.equal(compassMatches({ kind: 'compass', axis: 'col', index: coordinate.x }, answer.coordinate), coordinate.x === answer.coordinate.x);
      }
    }
  }
});

void test('the two attempts yield exactly 100 and 70, or an unresolved zero', () => {
  const player = makePlayer(challenge, 0, 0);
  const solveFirst = applyAction(challenge, player, guess('guess-first'));
  assert.equal(projectMission(challenge, solveFirst).score, 100);
  assert.equal(projectMission(challenge, solveFirst).remaining, 0);
  const miss = applyAction(challenge, player, guess('guess-miss1', wrong));
  assert.equal(projectMission(challenge, miss).remaining, 1);
  const solveSecond = applyAction(challenge, miss, guess('guess-second'));
  assert.equal(projectMission(challenge, solveSecond).score, 70);
  const exhausted = applyAction(challenge, miss, guess('guess-miss2', secondWrong));
  assert.equal(projectMission(challenge, exhausted).score, 0);
  assert.equal(projectMission(challenge, exhausted).status, 'unresolved');
  assert.throws(() => applyAction(challenge, exhausted, guess('guess-third')));
});

void test('identity is trusted from the post, and different dossiers disclose only the assigned private clue', async () => {
  const { client, post } = setup();
  const a = client('t2_A');
  const b = client('t2_B');
  const anonymous = client(undefined);
  const oldIdentity = await a.request('/state?userId=t2_B');
  const stateA: GameState = await oldIdentity.json();
  const stateB: GameState = await (await b.request('/state')).json();
  assert.equal(oldIdentity.headers.get('cache-control'), 'private, no-store');
  assert.equal(stateA.mission?.landmark.id, stateB.mission?.landmark.id);
  assert.deepEqual(stateA.mission?.sharedClues, stateB.mission?.sharedClues);
  assert.notEqual(stateA.mission?.privateClue, stateB.mission?.privateClue);
  const refreshed: GameState = await (await a.request('/state')).json();
  assert.equal(refreshed.mission?.privateClue, stateA.mission?.privateClue);
  assert.equal(JSON.stringify(refreshed).includes(stateB.mission?.privateClue ?? 'missing'), false);
  assert.equal(JSON.stringify(refreshed).includes('"coordinate"'), false);
  const guest: GameState = await (await anonymous.request('/state')).json();
  assert.equal(guest.mission, null);
  assert.equal((await post(anonymous, '/guess', { ...guess('forged-id'), userId: 't2_A' })).status, 401);
  const outsidePost = createGameRouter(new GameService(new MemoryStore()), () => ({ userId: 't2_A', postId: undefined }));
  assert.equal((await outsidePost.request('/state')).status, 400);
});

void test('guess scoring and assignment ignore client-supplied state', async () => {
  const { client, post } = setup();
  const app = client('t2_A');
  const response = await post(app, '/guess', {
    ...guess('forged-score', wrong), userId: 't2_B', score: 100, status: 'solved', correct: true,
  });
  assert.equal(response.status, 200);
  const result: { mission: Mission } = await response.json();
  assert.equal(result.mission.score, 0);
  assert.equal(result.mission.remaining, 1);
  assert.equal(result.mission.guesses[0]?.correct, false);
  const other: GameState = await (await client('t2_B').request('/state')).json();
  assert.equal(other.mission?.remaining, 2);
});

void test('survey usage, results, and guessed sectors persist and invalid payloads consume nothing', async () => {
  const { client, post } = setup();
  const app = client('t2_A');
  assert.equal((await post(app, '/guess', guess('invalid-coordinate', { x: 7, y: 0 }))).status, 400);
  assert.equal((await post(app, '/survey', { ...sweep, action: { kind: 'survey', survey: { kind: 'compass', axis: 'ROW', index: 0 } } })).status, 400);
  assert.equal((await post(app, '/survey', sweep)).status, 200);
  assert.equal((await post(app, '/survey', sweep)).status, 200);
  assert.equal((await post(app, '/survey', { ...sweep, requestId: 'another-sweep' })).status, 409);
  assert.equal((await post(app, '/survey', ping)).status, 200);
  assert.equal((await post(app, '/guess', guess('wrong-guess', wrong))).status, 200);
  assert.equal((await post(app, '/guess', guess('same-sector', wrong))).status, 409);
  const state: GameState = await (await app.request('/state')).json();
  assert.equal(state.mission?.remaining, 1);
  assert.equal(state.mission?.compass?.found, true);
  assert.equal(state.mission?.proximity?.band, proximityBand(wrong, target));
  assert.deepEqual(state.mission?.guesses, [{ coordinate: wrong, correct: false }]);
  assert.equal(JSON.stringify(state.mission).includes('"answer"'), false);
});

void test('concurrent duplicate wins count once, and the player record survives service recreation', async () => {
  const { client, post, store, service } = setup();
  const app = client('t2_A');
  const [a, b] = await Promise.all([post(app, '/guess', guess('first-search')), post(app, '/guess', guess('first-search'))]);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  const changed = await post(app, '/guess', guess('first-search', wrong));
  assert.equal(changed.status, 409);
  const atlas = await service.atlas(challenge);
  assert.equal(atlas.tracks[0]?.participants, 1);
  assert.equal(atlas.tracks[0]?.discoveries, 1);
  const fresh = new GameService(store, () => new Date(`${date}T23:59:01Z`));
  const saved = await fresh.state('t2_A');
  assert.equal(saved.mission?.score, 100);
});

void test('racing actions cannot consume a survey twice or exceed two guesses', async () => {
  const { client, post } = setup();
  const app = client('t2_A');
  const competing = { ...sweep, requestId: 'compass-002' };
  const surveys = await Promise.all([post(app, '/survey', sweep), post(app, '/survey', competing)]);
  assert.deepEqual(surveys.map(({ status }) => status).sort(), [200, 409]);
  const responses = await Promise.all([wrong, secondWrong, { x: 2, y: 0 }].map((coordinate, index) =>
    post(app, '/guess', guess(`concurrent-${index}`, coordinate))));
  assert.deepEqual(responses.map(({ status }) => status).sort(), [200, 200, 409]);
});

void test('reveal stays sealed until midnight and yesterday’s form cannot act on today’s mission', async () => {
  const { client, changeTime, post } = setup();
  const app = client('t2_A');
  await app.request('/state');
  const atlas = await app.request('/atlas');
  assert.equal(atlas.status, 200);
  assert.equal((await atlas.json()).date, date);
  assert.equal((await app.request('/atlas?date=2026-12-08')).status, 404);
  assert.equal((await app.request(`/reveal?date=${date}`)).status, 409);
  assert.equal((await app.request('/reveal?date=2099-01-01')).status, 404);
  changeTime('2026-12-08T00:00:00Z');
  assert.equal((await post(app, '/guess', guess('yesterday-action'))).status, 409);
  const response = await app.request(`/reveal?date=${date}`);
  const reveal: Reveal = await response.json();
  assert.equal(response.status, 200);
  assert.equal(reveal.solutions.length, 3);
  assert.deepEqual(reveal.solutions[0]?.coordinate, target);
  assert.ok(reveal.mission?.privateClue);
  const visitor: Reveal = await (await client(undefined).request(`/reveal?date=${date}`)).json();
  assert.equal(visitor.mission, null);
  const today: GameState = await (await app.request('/state')).json();
  assert.equal(today.date, '2026-12-08');
  assert.equal(today.mission?.remaining, 2);
  changeTime('2026-12-16T00:00:00Z');
  const noSchedule: GameState = await (await app.request('/state')).json();
  assert.equal(noSchedule.date, null);
  assert.equal(noSchedule.history.length, CHALLENGES.length);
});

void test('field note drafts use bounded observations, omit coordinates and clues, and are throttled', async () => {
  const { client, post, changeTime } = setup();
  const app = client('t2_A');
  const noteData = { date, strategy: 'distance' };
  assert.equal((await post(app, '/field-notes', { ...noteData, strategy: 'x'.repeat(3000) })).status, 413);
  assert.equal((await post(app, '/field-notes', { ...noteData, strategy: '<script>' })).status, 400);
  const first = await post(app, '/field-notes', noteData);
  const body: { note: string } = await first.json();
  assert.equal(first.status, 200);
  const state: GameState = await (await app.request('/state')).json();
  const mission: Mission | null = state.mission;
  assert.ok(mission);
  assert.ok(body.note.length <= 280 && body.note.includes(mission.landmark.name));
  assert.equal(state.fieldNote, body.note);
  const other: GameState = await (await client('t2_B').request('/state')).json();
  assert.equal(other.fieldNote, null);
  assert.ok(!body.note.includes(mission.privateClue));
  assert.ok(!body.note.includes(challenge.sites[0].answer.code));
  assert.equal((await post(app, '/field-notes', noteData)).status, 429);
  changeTime(`${date}T23:59:21Z`);
  assert.equal((await post(app, '/field-notes', noteData)).status, 200);
  changeTime('2026-12-08T00:00:00Z');
  const archived: Reveal = await (await app.request(`/reveal?date=${date}`)).json();
  const otherArchive: Reveal = await (await client('t2_B').request(`/reveal?date=${date}`)).json();
  assert.equal(archived.fieldNote, body.note);
  assert.equal(otherArchive.fieldNote, null);
});

void test('simultaneous discoveries roll up across different players without counting failures', async () => {
  const { client, post } = setup([0, 0, 0, 0, 0, 0]);
  const players = Array.from({ length: 18 }, (_, index) => client(`t2_crew_${index}`));
  assert.deepEqual((await Promise.all(players.map((app) => post(app, '/guess', guess('crew-first')))))
    .map(({ status }) => status), Array(18).fill(200));
  const outsider = client('t2_unsolved');
  await post(outsider, '/guess', guess('crew-wrong', wrong));
  const atlas = await (await outsider.request('/atlas')).json();
  assert.equal(atlas.tracks[0].participants, 19);
  assert.equal(atlas.tracks[0].discoveries, 18);
});
