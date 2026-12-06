
import './index.css';
import { StrictMode, useEffect, useRef, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { Atlas, FieldNotes, RevealPanel } from './components/Atlas';
import { ExpeditionDossier } from './components/ExpeditionDossier';
import { IslandMap } from './components/IslandMap';
import { MissionBrief, MissionControls } from './components/MissionControls';
import { getSectorAt, ISLAND } from '../shared/geography.ts';
import type { Coordinate } from '../shared/island.ts';
import { useCinematicCamera } from './hooks/useCinematicCamera';
import { useExpedition } from './hooks/useExpedition';

const DEFAULT_COORDINATE: Coordinate = { x: 3, y: 3 };

export function App() {
  const game = useExpedition();
  const { state, loading, error, busy, queued, reveal, refresh, send, saveNote, showReveal, closeReveal } = game;
  const { phase, reducedMotion, skipIntro } = useCinematicCamera();
  const [selected, setSelected] = useState<Coordinate>(DEFAULT_COORDINATE);
  const [pastDate, setPastDate] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const archiveOpen = useRef(false);
  const mission = state?.mission;
  const sector = getSectorAt(selected.x, selected.y) ?? ISLAND.sectors[3]![3]!;
  const atlas = reveal?.atlas ?? state?.atlas;
  const currentPastDate = pastDate || state?.history[0]?.date || '';
  const displayedDate = reveal?.atlas.date ?? state?.today;

  useEffect(() => {
    if (reveal || archiveOpen.current) heading.current?.focus();
    archiveOpen.current = Boolean(reveal);
  }, [reveal]);

  function choose(coordinate: Coordinate) {
    setSelected(coordinate);
    skipIntro();
  }

  function openArchive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void showReveal(currentPastDate);
  }

  return (
    <main className="expedition">
      <header className="expedition-mast">
        <div>
          <p className="readout eyebrow">The Common Map</p>
          <h1 ref={heading} tabIndex={-1}>{reveal?.atlas.title ?? state?.title ?? 'Outer Archipelago'}</h1>
        </div>
        {displayedDate && (
          <span className="readout dispatch-date"><time dateTime={displayedDate}>{displayedDate}</time> UTC</span>
        )}
      </header>
      {(error || (queued && !busy && !reveal)) && (
        <div className="connection-feedback" role="alert">
          <p>{error || 'An expedition action is awaiting confirmation.'}</p>
          {queued
            ? <button type="button" disabled={busy} onClick={() => void send(queued.action)}>Retry action</button>
            : <button type="button" disabled={loading || busy} onClick={() => void refresh()}>Reload expedition</button>}
        </div>
      )}
      {loading && !state && <p className="connection-feedback" role="status">Opening expedition…</p>}
      {busy && <p className="sr-only" role="status">Updating expedition…</p>}
      {state && !mission && !reveal && (
        <p className="connection-feedback">
          {state.date ? 'Sign in to Reddit to receive a dossier and investigate a landmark.' :
            'There is no live expedition scheduled today. Past expeditions remain available in the atlas.'}
        </p>
      )}

      <div className="expedition-layout">
        {mission && !reveal && <MissionBrief mission={mission} />}
        <section className="map-column" aria-label="Survey chart">
          <IslandMap selected={selected} phase={phase} reducedMotion={reducedMotion}
            onSelect={choose} onSkip={skipIntro} solutions={reveal?.solutions ?? []}
            {...(!reveal && mission ? { mission } : {})} />
          <ExpeditionDossier sector={sector} />
        </section>
        <div className="operation-column">
          {reveal ? <RevealPanel reveal={reveal} /> : mission && (
            <MissionControls key={state?.date} mission={mission} selected={selected}
              send={send} blocked={busy || loading || queued !== null} />
          )}
        </div>
      </div>

      <footer className="expedition-footer">
        {atlas && <Atlas atlas={atlas} />}
        {state && state.history.length > 0 && (
          <form className="archive-controls" onSubmit={openArchive}>
            <label htmlFor="archive-date" className="readout eyebrow">Past expeditions</label>
            <div>
              <select id="archive-date" value={currentPastDate} onChange={(event) => setPastDate(event.target.value)}>
                {state.history.map(({ date, title }) => <option value={date} key={date}>{date} · {title}</option>)}
              </select>
              <button type="submit" disabled={busy}>View reveal</button>
              {reveal && <button type="button" disabled={busy} onClick={closeReveal}>Back to today</button>}
            </div>
          </form>
        )}
        {state?.date && mission && !reveal && (
          <FieldNotes key={state.date} date={state.date} note={state.fieldNote} onSave={saveNote} />
        )}
      </footer>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
