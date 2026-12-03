// Cars: state, arcade physics and the six distinct silhouettes.
// Local space: +x is forward, length 46, width 22. No two drivers share a shape.

import { CAR_LEN, CAR_WID, MAX_SPEED } from './config.js';
import { pointAtLat, nearestS, wrapS, curvatureAt } from './track.js';

export function makeCar(driver, track, s, lat) {
  const pose = pointAtLat(track, s, lat);
  return {
    driver, track,
    x: pose.x, y: pose.y, heading: pose.angle,
    speed: 0, slip: 0, steer: 0,
    s, lat, lap: 1, hint: 0,
    progress: s, finished: false, finishTime: 0,
    offTrack: false, throttle: 0,
  };
}

// Place a staged car exactly (screenshots): fixed pose, speed and slip angle.
// slip is in RADIANS and turns the nose off the road tangent (negative =
// nose left of travel, for a left-hand drift); it is folded into the
// heading so the drawn car points where its nose points.
export function stageCar(driver, track, s, lat, speed, slip = 0) {
  const car = makeCar(driver, track, s, lat);
  car.speed = speed;
  car.slip = slip;
  car.heading = car.heading + slip;
  return car;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

// One physics step. controls: {up, down, left, right} in [-1..1] each.
export function stepCar(car, controls, dt) {
  const track = car.track;
  const near = nearestS(track, car.x, car.y, car.hint);
  car.hint = near.index;
  car.s = near.s;
  car.lat = near.lat;
  car.offTrack = Math.abs(near.lat) > track.half + 4;

  const top = car.offTrack ? 165 : MAX_SPEED;
  if (controls.up > 0) car.speed += 300 * controls.up * dt;
  if (controls.down > 0) car.speed -= 520 * controls.down * dt;
  if (controls.up <= 0 && controls.down <= 0) car.speed -= 60 * dt; // coast drag
  if (car.offTrack) car.speed -= 140 * dt; // grass and gravel bite
  if (car.speed < 0) car.speed = Math.max(car.speed, -120);
  if (car.speed > top) car.speed = top;

  // Steering bites less at standstill, most at mid speed; hard steering at
  // speed builds a visible drift slip angle. Angles grow clockwise on
  // screen (y is down), so turning left must DECREASE the heading.
  // Full lock is ~1.9 rad/s: enough to make the hairpin, not so much that
  // one tap spins the car.
  const spd = Math.abs(car.speed);
  const grip = Math.min(1, spd / 90);
  const turn = 1.9 * grip * (1 - Math.min(0.35, spd / 1400));
  car.steer = controls.right - controls.left;
  car.heading += car.steer * turn * dt * (car.speed >= 0 ? 1 : -1);
  const wantSlip = car.steer !== 0 && spd > 210 ? -car.steer * 0.24 : 0;
  car.slip += (wantSlip - car.slip) * Math.min(1, dt * 5);

  const dir = car.heading + car.slip * 0.55;
  car.x += Math.cos(dir) * car.speed * dt;
  car.y += Math.sin(dir) * car.speed * dt;

  // Lap counting: crossing s = 0 forward while near the line.
  const prev = car._prevS ?? car.s;
  if (prev > track.length - 120 && car.s < 120) car.lap += 1;
  car._prevS = car.s;
  car.progress = (car.lap - 1) * track.length + car.s;
}

// Target speed for a corner of this curvature: braking early is rewarded.
// v = sqrt(a * R): with a = 300 the hairpin (R ~ 180) forces ~230 from a
// 430 top speed, while fast sweepers stay near flat out.
export function cornerSpeed(curv) {
  const k = Math.abs(curv);
  if (k < 0.0004) return MAX_SPEED;
  return Math.max(150, Math.min(MAX_SPEED, Math.sqrt(300 / k)));
}

export function curvatureAhead(car) {
  return curvatureAt(car.track, car.s + 90);
}

// ---- silhouettes: one drawing routine per shape, all in local space ----

function body(ctx, color, dark, len, wid, r) {
  ctx.fillStyle = color;
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-len / 2, -wid / 2, len, wid, r);
  ctx.fill();
  ctx.stroke();
}

function numberDisc(ctx, number, x, y, zoom) {
  // Drawn in screen space, always upright: a disc that rotates with the
  // car reads as the wrong number on a bend (12 reads as 21).
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(x, y, 10 * zoom, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#10131A';
  ctx.font = `bold ${Math.round(12 * zoom)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(number), x, y + 0.5 * zoom);
}

function wheel(ctx, x, y) {
  ctx.fillStyle = '#14161C';
  ctx.beginPath();
  ctx.roundRect(x - 5, y - 3.5, 10, 7, 2);
  ctx.fill();
}

export function drawCar(ctx, car, cam) {
  const { driver } = car;
  const sx = (car.x - cam.cx) * cam.zoom + 640;
  const sy = (car.y - cam.cy) * cam.zoom + 360;
  if (sx < -70 || sx > 1350 || sy < -70 || sy > 790) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(car.heading); // the nose direction; slip offsets travel, not the drawing
  ctx.scale(cam.zoom, cam.zoom);
  const c = driver.color;
  const d = driver.dark;
  if (driver.shape === 'coupe') {
    body(ctx, c, d, 46, 21, 8);
    ctx.fillStyle = '#1B2432'; // cabin + long nose taper
    ctx.beginPath();
    ctx.roundRect(-6, -7.5, 18, 15, 5);
    ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(23, -8); ctx.lineTo(30, 0); ctx.lineTo(23, 8); ctx.closePath();
    ctx.fill();
  } else if (driver.shape === 'openwheel') {
    wheel(ctx, -14, -13); wheel(ctx, -14, 13); wheel(ctx, 12, -13); wheel(ctx, 12, 13);
    ctx.fillStyle = c; // narrow spine
    ctx.beginPath();
    ctx.roundRect(-20, -5, 40, 10, 4);
    ctx.fill();
    ctx.strokeStyle = d; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-20, -5, 40, 10, 4);
    ctx.stroke();
    ctx.fillStyle = d; // rear wing + nose cone
    ctx.fillRect(-23, -11, 4, 22);
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(20, -4); ctx.lineTo(27, 0); ctx.lineTo(20, 4); ctx.closePath();
    ctx.fill();
  } else if (driver.shape === 'van') {
    body(ctx, c, d, 46, 22, 4);
    ctx.fillStyle = '#BFE3FF'; // windshield + side glass
    ctx.fillRect(10, -8, 5, 16);
    ctx.fillRect(-8, -8, 12, 4);
    ctx.fillRect(-8, 4, 12, 4);
    ctx.fillStyle = d;
    ctx.fillRect(-22, -9, 3, 18);
  } else if (driver.shape === 'wedge') {
    ctx.fillStyle = c; // sharp wedge, wide at the back
    ctx.beginPath();
    ctx.moveTo(24, 0); ctx.lineTo(-20, -11); ctx.lineTo(-23, -7);
    ctx.lineTo(-23, 7); ctx.lineTo(-20, 11); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = d; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#1B2432';
    ctx.beginPath();
    ctx.moveTo(8, -5); ctx.lineTo(-8, -7); ctx.lineTo(-8, 7); ctx.lineTo(8, 5);
    ctx.closePath();
    ctx.fill();
  } else if (driver.shape === 'hatch') {
    body(ctx, c, d, 42, 22, 10);
    ctx.fillStyle = '#1B2432'; // big rear glass
    ctx.beginPath();
    ctx.roundRect(-16, -7, 12, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#DFF3FF';
    ctx.fillRect(8, -7, 4, 14);
  } else { // pickup
    body(ctx, c, d, 46, 22, 5);
    ctx.fillStyle = '#1B2432'; // cab
    ctx.beginPath();
    ctx.roundRect(2, -8, 12, 16, 3);
    ctx.fill();
    ctx.strokeStyle = d; ctx.lineWidth = 2; // open bed rails
    ctx.beginPath();
    ctx.roundRect(-21, -8, 18, 16, 3);
    ctx.stroke();
  }
  ctx.restore();
  // Number disc on top, upright in screen space (see numberDisc).
  numberDisc(ctx, driver.number, sx, sy, cam.zoom);
}
