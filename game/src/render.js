// World rendering: ground, sea and sand, the track with curbs and finish
// line, the grandstand, the layered cliff, the night city with lamps, and
// the cars. Decor is placed once per track with clearance checks: nothing
// sits on the road, on the grandstand or logo, or behind a HUD panel.

import { VIEW_W, VIEW_H, mulberry32 } from './config.js';
import { pointAt, finishPose, nearestS } from './track.js';
import { drawCar } from './cars.js';
import { drawParticles } from './particles.js';

export function makeCamera(cx, cy, zoom) {
  return { cx, cy, zoom };
}

export function worldToScreen(cam, x, y) {
  return [(x - cam.cx) * cam.zoom + VIEW_W / 2, (y - cam.cy) * cam.zoom + VIEW_H / 2];
}

function screenToWorld(cam, sx, sy) {
  return [cam.cx + (sx - VIEW_W / 2) / cam.zoom, cam.cy + (sy - VIEW_H / 2) / cam.zoom];
}

// HUD panel rects translated into world space for a given camera, so decor
// can be kept out from behind them.
export function hudWorldRects(cam, hud) {
  return Object.values(hud).map((r) => {
    const [x1, y1] = screenToWorld(cam, r.x, r.y);
    const [x2, y2] = screenToWorld(cam, r.x + r.w, r.y + r.h);
    return { x1, y1, x2, y2 };
  });
}

function rectHit(rects, x, y, pad) {
  return rects.some((r) => x > r.x1 - pad && x < r.x2 + pad && y > r.y1 - pad && y < r.y2 + pad);
}

function distToTrack(track, x, y) {
  let best = Infinity;
  const pts = track.points;
  for (let i = 0; i < pts.length; i += 6) {
    const dx = pts[i][0] - x;
    const dy = pts[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

// Grandstand + logo footprint (Ember Coast, world space): infield, north
// of the finish straight just past the hairpin exit.
export const GRANDSTAND = { x1: 380, y1: 855, x2: 900, y2: 970 };
export const LOGO_PANEL = { x1: 420, y1: 980, x2: 860, y2: 1030 };

export function buildDecor(def, track, cam, hud) {
  const rng = mulberry32(def.id === 'ember' ? 41 : 97);
  const hudRects = hudWorldRects(cam, hud);
  const extraRects = def.id === 'ember'
    ? [...hudRects, GRANDSTAND, LOGO_PANEL]
    : hudRects;
  const clear = (x, y, trackPad, rectPad = 0) =>
    !(def.sea && y > 1210) && // never in the sea
    distToTrack(track, x, y) > trackPad && !rectHit(extraRects, x, y, rectPad);

  const speckles = [];
  for (let i = 0; i < 260; i += 1) {
    const x = 100 + rng() * 2500;
    const y = 150 + rng() * 1250;
    if (def.sea && y > 1215) continue;
    if (distToTrack(track, x, y) > 80 && !rectHit(extraRects, x, y, 10)) {
      speckles.push({ x, y, r: 3 + rng() * 9, a: 0.10 + rng() * 0.14 });
    }
  }
  const trees = [];
  const tires = [];
  // Trees and tyre stacks read on grass; on the night city they read as
  // odd blobs on dark ground, so the city gets blocks and lamps instead.
  if (!def.night) {
    for (let i = 0; i < 90 && trees.length < 22; i += 1) {
      const x = 150 + rng() * 2400;
      const y = 180 + rng() * 1200;
      if (clear(x, y, 110, 24)) trees.push({ x, y, s: 0.8 + rng() * 0.5 });
    }
    for (let i = 0; i < 90 && tires.length < 14; i += 1) {
      const x = 150 + rng() * 2400;
      const y = 180 + rng() * 1200;
      if (clear(x, y, 95, 24)) tires.push({ x, y });
    }
  }

  // Night city: blocks on a loose grid, each kept off the road and off HUD.
  const blocks = [];
  if (def.night) {
    for (let gx = 0; gx < 10; gx += 1) {
      for (let gy = 0; gy < 6; gy += 1) {
        const w = 140 + rng() * 60;
        const h = 100 + rng() * 50;
        const x = 200 + gx * 260 + rng() * 50;
        const y = 180 + gy * 240 + rng() * 40;
        const cx = x + w / 2;
        const cy = y + h / 2;
        if (distToTrack(track, cx, cy) < 120) continue;
        if (rectHit(extraRects, cx, cy, 90)) continue;
        const wins = [];
        for (let wy = 0; wy < 3; wy += 1) {
          for (let wx = 0; wx < 4; wx += 1) {
            if (rng() < 0.62) wins.push({ x: x + 16 + wx * 34, y: y + 14 + wy * 32, lit: rng() < 0.75 });
          }
        }
        blocks.push({ x, y, w, h, wins });
      }
    }
  }
  // Street lamps: beside the road, glow kept clear of every building and
  // of the road itself (offset 120, glow 40: the glow stops 80 out, the
  // road edge is 55 out).
  const lamps = [];
  if (def.night) {
    for (let s = 200; s < track.length; s += 260) {
      const p = pointAt(track, s);
      const nx = -Math.sin(p.angle);
      const ny = Math.cos(p.angle);
      for (const side of [-1, 1]) {
        const x = p.x + nx * 120 * side;
        const y = p.y + ny * 120 * side;
        if (rectHit(extraRects, x, y, 60)) continue;
        if (blocks.some((b) => x > b.x - 60 && x < b.x + b.w + 60 && y > b.y - 60 && y < b.y + b.h + 60)) continue;
        lamps.push({ x, y });
      }
    }
  }
  const cliff = def.night ? null : { x: 1250, y: 690, r: 92 };
  return { speckles, trees, tires, blocks, lamps, cliff };
}

function drawGrandstand(ctx, cam) {
  const [x1, y1] = worldToScreen(cam, GRANDSTAND.x1, GRANDSTAND.y1);
  const [x2, y2] = worldToScreen(cam, GRANDSTAND.x2, GRANDSTAND.y2);
  const w = x2 - x1;
  const h = y2 - y1;
  // Checkered bunting along the roofline.
  for (let i = 0; i < 26; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#10131A' : '#FFFFFF';
    ctx.fillRect(x1 + (i * w) / 26, y1 - 10, w / 26, 10);
  }
  // Dark base.
  ctx.fillStyle = '#1B2233';
  ctx.beginPath();
  ctx.roundRect(x1, y1, w, h, 8);
  ctx.fill();
  // Amber band with the name: solid behind the text, crowd dots below it.
  const bandH = h * 0.42;
  ctx.fillStyle = '#F5A623';
  ctx.beginPath();
  ctx.roundRect(x1, y1, w, bandH, [8, 8, 0, 0]);
  ctx.fill();
  ctx.fillStyle = '#1B2233';
  ctx.font = `900 ${Math.round(bandH * 0.62)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EMBER COAST', x1 + w / 2, y1 + bandH / 2 + 1);
  // Crowd: two rows of dots, strictly below the band, never over the text.
  const rng = mulberry32(7);
  const cols = ['#E5484D', '#F5C518', '#3E8FE8', '#2FBF71', '#9B6DFF', '#F28C28', '#FFFFFF'];
  for (let row = 0; row < 2; row += 1) {
    for (let i = 0; i < 22; i += 1) {
      const dx = x1 + 18 + (i * (w - 36)) / 21;
      const dy = y1 + bandH + 14 + row * 22;
      ctx.fillStyle = cols[Math.floor(rng() * cols.length)];
      ctx.beginPath();
      ctx.arc(dx, dy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Logo panel: white 900-weight letters on a solid dark slab.
  const [lx1, ly1] = worldToScreen(cam, LOGO_PANEL.x1, LOGO_PANEL.y1);
  const [lx2, ly2] = worldToScreen(cam, LOGO_PANEL.x2, LOGO_PANEL.y2);
  ctx.fillStyle = '#10131A';
  ctx.beginPath();
  ctx.roundRect(lx1, ly1, lx2 - lx1, ly2 - ly1, 10);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 ${Math.round((ly2 - ly1) * 0.62)}px system-ui, sans-serif`;
  ctx.fillText('EMBER COAST GP', lx1 + (lx2 - lx1) / 2, ly1 + (ly2 - ly1) / 2 + 1);
}

function drawCliff(ctx, cam, cliff) {
  const [x, y] = worldToScreen(cam, cliff.x, cliff.y);
  const r = cliff.r * cam.zoom;
  const layers = ['#8A5A33', '#7A4E2C', '#6B4225', '#5D3820'];
  layers.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, r * (1 - i * 0.2), 0, Math.PI * 2);
    ctx.fill();
  });
  // Red-white guardrail ring around the rock.
  for (let i = 0; i < 28; i += 1) {
    const a0 = (i / 28) * Math.PI * 2;
    const a1 = ((i + 1) / 28) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? '#E5484D' : '#FFFFFF';
    ctx.lineWidth = 5 * cam.zoom;
    ctx.beginPath();
    ctx.arc(x, y, r + 4 * cam.zoom, a0, a1);
    ctx.stroke();
  }
}

function drawTrack(ctx, cam, def, track, hudRects = []) {
  const pts = track.points;
  const path = () => {
    ctx.beginPath();
    pts.forEach((p, i) => {
      const [x, y] = worldToScreen(cam, p[0], p[1]);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
  };
  // Asphalt.
  ctx.strokeStyle = def.asphalt;
  ctx.lineWidth = track.half * 2 * cam.zoom;
  ctx.lineJoin = 'round';
  path();
  ctx.stroke();
  // Edge lines.
  ctx.strokeStyle = def.edge;
  ctx.lineWidth = 3 * cam.zoom;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    pts.forEach((p, i) => {
      const a = track.angles[i];
      const nx = -Math.sin(a) * side;
      const ny = Math.cos(a) * side;
      const [x, y] = worldToScreen(cam, p[0] + nx * (track.half - 4), p[1] + ny * (track.half - 4));
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
  }
  // Centre dashes.
  ctx.strokeStyle = 'rgba(244,246,248,0.55)';
  ctx.lineWidth = 3 * cam.zoom;
  ctx.setLineDash([18 * cam.zoom, 22 * cam.zoom]);
  path();
  ctx.stroke();
  ctx.setLineDash([]);
  // Red/white curbs on both edges, in blocks along the loop. A block whose
  // centre falls behind a HUD panel is skipped: no curb may peek out from
  // behind a panel.
  for (let s = 0; s < track.length; s += 150) {
    const p = pointAt(track, s);
    if (hudRects.some((r) => p.x > r.x1 - 16 && p.x < r.x2 + 16 && p.y > r.y1 - 16 && p.y < r.y2 + 16)) continue;
    for (const side of [-1, 1]) {
      const nx = -Math.sin(p.angle) * side;
      const ny = Math.cos(p.angle) * side;
      const [x, y] = worldToScreen(cam, p.x + nx * (track.half + 7), p.y + ny * (track.half + 7));
      ctx.fillStyle = (Math.floor(s / 150) + (side > 0 ? 1 : 0)) % 2 === 0 ? '#E5484D' : '#FFFFFF';
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.angle);
      ctx.fillRect(-14 * cam.zoom, -5 * cam.zoom, 28 * cam.zoom, 10 * cam.zoom);
      ctx.restore();
    }
  }
  // Finish line: a checkerboard band across the road at s = 0.
  const f = finishPose(track);
  const [fx, fy] = worldToScreen(cam, f.x, f.y);
  const sq = 7 * cam.zoom;
  ctx.save();
  ctx.translate(fx, fy);
  ctx.rotate(f.angle + Math.PI / 2);
  for (let row = -1; row <= 1; row += 1) {
    for (let col = 0; col < 16; col += 1) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#10131A' : '#FFFFFF';
      ctx.fillRect((col - 8) * sq, row * sq, sq, sq);
    }
  }
  ctx.restore();
}

function drawTree(ctx, cam, t) {
  const [x, y] = worldToScreen(cam, t.x, t.y);
  ctx.fillStyle = '#3E7D32';
  ctx.beginPath();
  ctx.arc(x, y, 11 * t.s * cam.zoom, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2E5D26';
  ctx.beginPath();
  ctx.arc(x - 4 * cam.zoom, y + 3 * cam.zoom, 7 * t.s * cam.zoom, 0, Math.PI * 2);
  ctx.fill();
}

function drawTires(ctx, cam, t) {
  const [x, y] = worldToScreen(cam, t.x, t.y);
  ctx.fillStyle = '#17191F';
  for (const [dx, dy] of [[-7, -4], [7, -4], [0, 5]]) {
    ctx.beginPath();
    ctx.arc(x + dx * cam.zoom, y + dy * cam.zoom, 6 * cam.zoom, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawWorld(ctx, def, track, decor, cars, particles, cam, hudRects = []) {
  // Ground.
  ctx.fillStyle = def.ground;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (def.sea) {
    // Sea along the south edge, sand strip above it.
    const [, sy] = worldToScreen(cam, 0, 1240);
    ctx.fillStyle = def.sand;
    ctx.fillRect(0, sy - 26 * cam.zoom, VIEW_W, 26 * cam.zoom);
    ctx.fillStyle = def.sea;
    ctx.fillRect(0, sy, VIEW_W, VIEW_H - sy);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const y = sy + 14 + i * 16;
      ctx.beginPath();
      ctx.moveTo(((i * 173) % 300), y);
      ctx.lineTo(((i * 173) % 300) + 46, y);
      ctx.stroke();
    }
  }
  // Ground speckles.
  for (const s of decor.speckles) {
    const [x, y] = worldToScreen(cam, s.x, s.y);
    if (x < -20 || x > VIEW_W + 20 || y < -20 || y > VIEW_H + 20) continue;
    ctx.fillStyle = def.night ? `rgba(120,140,190,${s.a})` : `rgba(255,255,255,${s.a})`;
    ctx.beginPath();
    ctx.ellipse(x, y, s.r * cam.zoom, s.r * 0.55 * cam.zoom, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Night city blocks.
  for (const b of decor.blocks) {
    const [x, y] = worldToScreen(cam, b.x, b.y);
    ctx.fillStyle = '#2E3550';
    ctx.fillRect(x, y, b.w * cam.zoom, b.h * cam.zoom);
    ctx.strokeStyle = '#3D4767';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, b.w * cam.zoom, b.h * cam.zoom);
    for (const w of b.wins) {
      const [wx, wy] = worldToScreen(cam, w.x, w.y);
      ctx.fillStyle = w.lit ? '#FFD166' : '#7FD4FF';
      ctx.fillRect(wx, wy, 10 * cam.zoom, 10 * cam.zoom);
    }
  }
  if (decor.cliff) drawCliff(ctx, cam, decor.cliff);
  drawTrack(ctx, cam, def, track, hudRects);
  if (!def.night) drawGrandstand(ctx, cam);
  for (const t of decor.trees) drawTree(ctx, cam, t);
  for (const t of decor.tires) drawTires(ctx, cam, t);
  // Street lamps with glows that never touch a building.
  for (const l of decor.lamps) {
    const [x, y] = worldToScreen(cam, l.x, l.y);
    const g = ctx.createRadialGradient(x, y, 2, x, y, 40 * cam.zoom);
    g.addColorStop(0, 'rgba(255,214,102,0.45)');
    g.addColorStop(1, 'rgba(255,214,102,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 40 * cam.zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(x, y, 5 * cam.zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3A3F4A';
    ctx.fillRect(x - 2 * cam.zoom, y, 4 * cam.zoom, 12 * cam.zoom);
  }
  drawParticles(ctx, particles, cam);
  for (const car of cars) drawCar(ctx, car, cam);
}
