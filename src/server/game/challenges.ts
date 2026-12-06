
import { ISLAND } from '../../shared/geography.ts';
import { sameCoordinate, type Band, type LandmarkId, type Survey } from '../../shared/game.ts';
import type { Coordinate, IslandSector, TerrainType } from '../../shared/island.ts';

type Clue = { text: string; matches: (sector: IslandSector) => boolean };
type Triple<T> = readonly [T, T, T];
type Site = {
  id: LandmarkId;
  name: string;
  answer: IslandSector;
  shared: readonly [Clue, Clue];
  private: Triple<Clue>;
};
export type Challenge = { date: string; title: string; sites: Triple<Site> };

const sectors = ISLAND.sectors.flat();
const terrain = (text: string, ...types: TerrainType[]): Clue => ({
  text,
  matches: (sector) => types.includes(sector.terrain),
});
const elevation = (min: number, max: number): Clue => ({
  text: min === 0 ? `The sector is at or below ${max} m.` : `Elevation is between ${min} and ${max} m, inclusive.`,
  matches: ({ elevationMeters }) => elevationMeters >= min && elevationMeters <= max,
});
const region = (text: string, matches: (coordinate: Coordinate) => boolean): Clue => ({
  text,
  matches: ({ coordinate }) => matches(coordinate),
});
const distance = (a: Coordinate, b: Coordinate) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const beside = (type: TerrainType): Clue => ({
  text: `A sector sharing an edge with the site is charted as ${type}.`,
  matches: ({ coordinate }) =>
    sectors.some((nearby) => nearby.terrain === type && distance(coordinate, nearby.coordinate) === 1),
});
const west = region('The site is in columns A through D.', ({ x }) => x <= 3);
const east = region('The site is in columns D through G.', ({ x }) => x >= 3);
const middle = region('The site is in columns C through E.', ({ x }) => x >= 2 && x <= 4);
const north = region('The site is in rows 1 through 4.', ({ y }) => y <= 3);
const south = region('The site is in rows 4 through 7.', ({ y }) => y >= 3);
const interior = region('The site is in rows 2 through 6.', ({ y }) => y >= 1 && y <= 5);
const shore = terrain('The chart shows a beach or coastal cliff.', 'beach', 'cliffs');
const shelf = terrain('The chart shows shallow shoals or open ocean.', 'shoals', 'ocean');
const ridge = terrain('The site stands in mountain or highland terrain.', 'mountain', 'highlands');
const woodland = terrain('The sector is marked as forest.', 'forest');
const drainage = terrain('The sector is charted as river or wetland.', 'river', 'wetlands');

type Dossier = { answer: IslandSector; shared: Site['shared']; private: Site['private'] };
function dossier(code: string, shared: Site['shared'], privateClues: Site['private']): Dossier {
  const answer = sectors.find((sector) => sector.code === code);
  if (!answer) throw new Error('Unknown sector in expedition content');
  return { answer, shared, private: privateClues };
}

// Each survey pack is authored against the same public chart. The calendar
// pairs them with distinct installations and never recycles an active date.
const northernSummit = dossier('D2', [ridge, north], [east, elevation(200, 390), beside('cliffs')]);
const twinRidge = dossier('D3', [ridge, north], [middle, elevation(235, 390), beside('river')]);
const easternSpur = dossier('E2', [ridge, north], [east, elevation(200, 340), beside('cliffs')]);
const saddle = dossier('D4', [ridge, north], [west, elevation(200, 340), beside('forest')]);
const fernGrove = dossier('C3', [woodland, north], [west, elevation(74, 115), beside('mountain')]);
const cairnWood = dossier('C4', [woodland, west], [middle, south, elevation(80, 115)]);
const pineBank = dossier('C5', [woodland, south], [west, elevation(54, 95), beside('river')]);
const westWood = dossier('B4', [woodland, west], [south, elevation(70, 115), beside('shoals')]);
const eastWood = dossier('F3', [woodland, east], [north, elevation(74, 95), beside('cliffs')]);
const cedarBank = dossier('F4', [woodland, east], [south, elevation(54, 88), beside('river')]);
const reedWood = dossier('E5', [woodland, south], [east, elevation(54, 82), beside('wetlands')]);
const gorge = dossier('E3', [drainage, interior], [east, north, elevation(28, 120)]);
const riverbend = dossier('E4', [drainage, interior], [east, south, elevation(28, 120)]);
const ford = dossier('D5', [drainage, south], [middle, elevation(10, 62), beside('forest')]);
const estuary = dossier('D6', [drainage, south], [middle, elevation(4, 28), beside('shoals')]);
const reedMarsh = dossier('C6', [drainage, south], [west, elevation(4, 10), beside('shoals')]);
const saltMarsh = dossier('E6', [drainage, south], [east, elevation(4, 10), beside('shoals')]);
const basaltPoint = dossier('G3', [shore, east], [north, elevation(48, 72), beside('forest')]);
const northCliff = dossier('D1', [shore, north], [west, elevation(48, 65), beside('mountain')]);
const eastCliff = dossier('E1', [shore, north], [east, elevation(48, 65), beside('highlands')]);
const westCliff = dossier('C2', [shore, west], [north, elevation(48, 65), beside('mountain')]);
const easternWall = dossier('F2', [shore, east], [north, elevation(56, 72), beside('highlands')]);
const westCove = dossier('B3', [shore, west], [north, elevation(0, 9), beside('forest')]);
const shingle = dossier('B5', [shore, west], [south, elevation(0, 9), beside('forest')]);
const eastCove = dossier('G4', [shore, east], [south, elevation(0, 9), beside('forest')]);
const southBeach = dossier('F5', [shore, east], [south, elevation(0, 9), beside('forest')]);
const outerReef = dossier('G2', [shelf, beside('cliffs')], [east, north, elevation(2, 4)]);
const shelfMooring = dossier('F1', [shelf, beside('cliffs')], [east, north, elevation(2, 4)]);
const ebbMarker = dossier('D7', [shelf, south], [middle, beside('river'), elevation(1, 1)]);
const marshBuoy = dossier('C7', [shelf, beside('wetlands')], [west, south, elevation(1, 2)]);
const tidalPost = dossier('F6', [shelf, beside('wetlands')], [east, south, elevation(1, 2)]);
const westSound = dossier('A3', [shelf, beside('beach')], [west, north, elevation(2, 4)]);
const ironMooring = dossier('G5', [shelf, beside('beach')], [east, south, elevation(2, 4)]);

const expedition = (
  date: string,
  title: string,
  observatory: readonly [string, Dossier],
  archive: readonly [string, Dossier],
  beacon: readonly [string, Dossier],
): Challenge => ({
  date,
  title,
  sites: [
    { id: 'observatory', name: observatory[0], ...observatory[1] },
    { id: 'archive', name: archive[0], ...archive[1] },
    { id: 'beacon', name: beacon[0], ...beacon[1] },
  ],
});

export const CHALLENGES: readonly Challenge[] = [
  expedition('2026-11-28', 'First Landfall', ['Brass Observatory', northernSummit], ['Cairn Archive', cairnWood], ['Basalt Beacon', basaltPoint]),
  expedition('2026-11-29', 'The Tidal Ledger', ['Twin Ridge Station', twinRidge], ['Estuary Ledger', estuary], ['North Shelf Light', shelfMooring]),
  expedition('2026-11-30', 'Break in the Cloud', ['Spur Weather Station', easternSpur], ['Fern Grove Cache', fernGrove], ['West Cove Signal', westCove]),
  expedition('2026-12-01', 'Soundings at Dawn', ['Saddle Survey Station', saddle], ['Ford Register', ford], ['Iron Mooring Light', ironMooring]),
  expedition('2026-12-02', 'The Shingle Route', ['Clifftop Rain Gauge', westCliff], ['Reed Wood Depository', reedWood], ['Shingle Signal', shingle]),
  expedition('2026-12-03', 'Under the Eastern Wall', ['Eastern Wall Station', easternWall], ['Cedar Bank Archive', cedarBank], ['East Cove Lantern', eastCove]),
  expedition('2026-12-04', 'The Freshwater Line', ['Gorge Gauge', gorge], ['Pine Bank Register', pineBank], ['Ebb Marker Light', ebbMarker]),
  expedition('2026-12-05', 'A Low-Water Passage', ['Bend Gauge', riverbend], ['Salt Marsh Cache', saltMarsh], ['Outer Reef Lantern', outerReef]),
  expedition('2026-12-06', 'Across the West Sound', ['North Cliff Station', northCliff], ['West Wood Archive', westWood], ['West Sound Light', westSound]),
  expedition('2026-12-07', 'The Reed Channel', ['East Cliff Station', eastCliff], ['Reed Marsh Register', reedMarsh], ['Marsh Buoy Light', marshBuoy]),
  expedition('2026-12-08', 'Last Light on the Shelf', ['Timberline Station', eastWood], ['Tidal Post Ledger', tidalPost], ['South Beach Light', southBeach]),
  expedition('2026-12-09', 'The Freshwater Survey', ['Ford Gauge', ford], ['North Wall Register', northCliff], ['Tidal Flats Light', tidalPost]),
  expedition('2026-12-10', 'From Basin to Sound', ['Estuary Tide Gauge', estuary], ['Eastern Spur Register', easternSpur], ['Reedwood Signal', reedWood]),
  expedition('2026-12-11', 'The Drowned Trail', ['Reed Marsh Gauging Post', reedMarsh], ['West Cove Store', westCove], ['Saddle Signal', saddle]),
  expedition('2026-12-12', 'Light Across the Ferns', ['Fern Grove Weather Mast', fernGrove], ['Abyssal Soundings Ledger', westSound], ['Headland Range Light', eastCliff]),
  expedition('2026-12-13', 'The Lay of the Ridge', ['Cedar Bank Station', cedarBank], ['Twin Ridge Register', twinRidge], ['West Wall Lookout', westCliff]),
  expedition('2026-12-14', 'Receding Tide', ['Salt Marsh Gauge', saltMarsh], ['Shingle Depot', shingle], ['Gorge Signal', gorge]),
  expedition('2026-12-15', 'The High Traverse', ['Pine Bank Water Station', pineBank], ['Basalt Headland Store', basaltPoint], ['Brass Ridge Signal', northernSummit]),
];

export const utcDate = (date: Date): string => date.toISOString().slice(0, 10);
export const nextMidnight = (now: Date): string => {
  const close = new Date(now);
  close.setUTCHours(24, 0, 0, 0);
  return close.toISOString();
};

export const getChallenge = (date: string): Challenge | undefined =>
  CHALLENGES.find((challenge) => challenge.date === date);

export function proximityBand(origin: Coordinate, target: Coordinate): Band {
  const steps = distance(origin, target);
  return steps <= 1 ? 'Near' : steps <= 3 ? 'Medium' : 'Far';
}

export const compassMatches = (survey: Extract<Survey, { kind: 'compass' }>, target: Coordinate): boolean =>
  survey.index === (survey.axis === 'row' ? target.y : target.x);

export function validateChallenges() {
  const dates = new Set<string>();
  const publishedLocations = new Set<string>();
  let dossiers = 0;
  let directDeductions = 0;
  let upperCandidates = 0;
  const probes: Coordinate[] = sectors.map((sector) => sector.coordinate);
  const sweeps = Array.from({ length: 7 }, (_, index): Extract<Survey, { kind: 'compass' }>[] => [
    { kind: 'compass', axis: 'row', index },
    { kind: 'compass', axis: 'col', index },
  ]).flat();
  for (const challenge of CHALLENGES) {
    if (dates.has(challenge.date) || !/^\d{4}-\d{2}-\d{2}$/.test(challenge.date) ||
      utcDate(new Date(challenge.date)) !== challenge.date || probes.length !== 49 ||
      new Set(challenge.sites.map((site) => site.answer.code)).size !== 3) {
      throw new Error(`Invalid challenge ${challenge.date}`);
    }
    dates.add(challenge.date);
    for (const site of challenge.sites) {
      const location = `${site.id}:${site.answer.code}`;
      if (publishedLocations.has(location)) {
        throw new Error(`Repeated location for discovery track ${location}`);
      }
      publishedLocations.add(location);
      const shared = sectors.filter((sector) => site.shared.every((clue) => clue.matches(sector)));
      if (shared.length < 2 || new Set(site.private.map((clue) => clue.text)).size !== 3) {
        throw new Error(`Invalid shared clues or duplicate variants for ${site.name}`);
      }
      for (const clue of site.private) {
        const candidates = shared.filter(clue.matches).map((sector) => sector.coordinate);
        dossiers++;
        if (candidates.length === 1) directDeductions++;
        upperCandidates = Math.max(upperCandidates, candidates.length);
        const supports = (group: Coordinate[]) => probes.some((origin) =>
          new Set(group.map((candidate) => proximityBand(origin, candidate))).size === group.length);
        if (!candidates.some((candidate) => sameCoordinate(candidate, site.answer.coordinate)) ||
          !sweeps.some((sweep) => [true, false].every((found) =>
            supports(candidates.filter((candidate) => compassMatches(sweep, candidate) === found))))) {
          throw new Error(`Contradictory or ambiguous dossier for ${site.name}: ${clue.text}`);
        }
      }
    }
  }
  return { days: dates.size, dossiers, directDeductions, upperCandidates };
}
