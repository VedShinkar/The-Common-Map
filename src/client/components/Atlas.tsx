
import { useState } from 'react';
import { formatCoordinateCode } from '../../shared/geography.ts';
import type { Atlas as AtlasData, Reveal } from '../../shared/game.ts';
import { requestGame } from '../hooks/useExpedition';

export function Atlas({ atlas, heading = 'Community atlas' }: { atlas: AtlasData; heading?: string }) {
  return (
    <section className="atlas">
      <h2>{heading}</h2>
      <table>
        <thead><tr><th scope="col">Landmark</th><th scope="col">Explorers</th><th scope="col">Discoveries</th></tr></thead>
        <tbody>{atlas.tracks.map((track) => (
          <tr key={track.id}>
            <th scope="row">{track.name}</th><td>{track.participants}</td><td>{track.discoveries}</td>
          </tr>
        ))}</tbody>
      </table>
    </section>
  );
}

export function RevealPanel({ reveal }: { reveal: Reveal }) {
  return (
    <section className="reveal-panel" aria-label="Daily reveal">
      <p className="readout eyebrow">Daily reveal · {reveal.atlas.date}</p>
      <h2>{reveal.atlas.title}</h2>
      {reveal.mission && (
        <p>Your result: {reveal.mission.status === 'solved' ? `${reveal.mission.score} points` :
          reveal.mission.status === 'active' ? 'Expedition unfinished' : 'Landmark unresolved'}.</p>
      )}
      <ul>
        {reveal.solutions.map(({ id, name, coordinate, explanation }) => (
          <li key={id}>
            <h3><span className="readout">{formatCoordinateCode(coordinate.x, coordinate.y)}</span> {name}</h3>
            <p>{explanation}</p>
          </li>
        ))}
      </ul>
      {reveal.mission && <p className="reveal-clue"><strong>Your private clue</strong> {reveal.mission.privateClue}</p>}
      {reveal.fieldNote && (
        <details className="field-notes">
          <summary>Your saved Field Note</summary>
          <p className="saved-note">{reveal.fieldNote}</p>
        </details>
      )}
    </section>
  );
}

export function FieldNotes({
  date, note, onSave,
}: { date: string; note: string | null; onSave: (date: string, note: string) => void }) {
  const [observation, setObservation] = useState('terrain');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  const prepare = async () => {
    setBusy(true);
    setStatus('');
    try {
      const draft = await requestGame<{ note: string }>('field-notes', { date, strategy: observation });
      onSave(date, draft.note);
      setStatus('Draft saved.');
    } catch (failure) {
      setStatus(failure instanceof Error ? failure.message : 'Could not prepare the note.');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!note) return;
    try {
      await navigator.clipboard.writeText(note);
      setStatus('Copied. Paste it in the Reddit comments.');
    } catch {
      setStatus('Select the draft and copy it into the Reddit comments.');
    }
  };

  return (
    <details className="field-notes">
      <summary>Share Field Notes</summary>
      <p>Choose a spoiler-free observation to share in the Reddit comments.</p>
      <div className="note-controls">
        <label htmlFor="field-observation" className="sr-only">Observation</label>
        <select id="field-observation" value={observation} onChange={(event) => setObservation(event.target.value)}>
          <option value="terrain">Compare terrain and bordering sectors</option>
          <option value="elevation">Compare elevation readings</option>
          <option value="compass">Split candidates with a Compass Sweep</option>
          <option value="distance">Choose an informative ping origin</option>
        </select>
        <button type="button" onClick={() => void prepare()} disabled={busy}>{busy ? 'Preparing…' : 'Prepare note'}</button>
      </div>
      {note && (
        <div className="note-draft">
          <textarea aria-label="Field note draft" readOnly value={note} rows={3} />
          <button type="button" onClick={() => void copy()}>Copy note</button>
        </div>
      )}
      {status && <p role="status">{status}</p>}
    </details>
  );
}
