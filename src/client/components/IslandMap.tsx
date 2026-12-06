
import { useRef, type KeyboardEvent } from 'react';
import { COLUMNS, ISLAND, ROWS } from '../../shared/geography.ts';
import { sameCoordinate, type Mission, type Reveal } from '../../shared/game.ts';
import type { CameraPhase, Coordinate } from '../../shared/island.ts';
import { IslandArtwork } from './IslandArtwork';

type IslandMapProps = {
  selected: Coordinate;
  phase: CameraPhase;
  reducedMotion: boolean;
  onSelect: (coordinate: Coordinate) => void;
  onSkip: () => void;
  solutions: Reveal['solutions'];
  mission?: Pick<Mission, 'compass' | 'proximity' | 'guesses'>;
};

export function IslandMap({ selected, phase, reducedMotion, onSelect, onSkip, solutions, mission }: IslandMapProps) {
  const buttons = useRef(new Map<string, HTMLButtonElement>());

  function onArrow(event: KeyboardEvent<HTMLButtonElement>, coordinate: Coordinate) {
    const { x, y } = coordinate;
    let next: Coordinate;
    switch (event.key) {
      case 'ArrowLeft': next = { x: Math.max(0, x - 1), y }; break;
      case 'ArrowRight': next = { x: Math.min(6, x + 1), y }; break;
      case 'ArrowUp': next = { x, y: Math.max(0, y - 1) }; break;
      case 'ArrowDown': next = { x, y: Math.min(6, y + 1) }; break;
      case 'Home': next = { x: 0, y: event.ctrlKey ? 0 : y }; break;
      case 'End': next = { x: 6, y: event.ctrlKey ? 6 : y }; break;
      default: return;
    }
    event.preventDefault();
    onSelect(next);
    buttons.current.get(`${next.x},${next.y}`)?.focus();
  }

  return (
    <div className="chart">
      <span className="chart-north" aria-hidden="true">N</span>
      <div className="chart-columns" aria-hidden="true">
        {COLUMNS.map((column, x) => <span key={column} className={x === selected.x ? 'axis-current' : ''}>{column}</span>)}
      </div>
      <div className="chart-rows" aria-hidden="true">
        {ROWS.map((row, y) => <span key={row} className={y === selected.y ? 'axis-current' : ''}>{row}</span>)}
      </div>
      <div className={`chart-frame ${reducedMotion ? '' : `chart-${phase}`}`}>
        <IslandArtwork />
        <div className="chart-grid" role="grid" aria-label="Island chart, seven columns and rows, north up">
          {ISLAND.sectors.map((row, y) => (
            <div className="chart-row" role="row" key={y}>
              {row.map((sector) => {
                const { coordinate, code, terrainLabel } = sector;
                const current = sameCoordinate(selected, coordinate);
                const site = solutions.find((item) => sameCoordinate(item.coordinate, coordinate));
                const guess = mission?.guesses.find((item) => sameCoordinate(item.coordinate, coordinate));
                const ping = mission?.proximity;
                const pingBand = ping && sameCoordinate(ping.coordinate, coordinate) ? ping.band : '';
                const sweep = mission?.compass;
                const sweepResult = sweep && (sweep.axis === 'row' ? coordinate.y : coordinate.x) === sweep.index
                  ? sweep.found ? 'signal detected' : 'no signal'
                  : '';
                const searchResult = guess ? guess.correct ? 'landmark located' : 'ruled out' : '';
                const label = [code, terrainLabel, site?.name, searchResult,
                  pingBand && `ping ${pingBand.toLowerCase()}`, sweepResult && `sweep ${sweepResult}`]
                  .filter(Boolean).join(', ');
                const key = `${coordinate.x},${coordinate.y}`;
                return (
                  <div role="gridcell" aria-selected={current} className="chart-cell" key={code}
                    data-sweep={sweepResult || undefined}>
                    <button
                      ref={(node) => {
                        if (node) buttons.current.set(key, node);
                        else buttons.current.delete(key);
                      }}
                      type="button"
                      aria-label={label}
                      tabIndex={current ? 0 : -1}
                      onClick={() => onSelect(coordinate)}
                      onKeyDown={(event) => onArrow(event, coordinate)}
                    >
                      {(site || guess?.correct) && <span className="chart-site" aria-hidden="true">◆</span>}
                      {guess && !guess.correct && <span className="chart-miss" aria-hidden="true">×</span>}
                      {pingBand && <span className="chart-ping" aria-hidden="true">{pingBand}</span>}
                      <span className="cell-code" aria-hidden="true">{code}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        {phase !== 'settled' && <button className="skip-chart" type="button" onClick={onSkip}>Skip intro</button>}
      </div>
    </div>
  );
}
