// Ember Coast GP — bootstrap, game loop and screenshot staging.
// Live play: menu -> pick a track -> countdown -> 3 laps -> results.
// ?shot=cover|menu|drift|finish freezes one staged frame for screenshots.

import { VIEW_W, VIEW_H, TRACKS, DRIVERS, SHOTS, HUD } from './config.js';
import { buildTrack, pointAtLat } from './track.js';
import { makeCar, stageCar, stepCar } from './cars.js';
import { createRace, updateRace, formatTime, standings } from './race.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createParticles, updateParticles, spawnSpeedLines, driftSmoke, addSkid } from './particles.js';
import { makeCamera, buildDecor, drawWorld, hudWorldRects } from './render.js';
import { drawHud, drawCountdown, drawMenu, drawResults } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const audio = createAudio();
const input = createInput(() => audio.init());

const tracks = {};
for (const [id, def] of Object.entries(TRACKS)) {
  tracks[id] = { def, track: buildTrack(def.points) };
}

const state = {
  screen: 'menu', // menu | racing | finished
  trackIndex: 0,
  trackDef: TRACKS.ember,
  track: tracks.ember.track,
  race: null,
  decor: null,
  camera: makeCamera(1330, 1035, 1.75),
  particles: createParticles(),
  best: '1:01.400',
  trackOutlines: {
    ember: tracks.ember.track.points.filter((_, i) => i % 12 === 0),
    neon: tracks.neon.track.points.filter((_, i) => i % 12 === 0),
  },
};

// Debug handle for automated playtesting (read-only state inspection).
window.__race = {
  get race() { return state.race; },
  aim(s, lat) { return state.track ? pointAtLat(state.track, s, lat) : null; },
};

function loadTrack(id) {
  state.trackDef = TRACKS[id];
  state.track = tracks[id].track;
  state.decor = buildDecor(state.trackDef, state.track, state.camera, HUD);
}

function startRace() {
  const id = state.trackIndex === 0 ? 'ember' : 'neon';
  loadTrack(id);
  state.race = createRace(state.track, DRIVERS);
  state.best = id === 'ember' ? '1:01.400' : '0:58.900';
  state.screen = 'racing';
  state.particles = createParticles();
  audio.beep(440);
}

function cameraFor(car) {
  // During the countdown the camera holds on the start line (like the
  // cover), so the start lights sit over clean grass; once racing it
  // follows the player.
  const cam = state.camera;
  if (state.race && state.race.phase === 'countdown') {
    const cc = state.trackDef.countdownCam;
    cam.cx = cc.cx; cam.cy = cc.cy; cam.zoom = cc.zoom;
    return cam;
  }
  cam.cx += (car.x - cam.cx) * 0.08;
  cam.cy += (car.y - cam.cy) * 0.08;
  cam.zoom = 1.75;
  return cam;
}

function drawFrame() {
  if (state.screen === 'menu') {
    drawMenu(ctx, state);
    return;
  }
  const race = state.race;
  const cam = state.shotFrozen ? state.camera : cameraFor(race.player);
  // HUD panels in world space: curbs (and decor) must not peek from behind them.
  const hudRects = hudWorldRects(cam, HUD);
  drawWorld(ctx, state.trackDef, state.track, state.decor, race.cars, state.particles, cam, hudRects);
  drawHud(ctx, state);
  drawCountdown(ctx, race);
  if (state.screen === 'finished') drawResults(ctx, state);
}

function step(dt) {
  const race = state.race;
  if (!race) return;
  updateRace(race, input, dt);
  if (race.phase === 'racing') {
    const player = race.player;
    if (player.speed > 0) {
      spawnSpeedLines(state.particles, player, state.camera);
      driftSmoke(state.particles, player);
      if (Math.abs(player.slip) > 0.12 && player.speed > 120) {
        const back = player.heading + Math.PI;
        const side = player.heading + Math.PI / 2;
        for (const sgn of [-1, 1]) {
          addSkid(state.particles,
            player.x + Math.cos(back) * 18 + Math.cos(side) * 9 * sgn,
            player.y + Math.sin(back) * 18 + Math.sin(side) * 9 * sgn,
            player.x + Math.cos(back) * 20 + Math.cos(side) * 9 * sgn,
            player.y + Math.sin(back) * 20 + Math.sin(side) * 9 * sgn);
        }
      }
    }
    audio.engineNote(Math.abs(player.speed), Math.abs(player.slip) > 0.12);
    if (race.finished) {
      state.screen = 'finished';
      audio.quiet();
      audio.beep(880, 0.3);
    }
  }
  updateParticles(state.particles, dt);
}

// ---- staged screenshots: one frozen frame, drawn exactly once ----

function stageShot(name) {
  if (name === 'menu') {
    state.screen = 'menu';
    state.trackIndex = 0;
    return true;
  }
  const setup = SHOTS[name];
  if (!setup) return false;
  if (name === 'finish') {
    state.trackDef = TRACKS.ember;
    state.track = tracks.ember.track;
    state.camera = makeCamera(setup.camera.cx, setup.camera.cy, setup.camera.zoom);
    state.decor = buildDecor(state.trackDef, state.track, state.camera, HUD);
    state.race = createRace(state.track, DRIVERS);
    state.race.phase = 'finished';
    state.race.raceTime = 161.6;
    state.race.player.lap = 3;
    state.race.player.finished = true;
    const order = [DRIVERS[0], DRIVERS[1], DRIVERS[2], DRIVERS[3], DRIVERS[4], DRIVERS[5]];
    state.race.results = order.map((d, i) => ({ driver: d, gap: i === 0 ? 0 : setup.gaps[i - 1] }));
    state.screen = 'finished';
    state.shotFrozen = true;
    return true;
  }
  state.trackDef = TRACKS[setup.track];
  state.track = tracks[setup.track].track;
  state.race = createRace(state.track, DRIVERS);
  state.race.phase = 'racing';
  state.race.raceTime = parseFloat(setup.time.split(':')[0]) * 60 + parseFloat(setup.time.split(':')[1]);
  state.race.player.lap = setup.lap;
  state.best = setup.best;
  // Stage the pack from the setup table: fixed s/lat, fixed speed.
  state.race.cars = setup.cars.map((c) => {
    const driver = DRIVERS.find((d) => d.id === c.driver);
    const car = stageCar(driver, state.track, c.s, c.lat, setup.speed, c.slip || 0);
    car.lap = setup.lap;
    car.progress = (setup.lap - 1) * state.track.length + c.s;
    return car;
  });
  state.race.player = state.race.cars.find((c) => c.driver.id === 'sola');
  // Camera: fixed for the cover (the grandstand's position demands it);
  // for the drift shot, centre on the pack itself so the frame can never
  // miss the track. Decor is built after the camera is final, so its HUD
  // clear zones match the shot.
  if (setup.cameraFromPack) {
    let mx = 0;
    let my = 0;
    for (const car of state.race.cars) { mx += car.x; my += car.y; }
    mx /= state.race.cars.length;
    my /= state.race.cars.length;
    // cameraShift (drift only) pulls the frame west so more of the city
    // shows on the left instead of empty ground.
    mx += setup.cameraShift ? setup.cameraShift.x : 0;
    my += setup.cameraShift ? setup.cameraShift.y : 0;
    state.camera = makeCamera(mx, my, setup.camera.zoom);
  } else {
    state.camera = makeCamera(setup.camera.cx, setup.camera.cy, setup.camera.zoom);
  }
  state.decor = buildDecor(state.trackDef, state.track, state.camera, HUD);
  // Reorder so the leader sits P1: sort by progress, then place the player
  // at the staged position (cover P2, drift P1).
  const order = [...state.race.cars].sort((a, b) => b.progress - a.progress);
  const wantPos = setup.pos;
  const playerIdx = order.indexOf(state.race.player);
  if (playerIdx + 1 !== wantPos) {
    order.splice(playerIdx, 1);
    order.splice(wantPos - 1, 0, state.race.player);
    // Nudge progress values so the standings read the staged order.
    order.forEach((car, i) => { car.progress = 10000 - i * 100; });
  }
  state.particles = createParticles();
  // A few drift puffs behind the drifting cars, frozen in place.
  for (const car of state.race.cars) {
    if (Math.abs(car.slip) > 0.1) driftSmoke(state.particles, car);
    if (car.speed > 200) spawnSpeedLines(state.particles, car, state.camera);
  }
  state.screen = 'racing';
  state.shotFrozen = true;
  return true;
}

// ---- main loop ----

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.shotFrozen) {
    if (state.screen === 'menu') {
      if (input.trackPick !== undefined) state.trackIndex = input.trackPick;
      if (input.enter) { input.enter = false; startRace(); }
    } else if (state.screen === 'racing' || state.screen === 'finished') {
      step(dt);
      if (input.restart) { input.restart = false; startRace(); }
    }
  }
  drawFrame();
  requestAnimationFrame(loop);
}

if (shot) {
  if (stageShot(shot)) {
    drawFrame();
    requestAnimationFrame(() => drawFrame()); // one repaint, state frozen
  } else {
    document.body.textContent = 'unknown shot: ' + shot;
  }
} else {
  loadTrack('ember');
  requestAnimationFrame(loop);
}
