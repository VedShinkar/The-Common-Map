import type {
  ColumnLabel,
  ElevationClass,
  IslandMapData,
  IslandSector,
  RowLabel,
  TerrainType,
  VegetationDensity,
  WaterProximity,
} from './island.ts';

export const COLUMNS: readonly ColumnLabel[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
export const ROWS: readonly RowLabel[] = ['1', '2', '3', '4', '5', '6', '7'];

export const formatCoordinateCode = (x: number, y: number): string =>
  `${COLUMNS[x] ?? '?'}${ROWS[y] ?? '?'}`;

const TERRAIN_META: Record<
  TerrainType,
  {
    label: string;
    elevation: ElevationClass;
    vegetation: VegetationDensity;
    waterProximity: WaterProximity;
  }
> = {
  ocean: {
    label: 'Midnight Ocean',
    elevation: 'Sea Level',
    vegetation: 'None',
    waterProximity: 'Open Sea',
  },
  shoals: {
    label: 'Coastal Shoals',
    elevation: 'Sea Level',
    vegetation: 'None',
    waterProximity: 'Coastal',
  },
  beach: {
    label: 'Sheltered Beach',
    elevation: 'Lowland',
    vegetation: 'Sparse',
    waterProximity: 'Coastal',
  },
  cliffs: {
    label: 'Basalt Cliffs',
    elevation: 'Upland',
    vegetation: 'Sparse',
    waterProximity: 'Coastal',
  },
  wetlands: {
    label: 'Tidal Wetlands',
    elevation: 'Lowland',
    vegetation: 'Marsh Reed',
    waterProximity: 'Coastal',
  },
  forest: {
    label: 'Deep Forest',
    elevation: 'Upland',
    vegetation: 'Dense',
    waterProximity: 'Inland',
  },
  highlands: {
    label: 'Central Highlands',
    elevation: 'Highland',
    vegetation: 'Moderate',
    waterProximity: 'Inland',
  },
  mountain: {
    label: 'Mountain Ridge',
    elevation: 'Alpine Ridge',
    vegetation: 'Sparse',
    waterProximity: 'Inland',
  },
  river: {
    label: 'Highland River',
    elevation: 'Lowland',
    vegetation: 'Moderate',
    waterProximity: 'Riverbank',
  },
};

/**
 * Geographically coherent 7x7 terrain layout for THE LAST UNKNOWN.
 * Row 0 = 1 (north), Row 6 = 7 (south). Col 0 = A (west), Col 6 = G (east).
 */
const TERRAIN_GRID: TerrainType[][] = [
  // A          B           C            D            E           F          G
  ['ocean',    'ocean',    'shoals',    'cliffs',    'cliffs',   'shoals',  'ocean'],    // 1
  ['ocean',    'shoals',   'cliffs',    'mountain',  'highlands','cliffs',  'shoals'],   // 2
  ['shoals',   'beach',    'forest',    'mountain',  'river',    'forest',  'cliffs'],   // 3
  ['shoals',   'forest',   'forest',    'highlands', 'river',    'forest',  'beach'],    // 4
  ['ocean',    'beach',    'forest',    'river',     'forest',   'beach',   'shoals'],   // 5
  ['ocean',    'shoals',   'wetlands',  'river',     'wetlands', 'shoals',  'ocean'],    // 6
  ['ocean',    'ocean',    'shoals',    'shoals',    'ocean',    'ocean',   'ocean'],    // 7
];

const ELEVATION_METERS: number[][] = [
  [0, 0, 2, 48, 56, 3, 0],
  [0, 3, 64, 340, 210, 72, 2],
  [2, 8, 95, 390, 120, 88, 65],
  [4, 78, 115, 235, 62, 74, 9],
  [0, 6, 82, 28, 54, 7, 2],
  [0, 2, 4, 10, 5, 2, 0],
  [0, 0, 1, 1, 0, 0, 0],
];

const SECTOR_SUMMARIES: Record<string, string> = {
  D2: 'Wind-scoured granite crest overlooking the northern sea mist and western cliffs.',
  D3: 'Twin-peaked central ridge where cold mountain springs feed the eastern valley.',
  D4: 'Wind-swept highland saddle bridging the alpine ridge and lower river gorge.',
  E3: 'Fast-flowing river gorge cutting south from the highland watershed.',
  E4: 'Mossy riverbank winding through ancient canopy below the eastern ridge.',
  D5: 'Broadening river bend flanked by fern banks and submerged stepping stones.',
  D6: 'Brackish estuary where the highland river meets tidal reeds and shallow shoals.',
  C3: 'Old-growth conifer canopy with dappled amber light and mossy stone outcrops.',
  C4: 'Dense woodland interior sheltering quiet clearings and weathered survey cairns.',
  F3: 'Eastern timberline rising toward the sea-facing basalt promontory.',
  G3: 'Sheer basalt headland catching first golden light above the eastern swell.',
  C6: 'Mist-hung reed marshland laced with shallow tidal channels.',
  E6: 'Low-lying salt marsh bordering the sheltered southern cove.',
};

const defaultSummaryFor = (terrain: TerrainType): string => {
  switch (terrain) {
    case 'ocean':
      return 'Deep midnight waters beyond the outer shelf, marked by steady pelagic swell.';
    case 'shoals':
      return 'Translucent coastal shallows over pale sandbars and submerged reef shelves.';
    case 'beach':
      return 'Crescent shingle and warm sand where gentle surf meets coastal scrub.';
    case 'cliffs':
      return 'Steep fractured basalt walls dropping abruptly into breaking sea spray.';
    case 'wetlands':
      return 'Waterlogged tidal flats threaded with tall reeds and brackish pools.';
    case 'forest':
      return 'Thick canopy of coastal pines and moss-draped understory.';
    case 'highlands':
      return 'Elevated heather and stone plateau with unobstructed sightlines across the isle.';
    case 'mountain':
      return 'Jagged alpine spine catching golden-hour light above the mist line.';
    case 'river':
      return 'Clear freshwater channel carving down from the central highlands toward the bay.';
  }
};

export const ISLAND: IslandMapData = {
  title: 'THE LAST UNKNOWN',
  subtitle: 'Survey Sector 01 — Outer Archipelago',
  sectors: TERRAIN_GRID.map((row, y) =>
    row.map((terrain, x): IslandSector => {
      const code = formatCoordinateCode(x, y);
      const meta = TERRAIN_META[terrain];
      const waterProximity: WaterProximity =
        terrain === 'forest' && (code === 'C4' || code === 'E5')
          ? 'Riverbank'
          : meta.waterProximity;

      return {
        coordinate: { x, y },
        code,
        terrain,
        terrainLabel: meta.label,
        elevation: meta.elevation,
        elevationMeters: ELEVATION_METERS[y]?.[x] ?? 0,
        vegetation: meta.vegetation,
        waterProximity,
        summary: SECTOR_SUMMARIES[code] ?? defaultSummaryFor(terrain),
      };
    })
  ),
};

export const getSectorAt = (x: number, y: number): IslandSector | null =>
  ISLAND.sectors[y]?.[x] ?? null;
