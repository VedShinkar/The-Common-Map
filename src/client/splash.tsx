import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { context, requestExpandedMode } from '@devvit/web/client';

const IslandCompassMark = () => (
  <svg
    viewBox="0 0 96 96"
    className="w-16 h-16 shrink-0"
    fill="none"
    aria-hidden="true"
  >
    <circle cx="48" cy="48" r="42" stroke="#D39A55" strokeWidth="1.2" strokeOpacity="0.55" />
    <circle
      cx="48"
      cy="48"
      r="33"
      stroke="#B8C8C1"
      strokeWidth="0.9"
      strokeDasharray="3 4"
      strokeOpacity="0.45"
    />
    {/* Minimal island contour inside compass */}
    <path
      d="M 35,44 C 41,34 56,33 63,43 C 68,50 64,61 54,63 C 45,65 34,58 35,44 Z"
      fill="#244B3C"
      stroke="#E9DDC5"
      strokeWidth="1"
      strokeOpacity="0.7"
    />
    {/* North & cardinal compass needles */}
    <polygon points="48,10 52,32 48,36 44,32" fill="#D39A55" />
    <polygon points="48,86 52,64 48,60 44,64" fill="#B8C8C1" fillOpacity="0.4" />
    <polygon points="10,48 32,44 36,48 32,52" fill="#B8C8C1" fillOpacity="0.4" />
    <polygon points="86,48 64,44 60,48 64,52" fill="#B8C8C1" fillOpacity="0.4" />
  </svg>
);

export const Splash = () => {
  return (
    <main className="post-splash">
      <header className="post-splash-heading">
        <IslandCompassMark />
        <div><p className="readout eyebrow">Daily island expedition</p>
          <h1 className="font-display">The Common Map</h1></div>
      </header>
      <p className="post-splash-brief">Read your clues, survey the island, and locate a hidden landmark in two guesses.</p>
      <div className="post-splash-actions">
        <button type="button" onClick={(event) => requestExpandedMode(event.nativeEvent, 'game')}>
          Open the expedition
        </button>
        {context?.username && <p className="readout">u/{context.username}</p>}
      </div>
    </main>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
