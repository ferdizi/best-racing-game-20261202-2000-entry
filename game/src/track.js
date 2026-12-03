// Track geometry: a closed Catmull-Rom loop through control points, sampled
// into an arc-length table so any distance s maps to a point, a tangent and
// a curvature. s = 0 is the finish line (the first control point).

import { TRACK_HALF } from './config.js';

const SAMPLES = 900;

// One Catmull-Rom segment between p1 and p2, guided by p0 and p3.
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack(points) {
  const n = points.length;
  const raw = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    const steps = Math.ceil(SAMPLES / n);
    for (let k = 0; k < steps; k += 1) raw.push(catmull(p0, p1, p2, p3, k / steps));
  }
  // Arc-length table over the resampled polyline.
  const cum = [0];
  for (let i = 1; i <= raw.length; i += 1) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cum[raw.length];
  const track = { points: raw, cum, length, half: TRACK_HALF };
  // Tangent angles, smoothed over a few samples so curvature is stable.
  track.angles = raw.map((_, i) => {
    const a = raw[(i - 3 + raw.length) % raw.length];
    const b = raw[(i + 3) % raw.length];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  });
  return track;
}

// Wrap a distance into [0, length).
export function wrapS(track, s) {
  let v = s % track.length;
  if (v < 0) v += track.length;
  return v;
}

// Point on the centreline at distance s, with its tangent angle.
export function pointAt(track, s) {
  const w = wrapS(track, s);
  const { points, cum } = track;
  let lo = 0;
  let hi = cum.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= w) lo = mid; else hi = mid;
  }
  const segLen = cum[lo + 1] - cum[lo] || 1;
  const t = (w - cum[lo]) / segLen;
  const a = points[lo % points.length];
  const b = points[(lo + 1) % points.length];
  const x = a[0] + (b[0] - a[0]) * t;
  const y = a[1] + (b[1] - a[1]) * t;
  const ai = lo % points.length;
  const bi = (lo + 1) % points.length;
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  return { x, y, angle, ai, bi };
}

// Point at distance s and lateral offset lat (positive = left of travel).
export function pointAtLat(track, s, lat) {
  const p = pointAt(track, s);
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  return { x: p.x + nx * lat, y: p.y + ny * lat, angle: p.angle };
}

// Curvature (1 / radius) at distance s, from the smoothed tangent angles.
export function curvatureAt(track, s) {
  const span = 26;
  const a1 = track.angles[Math.floor(wrapS(track, s - span) / track.length * track.points.length) % track.points.length];
  const a2 = track.angles[Math.floor(wrapS(track, s + span) / track.length * track.points.length) % track.points.length];
  let d = a2 - a1;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d / (2 * span);
}

// Nearest centreline distance for a world point. Searches a window around a
// hint index first (cars move a little per frame), falls back to a full scan.
export function nearestS(track, x, y, hint = 0) {
  const { points } = track;
  const n = points.length;
  let best = hint % n;
  let bestD = Infinity;
  const scan = (from, to) => {
    for (let i = from; i < to; i += 1) {
      const p = points[((i % n) + n) % n];
      const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
      if (d < bestD) { bestD = d; best = ((i % n) + n) % n; }
    }
  };
  scan(hint - 60, hint + 60);
  if (bestD > 90 * 90) scan(0, n); // jumped too far: rescan everything
  const s = track.cum[best];
  const p = points[best];
  const off = (x - p[0]) * -Math.sin(track.angles[best]) + (y - p[1]) * Math.cos(track.angles[best]);
  return { s, lat: off, dist: Math.sqrt(bestD), index: best };
}

// Finish-line pose at s = 0: centre point and the line's angle across the road.
export function finishPose(track) {
  const p = pointAt(track, 0);
  return { x: p.x, y: p.y, angle: p.angle };
}
