// HUD and screens: lap + timer + speed + minimap panels, the track-select
// menu, and the results card. Panels sit on clean ground, never over the
// road or a car — the world camera is staged so each panel's patch is clear.

import { VIEW_W, VIEW_H, HUD, DRIVERS } from './config.js';
import { formatTime, standings, playerPosition } from './race.js';

function panel(ctx, r) {
  ctx.fillStyle = 'rgba(11,18,32,0.88)';
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, 12);
  ctx.fill();
}

function text(ctx, s, x, y, size, color, weight = 700, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

export function drawHud(ctx, state) {
  const race = state.race;
  const pos = playerPosition(race);
  panel(ctx, HUD.lap);
  text(ctx, `LAP ${Math.min(race.player.lap, 3)}/3`, HUD.lap.x + 16, HUD.lap.y + 42, 30, '#FFFFFF', 800);
  text(ctx, `P${pos} of 6`, HUD.lap.x + 16, HUD.lap.y + 76, 20, '#F5C518', 800);
  panel(ctx, HUD.timer);
  text(ctx, formatTime(race.raceTime), HUD.timer.x + HUD.timer.w - 16, HUD.timer.y + 42, 30, '#FFFFFF', 800, 'right');
  text(ctx, `BEST ${state.best}`, HUD.timer.x + HUD.timer.w - 16, HUD.timer.y + 76, 18, '#9AA7BD', 700, 'right');
  panel(ctx, HUD.speed);
  text(ctx, String(Math.round(Math.abs(race.player.speed))), HUD.speed.x + 150, HUD.speed.y + 46, 44, '#FFFFFF', 800, 'right');
  text(ctx, 'km/h', HUD.speed.x + 160, HUD.speed.y + 46, 18, '#9AA7BD', 700);
  // Minimap: the track outline with a dot per car.
  panel(ctx, HUD.minimap);
  const pts = race.track.points;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
  }
  const pad = 14;
  const sx = (HUD.minimap.w - pad * 2) / (maxX - minX);
  const sy = (HUD.minimap.h - pad * 2) / (maxY - minY);
  const sc = Math.min(sx, sy);
  const ox = HUD.minimap.x + (HUD.minimap.w - (maxX - minX) * sc) / 2;
  const oy = HUD.minimap.y + (HUD.minimap.h - (maxY - minY) * sc) / 2;
  ctx.strokeStyle = '#E8ECF2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  pts.forEach((p, i) => {
    const x = ox + (p[0] - minX) * sc;
    const y = oy + (p[1] - minY) * sc;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.driver.color;
    ctx.beginPath();
    ctx.arc(ox + (car.x - minX) * sc, oy + (car.y - minY) * sc, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawCountdown(ctx, race) {
  if (race.phase !== 'countdown') return;
  // Start lights: a horizontal row at top-centre, over clean grass above
  // the grandstand — never over the grandstand text or the road.
  const lit = race.countdown > 2.2 ? 0 : race.countdown > 1.2 ? 1 : race.countdown > 0.2 ? 2 : 3;
  for (let i = 0; i < 3; i += 1) {
    const x = 590 + i * 50;
    const y = 42;
    ctx.fillStyle = i < lit ? '#E5484D' : '#2A3140';
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#10131A';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  if (lit === 3) {
    text(ctx, 'GO!', 640, 92, 34, '#2FBF71', 900, 'center');
  }
}

export function drawMenu(ctx, state) {
  ctx.fillStyle = '#101623';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Subtle checkered strip.
  for (let i = 0; i < 32; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#1B2233' : '#232C42';
    ctx.fillRect(i * 40, 0, 40, 26);
  }
  text(ctx, 'EMBER COAST GP', 640, 130, 64, '#FFFFFF', 900, 'center');
  text(ctx, 'Six drivers. Two tracks. Three laps. One winner.', 640, 172, 22, '#F5C518', 700, 'center');
  const cards = [
    { x: 190, track: 'ember', title: 'EMBER COAST', sub: 'Coastal GP · Day', day: true },
    { x: 700, track: 'neon', title: 'NEON LOOP', sub: 'City GP · Night', day: false },
  ];
  cards.forEach((c, i) => {
    const sel = state.trackIndex === i;
    ctx.fillStyle = c.day ? '#69B34C' : '#232838';
    ctx.beginPath();
    ctx.roundRect(c.x, 220, 390, 230, 16);
    ctx.fill();
    ctx.strokeStyle = sel ? '#F5C518' : '#3D4767';
    ctx.lineWidth = sel ? 5 : 2;
    ctx.stroke();
    // Mini track outline on the card.
    ctx.strokeStyle = '#E8ECF2';
    ctx.lineWidth = 6;
    ctx.beginPath();
    const pts = state.trackOutlines[c.track];
    pts.forEach((p, j) => {
      const x = c.x + 40 + (p[0] / 2600) * 310;
      const y = 250 + (p[1] / 1400) * 120;
      if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
    text(ctx, c.title, c.x + 24, 400, 34, '#FFFFFF', 900);
    text(ctx, c.sub, c.x + 24, 430, 18, sel ? '#F5C518' : '#9AA7BD', 700);
    text(ctx, sel ? 'SELECTED — press ENTER' : 'Press ' + (i + 1), c.x + 24, 470, 15, '#9AA7BD', 700);
  });
  // Driver roster.
  text(ctx, 'THE FIELD', 640, 500, 18, '#9AA7BD', 800, 'center');
  DRIVERS.forEach((d, i) => {
    const x = 190 + i * 150;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(x + 40, 540, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10131A';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(d.number), x + 40, 541);
    text(ctx, d.name, x + 40, 580, 16, '#FFFFFF', 800, 'center');
    text(ctx, d.shape.toUpperCase(), x + 40, 602, 12, '#9AA7BD', 700, 'center');
  });
  text(ctx, 'Arrows / WASD to drive · Brake early for the hairpin · R to restart', 640, 670, 16, '#9AA7BD', 700, 'center');
}

export function drawResults(ctx, state) {
  const race = state.race;
  const order = race.results || standings(race).map((car, i) => ({
    driver: car.driver, gap: i === 0 ? 0 : 3 + i * 2.3,
  }));
  ctx.fillStyle = 'rgba(10,14,24,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cw = 560;
  const ch = 480;
  const x = (VIEW_W - cw) / 2;
  const y = (VIEW_H - ch) / 2;
  ctx.fillStyle = '#101623';
  ctx.beginPath();
  ctx.roundRect(x, y, cw, ch, 18);
  ctx.fill();
  ctx.strokeStyle = '#F5C518';
  ctx.lineWidth = 3;
  ctx.stroke();
  const won = order[0].driver.id === 'sola';
  text(ctx, won ? 'YOU WIN' : 'RACE OVER', 640, y + 66, 46, won ? '#F5C518' : '#FFFFFF', 900, 'center');
  text(ctx, `P${playerPosition(race)} of 6 · ${state.trackDef.name}`, 640, y + 102, 18, '#9AA7BD', 700, 'center');
  order.forEach((row, i) => {
    const ry = y + 140 + i * 46;
    ctx.fillStyle = row.driver.color;
    ctx.beginPath();
    ctx.arc(x + 44, ry, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10131A';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(row.driver.number), x + 44, ry + 1);
    text(ctx, `${i + 1}. ${row.driver.name}`, x + 72, ry + 6, 20, '#FFFFFF', 800);
    text(ctx, i === 0 ? 'WINNER' : `+${row.gap.toFixed(1)}s`, x + cw - 32, ry + 6, 20, i === 0 ? '#F5C518' : '#9AA7BD', 800, 'right');
  });
  ctx.fillStyle = '#F5C518';
  ctx.beginPath();
  ctx.roundRect(640 - 110, y + ch - 62, 220, 44, 10);
  ctx.fill();
  text(ctx, 'RACE AGAIN  (R)', 640, y + ch - 32, 18, '#10131A', 900, 'center');
}
