
import type { IslandSector } from '../../shared/island.ts';

export function ExpeditionDossier({ sector }: { sector: IslandSector }) {
  return (
    <section className="sector-record" aria-label="Selected sector">
      <header className="sector-heading">
        <span className="readout coordinate">{sector.code}</span>
        <h2>{sector.terrainLabel}</h2>
      </header>
      <dl className="sector-readings">
        <div><dt>Elevation</dt><dd>{sector.elevationMeters} m</dd></div>
        <div><dt>Vegetation</dt><dd>{sector.vegetation}</dd></div>
        <div><dt>Hydrology</dt><dd>{sector.waterProximity}</dd></div>
      </dl>
      <p>{sector.summary}</p>
    </section>
  );
}
