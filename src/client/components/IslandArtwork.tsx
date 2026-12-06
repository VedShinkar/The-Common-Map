
import { useState } from 'react';

export function IslandArtwork() {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <p className="map-unavailable" role="status">Relief image unavailable. Sector readings are still available.</p>
  ) : (
    <img
      src="./charted-island.png"
      srcSet="./charted-island-small.png 560w, ./charted-island.png 1120w"
      sizes="(max-width: 760px) calc(100vw - 50px), (max-width: 1230px) 52vw, 650px"
      width="1120"
      height="1120"
      decoding="async"
      fetchPriority="high"
      draggable={false}
      onError={() => setFailed(true)}
      className="terrain-image"
      alt=""
    />
  );
}
