
import { useState } from 'react';
import { COLUMNS, ROWS, formatCoordinateCode } from '../../shared/geography.ts';
import { sameCoordinate, type Action, type Mission } from '../../shared/game.ts';
import type { Coordinate } from '../../shared/island.ts';

export function MissionBrief({ mission }: { mission: Mission }) {
  return (
    <section className="mission-brief" aria-label="Mission briefing">
      <div className="mission-top">
        <div>
          <p className="readout eyebrow">Find the hidden landmark</p>
          <h2>{mission.landmark.name}</h2>
        </div>
        <p className="mission-score readout">
          {mission.status === 'active' ? `${mission.remaining} ${mission.remaining === 1 ? 'guess' : 'guesses'} left` :
            <><strong>{mission.score}</strong> pts</>}
        </p>
      </div>
      <div className="brief-clues">
        <div>
          <h3 className="readout eyebrow">Shared clues</h3>
          <ol>
            {mission.sharedClues.map((clue) => <li key={clue}>{clue}</li>)}
          </ol>
        </div>
        <div>
          <h3 className="readout eyebrow">Private clue</h3>
          <p>{mission.privateClue}</p>
        </div>
      </div>
    </section>
  );
}

export function MissionControls({
  mission, selected, blocked, send,
}: {
  mission: Mission;
  selected: Coordinate;
  blocked: boolean;
  send: (action: Action) => Promise<void>;
}) {
  const [axis, setAxis] = useState<'row' | 'col'>('row');
  const [confirm, setConfirm] = useState<Coordinate | null>(null);
  const code = formatCoordinateCode(selected.x, selected.y);
  const previouslyGuessed = mission.guesses.some(({ coordinate }) => sameCoordinate(coordinate, selected));
  const active = mission.status === 'active';
  const resultText = mission.status === 'solved' ? 'Landmark located. Your discovery is recorded in the atlas.' :
    mission.status === 'unresolved' ? 'Both searches are complete. The solution unlocks at 00:00 UTC.' :
      mission.guesses.length ? 'That sector was ruled out. Check your clues before the next search.' : '';

  return (
    <div className="mission-controls">
      <section aria-label="Survey instruments">
        <h2 className="readout eyebrow">Survey instruments</h2>
        <div className="instrument">
          <div>
            <h3>Compass Sweep</h3>
            <p role="status">{mission.compass ?
              `${mission.compass.axis === 'row' ? `Row ${ROWS[mission.compass.index]}` :
                `Column ${COLUMNS[mission.compass.index]}`} · ${mission.compass.found ? 'Signal detected' : 'No signal'}` :
              'Check the selected row or column. One sweep.'}</p>
          </div>
          {!mission.compass && active && (
            <div className="instrument-actions">
              <label className="sr-only" htmlFor="sweep-axis">Sweep direction</label>
              <select id="sweep-axis" value={axis} disabled={blocked}
                onChange={(event) => setAxis(event.target.value === 'col' ? 'col' : 'row')}>
                <option value="row">Row {ROWS[selected.y]}</option>
                <option value="col">Column {COLUMNS[selected.x]}</option>
              </select>
              <button disabled={blocked} type="button" onClick={() => void send({
                kind: 'survey', survey: { kind: 'compass', axis, index: axis === 'row' ? selected.y : selected.x },
              })}>Sweep</button>
            </div>
          )}
        </div>
        <div className="instrument">
          <div>
            <h3>Proximity Ping</h3>
            <p role="status">{mission.proximity ?
              `${formatCoordinateCode(mission.proximity.coordinate.x, mission.proximity.coordinate.y)} · ${mission.proximity.band}` :
              'Ping once from the selected sector. Near 0–1, Medium 2–3, Far 4+ grid steps.'}</p>
          </div>
          {!mission.proximity && active && <button disabled={blocked} type="button" onClick={() => void send({
            kind: 'survey', survey: { kind: 'proximity', coordinate: selected },
          })}>Ping {code}</button>}
        </div>
      </section>

      <section className="search-controls" aria-label="Landmark search">
        <div className="search-status">
          <h2 className="readout eyebrow">Landmark search</h2>
          <span className="readout">{mission.remaining} {mission.remaining === 1 ? 'guess' : 'guesses'} left</span>
        </div>
        {mission.guesses.length > 0 && (
          <ol className="guess-history">
            {mission.guesses.map(({ coordinate, correct }) => {
              const label = formatCoordinateCode(coordinate.x, coordinate.y);
              return <li key={label}>{label} · {correct ? 'Located' : 'Ruled out'}</li>;
            })}
          </ol>
        )}
        {resultText && <p className="mission-result" role="status">{resultText}</p>}
        {active && (confirm && sameCoordinate(confirm, selected) && !previouslyGuessed ? (
          <div className="confirm-search">
            <p>Search {code} for {mission.landmark.name}?</p>
            <button type="button" onClick={() => setConfirm(null)} disabled={blocked}>Cancel</button>
            <button type="button" className="primary-button" disabled={blocked}
              onClick={() => { setConfirm(null); void send({ kind: 'guess', coordinate: confirm }); }}>
              Confirm {code}
            </button>
          </div>
        ) : (
          <button className="primary-button" type="button" disabled={blocked || previouslyGuessed}
            onClick={() => setConfirm(selected)}>{previouslyGuessed ? `${code} already searched` : `Search sector ${code}`}</button>
        ))}
      </section>
    </div>
  );
}
