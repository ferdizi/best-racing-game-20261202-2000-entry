// Particles: speed lines, drift smoke puffs and skid marks. All of them are
// short-lived and capped, and all motion is by fixed work per frame — never
// by the wall clock — so a staged frame renders the same way every time.

export function createParticles() {
  return { lines: [], puffs: [], skids: [] };
}

export function spawnSpeedLines(p, car, cam) {
  if (car.speed < 240 || p.lines.length > 26) return;
  const a = car.heading + Math.PI / 2 + (Math.random() - 0.5) * 0.9;
  const d = 30 + Math.random() * 26;
  p.lines.push({
    x: car.x + Math.cos(a) * d, y: car.y + Math.sin(a) * d,
    angle: car.heading, life: 0.22, max: 0.22,
  });
}

export function spawnPuff(p, x, y) {
  if (p.puffs.length > 60) p.puffs.shift();
  p.puffs.push({ x, y, r: 3 + Math.random() * 3, life: 0.7, max: 0.7 });
}

export function addSkid(p, x1, y1, x2, y2) {
  if (p.skids.length > 420) p.skids.shift();
  p.skids.push({ x1, y1, x2, y2, life: 5 });
}

export function updateParticles(p, dt) {
  for (const l of p.lines) l.life -= dt;
  p.lines = p.lines.filter((l) => l.life > 0);
  for (const f of p.puffs) { f.life -= dt; f.r += 14 * dt; }
  p.puffs = p.puffs.filter((f) => f.life > 0);
  for (const s of p.skids) s.life -= dt;
  p.skids = p.skids.filter((s) => s.life > 0);
}

// Drift smoke for a car: small puffs behind the rear tyres, never on the car.
export function driftSmoke(p, car) {
  if (Math.abs(car.slip) < 0.12 || car.speed < 120) return;
  const back = car.heading + Math.PI;
  const side = car.heading + Math.PI / 2;
  for (const sgn of [-1, 1]) {
    const x = car.x + Math.cos(back) * 20 + Math.cos(side) * 9 * sgn;
    const y = car.y + Math.sin(back) * 20 + Math.sin(side) * 9 * sgn;
    spawnPuff(p, x, y);
  }
}

export function drawParticles(ctx, p, cam) {
  const toScreen = (x, y) => [(x - cam.cx) * cam.zoom + 640, (y - cam.cy) * cam.zoom + 360];
  ctx.save();
  ctx.lineCap = 'round';
  for (const s of p.skids) {
    const [x1, y1] = toScreen(s.x1, s.y1);
    const [x2, y2] = toScreen(s.x2, s.y2);
    ctx.strokeStyle = `rgba(20,20,26,${0.35 * Math.min(1, s.life / 2)})`;
    ctx.lineWidth = 3 * cam.zoom;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  for (const f of p.puffs) {
    const [x, y] = toScreen(f.x, f.y);
    const a = 0.32 * (f.life / f.max);
    ctx.fillStyle = `rgba(225,228,233,${a})`;
    ctx.beginPath(); ctx.arc(x, y, f.r * cam.zoom, 0, Math.PI * 2); ctx.fill();
  }
  for (const l of p.lines) {
    const [x, y] = toScreen(l.x, l.y);
    const a = 0.5 * (l.life / l.max);
    const len = 26 * cam.zoom;
    ctx.strokeStyle = `rgba(255,255,255,${a})`;
    ctx.lineWidth = 2 * cam.zoom;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(l.angle) * len / 2, y - Math.sin(l.angle) * len / 2);
    ctx.lineTo(x + Math.cos(l.angle) * len / 2, y + Math.sin(l.angle) * len / 2);
    ctx.stroke();
  }
  ctx.restore();
}
