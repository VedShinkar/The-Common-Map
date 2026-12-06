import { ISLAND } from '../../shared/geography.ts';
import type { TerrainType } from '../../shared/island.ts';

export type TerrainRenderMetrics = {
  renderTimeMs: number;
  logicalSize: number;
  backingSize: number;
  dpr: number;
  rgbaBytes: number;
};

type Vec2 = readonly [number, number];

const hash2 = (ix: number, iy: number): number => {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

const smoothstep = (t: number): number => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp = (v: number, min: number, max: number): number =>
  v < min ? min : v > max ? max : v;

const valueNoise = (x: number, y: number): number => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);

  const v00 = hash2(ix, iy);
  const v10 = hash2(ix + 1, iy);
  const v01 = hash2(ix, iy + 1);
  const v11 = hash2(ix + 1, iy + 1);

  return lerp(lerp(v00, v10, fx), lerp(v01, v11, fx), fy);
};

const fbm = (x: number, y: number, octaves: number): number => {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, y * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
};

const ridgedNoise = (x: number, y: number, octaves: number): number => {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = valueNoise(x * freq, y * freq) * 2 - 1;
    const r = 1 - Math.abs(n);
    sum += amp * r * r;
    norm += amp;
    amp *= 0.5;
    freq *= 2.1;
  }
  return sum / norm;
};

const BASE_ELEVATION_BY_TERRAIN: Record<TerrainType, number> = {
  ocean: -0.34,
  shoals: -0.075,
  beach: 0.04,
  wetlands: 0.028,
  river: 0.14,
  cliffs: 0.27,
  forest: 0.25,
  highlands: 0.53,
  mountain: 0.85,
};

const sampleSectorBase = (u: number, v: number): number => {
  const gx = u * 7 - 0.5;
  const gy = v * 7 - 0.5;

  const x0 = clamp(Math.floor(gx), 0, 6);
  const y0 = clamp(Math.floor(gy), 0, 6);
  const x1 = clamp(x0 + 1, 0, 6);
  const y1 = clamp(y0 + 1, 0, 6);

  const tx = smoothstep(clamp(gx - x0, 0, 1));
  const ty = smoothstep(clamp(gy - y0, 0, 1));

  const val = (x: number, y: number): number => {
    const s = ISLAND.sectors[y]?.[x];
    if (!s) return -0.35;
    return BASE_ELEVATION_BY_TERRAIN[s.terrain] + (s.elevationMeters / 400) * 0.08;
  };

  return lerp(lerp(val(x0, y0), val(x1, y0), tx), lerp(val(x0, y1), val(x1, y1), tx), ty);
};

const distToSegment = (px: number, py: number, a: Vec2, b: Vec2): number => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - a[0], py - a[1]);
  const t = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
};

// River spline: D3/E2 watershed -> E3 -> E4 -> D5 -> D6 estuary
const RIVER_WAYPOINTS: readonly Vec2[] = [
  [3.92 / 7, 2.08 / 7],
  [4.38 / 7, 2.38 / 7],
  [4.56 / 7, 2.95 / 7],
  [4.48 / 7, 3.55 / 7],
  [4.12 / 7, 4.05 / 7],
  [3.62 / 7, 4.48 / 7],
  [3.48 / 7, 5.08 / 7],
  [3.52 / 7, 5.82 / 7],
  [3.6 / 7, 6.23 / 7],
];

// Keep the river in the surveyed sectors while smoothing the bends between them.
const riverPolyline = RIVER_WAYPOINTS.slice(0, -1).flatMap((point, index) => {
  const previous = RIVER_WAYPOINTS[Math.max(0, index - 1)]!;
  const next = RIVER_WAYPOINTS[index + 1]!;
  const following = RIVER_WAYPOINTS[Math.min(index + 2, RIVER_WAYPOINTS.length - 1)]!;
  return Array.from({ length: 5 }, (_, step): Vec2 => {
    const time = step / 5;
    const axis = (i: 0 | 1) => {
      const a = previous[i], b = point[i], c = next[i], d = following[i];
      return b + 0.5 * time * (c - a + time * (2*a - 5*b + 4*c - d + time * (3*(b-c) + d-a)));
    };
    return [axis(0), axis(1)];
  });
}).concat([RIVER_WAYPOINTS[RIVER_WAYPOINTS.length - 1]!]);

const sampleRiverInfo = (u: number, v: number): { dist: number; progress: number } => {
  let minSquared = 1;
  let bestProgress = 0;
  const segCount = riverPolyline.length - 1;
  for (let i = 0; i < segCount; i++) {
    const a = riverPolyline[i]!;
    const b = riverPolyline[i + 1]!;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = clamp(((u - a[0]) * dx + (v - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
    const x = u - (a[0] + t * dx), y = v - (a[1] + t * dy);
    const distanceSquared = x * x + y * y;
    if (distanceSquared < minSquared) {
      minSquared = distanceSquared;
      bestProgress = (i + t) / segCount;
    }
  }
  return { dist: Math.sqrt(minSquared), progress: bestProgress };
};

// Connected alpine ridge spine: D2 -> D3 with eastern spur into E2 & saddle to D4
const RIDGE_SEGMENTS: readonly [Vec2, Vec2][] = [
  [[3.48 / 7, 1.42 / 7], [3.52 / 7, 2.52 / 7]],
  [[3.52 / 7, 1.88 / 7], [4.45 / 7, 1.58 / 7]],
  [[3.52 / 7, 2.52 / 7], [3.46 / 7, 3.32 / 7]],
];

const sampleRidgeProximity = (u: number, v: number): number => {
  let minD = 1;
  for (const [a, b] of RIDGE_SEGMENTS) {
    const d = distToSegment(u, v, a, b);
    if (d < minD) minD = d;
  }
  return clamp(1 - minD / 0.16, 0, 1);
};

const evaluateElevation = (
  u: number,
  v: number
): { h: number; riverDist: number; riverWidth: number } => {
  const warpX = (fbm(u * 6.5 + 1.7, v * 6.5 + 3.1, 3) - 0.5) * 0.042;
  const warpY = (fbm(u * 6.5 + 9.2, v * 6.5 + 5.4, 3) - 0.5) * 0.042;
  const wu = clamp(u + warpX, 0, 1);
  const wv = clamp(v + warpY, 0, 1);

  let h = sampleSectorBase(wu, wv);

  // Coastal coves & headlands
  if (h > -0.18 && h < 0.28) {
    h += (fbm(u * 16 + 4.2, v * 16 + 2.8, 3) - 0.5) * 0.075;
  }

  // Connected mountain ridge relief
  const ridgeWeight = sampleRidgeProximity(u, v);
  if (ridgeWeight > 0) {
    const ridgeDetail = ridgedNoise(u * 11 + 2.1, v * 11 + 7.3, 4);
    h += ridgeWeight * (0.14 + ridgeDetail * 0.24);
  }

  // Fine terrain undulation
  if (h > 0.02) {
    const micro = (fbm(u * 22 + 8.4, v * 22 + 1.9, 3) - 0.5) * 0.055;
    h += micro * clamp(h * 1.4, 0.2, 1);
  }

  // River valley carving
  const river = sampleRiverInfo(u + warpX * 0.35, v + warpY * 0.35);
  const riverWidth = lerp(0.005, 0.013, river.progress);
  const valleyWidth = 0.055;
  if (river.dist < valleyWidth && h > -0.02) {
    const valleyT = 1 - smoothstep(river.dist / valleyWidth);
    h -= valleyT * 0.13;
  }

  // Smooth ocean framing around all four borders (including northern D1-E1 cliffs)
  const edgeX = Math.min(u, 1 - u);
  const edgeY = Math.min(v, 1 - v);
  const edgeDist = Math.min(edgeX, edgeY);
  const edgeWidth = 0.088 + (valueNoise(u * 12 + 3, v * 12 + 7) - 0.5) * 0.039;
  if (edgeDist < edgeWidth) {
    const edgeT = smoothstep(1 - edgeDist / edgeWidth);
    h = lerp(h, -0.4, edgeT * 0.92);
  }

  return { h, riverDist: river.dist, riverWidth };
};

const mixRgb = (
  c1: readonly [number, number, number],
  c2: readonly [number, number, number],
  t: number
): [number, number, number] => {
  const k = clamp(t, 0, 1);
  return [
    Math.round(lerp(c1[0], c2[0], k)),
    Math.round(lerp(c1[1], c2[1], k)),
    Math.round(lerp(c1[2], c2[2], k)),
  ];
};

/**
 * Renders the deterministic island terrain onto the provided HTML5 Canvas.
 * Evaluates the continuous heightfield on a 350x350 lattice and bilinearly
 * upsamples for pixel-level hillshade and biome shading, keeping main-thread
 * render time bounded by the requested output resolution.
 */
export const renderIslandTerrain = (
  canvas: HTMLCanvasElement,
  logicalSize = 490,
  dpr = Math.min(globalThis.window?.devicePixelRatio || 1, 1.5)
): TerrainRenderMetrics => {
  const t0 = performance.now();

  const backingSize = Math.round(logicalSize * dpr);

  canvas.width = backingSize;
  canvas.height = backingSize;

  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    return {
      renderTimeMs: 0,
      logicalSize,
      backingSize,
      dpr,
      rgbaBytes: backingSize * backingSize * 4,
    };
  }

  // Sample terrain at 50 points per sector before shading the full image.
  const gridN = 350;
  const gridElev = new Float32Array(gridN * gridN);
  const gridRiver = new Float32Array(gridN * gridN);

  for (let gy = 0; gy < gridN; gy++) {
    const v = (gy + 0.5) / gridN;
    for (let gx = 0; gx < gridN; gx++) {
      const u = (gx + 0.5) / gridN;
      const idx = gy * gridN + gx;
      const sample = evaluateElevation(u, v);
      gridElev[idx] = sample.h;
      if (sample.riverDist < sample.riverWidth && sample.h > -0.048) {
        gridRiver[idx] = 1 - smoothstep(sample.riverDist / sample.riverWidth);
      }
    }
  }

  const sampleGrid = (arr: Float32Array, u: number, v: number): number => {
    const fx = clamp(u * gridN - 0.5, 0, gridN - 1.001);
    const fy = clamp(v * gridN - 0.5, 0, gridN - 1.001);
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fx - x0;
    const ty = fy - y0;
    const i00 = y0 * gridN + x0;
    return lerp(
      lerp(arr[i00]!, arr[i00 + 1]!, tx),
      lerp(arr[i00 + gridN]!, arr[i00 + gridN + 1]!, tx),
      ty
    );
  };

  const image = ctx.createImageData(backingSize, backingSize);
  const data = image.data;

  const sunX = 0.62;
  const sunY = -0.52;
  const sunZ = 0.58;
  const du = 1 / gridN;
  const gradScale = 8.5;
  const shadow = new Float32Array(gridN * gridN);
  for (let y = 0; y < gridN; y++) {
    for (let x = 0; x < gridN; x++) {
      const index = y * gridN + x;
      const h = gridElev[index]!;
      if (h <= 0) continue;
      let blocker = 0;
      for (let step = 4; step <= 52; step += 4) {
        const u = (x + 0.5 + step * sunX) / gridN;
        const v = (y + 0.5 + step * sunY) / gridN;
        if (u >= 1 || v <= 0) break;
        blocker = Math.max(blocker, sampleGrid(gridElev, u, v) - h - step * 0.008);
      }
      shadow[index] = clamp(blocker * 2.2, 0, 0.42);
    }
  }

  const cAbyss: [number, number, number] = [6, 20, 30];
  const cDeepSea: [number, number, number] = [10, 34, 49];
  const cShelf: [number, number, number] = [18, 63, 79];
  const cShallows: [number, number, number] = [34, 98, 110];
  const cFoam: [number, number, number] = [184, 200, 193];
  const cSand: [number, number, number] = [206, 188, 154];
  const cWetland: [number, number, number] = [34, 65, 56];
  const cForestDark: [number, number, number] = [22, 52, 41];
  const cForestCanopy: [number, number, number] = [44, 86, 65];
  const cHighland: [number, number, number] = [92, 92, 68];
  const cCliff: [number, number, number] = [64, 71, 76];
  const cRock: [number, number, number] = [132, 118, 98];
  const cPeakSun: [number, number, number] = [201, 162, 112];
  const cRiver: [number, number, number] = [52, 124, 140];

  for (let py = 0; py < backingSize; py++) {
    const v = (py + 0.5) / backingSize;
    for (let px = 0; px < backingSize; px++) {
      const u = (px + 0.5) / backingSize;
      const h = sampleGrid(gridElev, u, v);
      const dhdx = (sampleGrid(gridElev, u + du, v) - sampleGrid(gridElev, u - du, v)) * gradScale;
      const dhdy = (sampleGrid(gridElev, u, v + du) - sampleGrid(gridElev, u, v - du)) * gradScale;
      const slope = Math.hypot(dhdx, dhdy);

      const invLen = 1 / Math.hypot(-dhdx, -dhdy, 1);
      const shade = clamp((-dhdx * sunX - dhdy * sunY + sunZ) * invLen, 0.25, 1.18);

      let rgb: [number, number, number];

      if (h < 0) {
        if (h < -0.24) {
          rgb = mixRgb(cAbyss, cDeepSea, (h + 0.42) / 0.18);
        } else if (h < -0.09) {
          rgb = mixRgb(cDeepSea, cShelf, (h + 0.24) / 0.15);
        } else {
          rgb = mixRgb(cShelf, cShallows, (h + 0.09) / 0.09);
        }

        const bathyStep = Math.abs(((h * 28) % 1 + 1) % 1 - 0.5);
        if (bathyStep < 0.068 && h > -0.3) {
          rgb = mixRgb(rgb, cFoam, (1 - smoothstep(bathyStep / 0.068)) * 0.16);
        }

        if (h > -0.014) {
          const surfStrength = (1 - Math.abs(h) / 0.014) * 0.65;
          rgb = mixRgb(rgb, cFoam, clamp(surfStrength, 0, 0.68));
        }
      } else {
        // Fine deterministic canopy texture (fast single-octave value noise)
        const grove = valueNoise(u * 37 + 2.1, v * 38 + 4.4);
        const canopyTex = grove * 0.45 +
          valueNoise(u * 118 + grove * 2.3, v * 118 + 7.8) * 0.35 +
          valueNoise(u * 238 + 1.1, v * 203 + grove * 3.2) * 0.2;

        const rMask = sampleGrid(gridRiver, u, v);
        // Smooth radial mask for the southern tidal estuary & wetlands (C6-E6)
        const wetDist = Math.hypot((u - 0.5) / 0.24, (v - 0.8) / 0.13);
        const wetWeight = clamp(1 - smoothstep(clamp(wetDist, 0, 1)), 0, 1);

        if (slope > 0.72 && h < 0.48) {
          rgb = mixRgb(cCliff, cRock, clamp((h - 0.1) * 1.5, 0, 0.7));
        } else if (h < 0.046 && slope < 0.42 && wetWeight < 0.35 && rMask < 0.03 &&
          Math.min(sampleGrid(gridElev, u - 0.025, v), sampleGrid(gridElev, u + 0.025, v),
            sampleGrid(gridElev, u, v - 0.025), sampleGrid(gridElev, u, v + 0.025)) < -0.012) {
          rgb = mixRgb(cSand, cForestDark, clamp((h - 0.025) / 0.021, 0, 1) * 0.45);
        } else if (h < 0.42) {
          rgb = mixRgb(cForestDark, cForestCanopy, smoothstep(clamp(canopyTex * 1.2 - 0.1, 0, 1)));
          if (h > 0.28) {
            rgb = mixRgb(rgb, cHighland, (h - 0.28) / 0.14);
          }
        } else if (h < 0.68) {
          rgb = mixRgb(cHighland, cRock, clamp((h - 0.48) / 0.2, 0, 1) * 0.75);
        } else {
          rgb = mixRgb(cRock, cPeakSun, clamp((h - 0.68) / 0.3, 0, 1));
        }

        // Smoothly blend southern tidal wetlands without any rectangular seam
        if (wetWeight > 0.02 && h < 0.16) {
          const marshBlend = wetWeight * clamp(1 - (h - 0.02) / 0.14, 0, 1);
          const marshTone = mixRgb(cWetland, cShelf, canopyTex * 0.32);
          rgb = mixRgb(rgb, marshTone, marshBlend);
        }

        if (rMask > 0.05) {
          rgb = mixRgb(rgb, cRiver, rMask * 0.9);
        }

        const lightFactor = lerp(0.66, 1.24, clamp((shade - 0.25) / 0.78, 0, 1)) *
          (1 - sampleGrid(shadow, u, v));
        rgb = [
          clamp(Math.round(rgb[0] * lightFactor), 0, 255),
          clamp(Math.round(rgb[1] * lightFactor), 0, 255),
          clamp(Math.round(rgb[2] * lightFactor), 0, 255),
        ];

        if (h > 0.14) {
          const contour = Math.abs(((h * 14) % 1 + 1) % 1 - 0.5);
          if (contour < 0.052) {
            rgb = mixRgb(rgb, cAbyss, (1 - smoothstep(contour / 0.052)) * 0.18);
          }
        }
      }
      if (h < 0) {
        const rMask = sampleGrid(gridRiver, u, v);
        const estuary = rMask * clamp(1 + h / 0.036, 0, 1);
        if (estuary > 0) rgb = mixRgb(rgb, cRiver, estuary * 0.62);
      }

      const out = (py * backingSize + px) * 4;
      data[out] = rgb[0];
      data[out + 1] = rgb[1];
      data[out + 2] = rgb[2];
      data[out + 3] = 255;
    }
  }

  ctx.putImageData(image, 0, 0);

  const renderTimeMs = Number((performance.now() - t0).toFixed(2));
  return {
    renderTimeMs,
    logicalSize,
    backingSize,
    dpr,
    rgbaBytes: backingSize * backingSize * 4,
  };
};
