export type ColumnLabel = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
export type RowLabel = '1' | '2' | '3' | '4' | '5' | '6' | '7';

export type Coordinate = {
  x: number; // 0..6 (A..G)
  y: number; // 0..6 (1..7)
};

export type TerrainType =
  | 'ocean'
  | 'shoals'
  | 'beach'
  | 'cliffs'
  | 'wetlands'
  | 'forest'
  | 'highlands'
  | 'mountain'
  | 'river';

export type ElevationClass =
  | 'Sea Level'
  | 'Lowland'
  | 'Upland'
  | 'Highland'
  | 'Alpine Ridge';

export type VegetationDensity =
  | 'None'
  | 'Sparse'
  | 'Moderate'
  | 'Dense'
  | 'Marsh Reed';

export type WaterProximity =
  | 'Open Sea'
  | 'Coastal'
  | 'Riverbank'
  | 'Inland';

export type IslandSector = {
  coordinate: Coordinate;
  code: string; // e.g. "D4"
  terrain: TerrainType;
  terrainLabel: string;
  elevation: ElevationClass;
  elevationMeters: number;
  vegetation: VegetationDensity;
  waterProximity: WaterProximity;
  summary: string;
};

export type IslandMapData = {
  title: string;
  subtitle: string;
  sectors: IslandSector[][]; // [y][x], 7x7
};

export type CameraPhase = 'aerial' | 'reveal' | 'grid' | 'settled';
