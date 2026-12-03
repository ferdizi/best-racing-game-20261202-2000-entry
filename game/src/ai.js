// AI drivers: chase a lookahead point on their own racing line, brake for
// corners from the curvature ahead, and rubber-band gently so the field
// stays close for the whole race instead of spreading out.

import { pointAtLat, curvatureAt } from './track.js';
import { cornerSpeed } from './cars.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

// Each AI driver holds its own lane offset so the field fans out in corners.
export function makeAi(driver, lane) {
  return { driver, lane, wobble: 0 };
}

export function aiControl(ai, car, player, dt) {
  const track = car.track;
  const look = Math.max(70, car.speed * 0.5);
  const aim = pointAtLat(track, car.s + look, ai.lane);
  const want = Math.atan2(aim.y - car.y, aim.x - car.x);
  const diff = angleDiff(want, car.heading);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Slowest corner in the next stretch sets the target speed.
  let target = Infinity;
  for (const ahead of [40, 120, 220]) {
    target = Math.min(target, cornerSpeed(curvatureAt(track, car.s + ahead)));
  }
  target *= 0.94 + ai.driver.skill * 0.06;

  // Rubber-band: a car far behind the player gains a little, a car far
  // ahead loses a little, so nobody ever disappears up the road.
  const gap = player ? player.progress - car.progress : 0;
  if (gap > 250) target *= 1.07;
  else if (gap < -250) target *= 0.94;

  const controls = { up: 0, down: 0, left: 0, right: 0 };
  if (car.speed < target) controls.up = 1;
  else controls.down = 1;
  // Positive diff means the aim sits clockwise from the heading, and
  // clockwise is a right turn on screen (see stepCar).
  if (steer > 0.08) controls.right = Math.min(1, steer);
  else if (steer < -0.08) controls.left = Math.min(1, -steer);
  return controls;
}
