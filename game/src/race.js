// Race state: countdown, laps, positions, gaps and the results table.
// Progress is (lap - 1) * trackLength + s, so positions are one comparison.

import { LAPS } from './config.js';
import { makeCar, stepCar } from './cars.js';
import { makeAi, aiControl } from './ai.js';

export function createRace(track, drivers, lanes) {
  const cars = drivers.map((d, i) => {
    // Grid: two columns behind the finish line, 70 apart, lanes alternate.
    const s = -70 - Math.floor(i / 2) * 70;
    const lat = i % 2 === 0 ? -20 : 20;
    return makeCar(d, track, s, lat);
  });
  const ais = drivers.map((d, i) => makeAi(d, lanes ? lanes[i] : (i % 2 === 0 ? -14 : 14)));
  return {
    track, cars, ais,
    phase: 'countdown', countdown: 3.2, raceTime: 0,
    player: cars[0], finished: false, results: null,
  };
}

export function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function standings(race) {
  return [...race.cars].sort((a, b) => b.progress - a.progress);
}

export function playerPosition(race) {
  return standings(race).indexOf(race.player) + 1;
}

export function updateRace(race, input, dt) {
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) race.phase = 'racing';
    return;
  }
  if (race.phase !== 'racing') return;
  race.raceTime += dt;
  race.cars.forEach((car, i) => {
    let controls;
    if (i === 0) {
      controls = {
        up: input.up ? 1 : 0, down: input.down ? 1 : 0,
        left: input.left ? 1 : 0, right: input.right ? 1 : 0,
      };
    } else {
      controls = aiControl(race.ais[i], car, race.player, dt);
    }
    stepCar(car, controls, dt);
    if (!car.finished && car.lap > LAPS) {
      car.finished = true;
      car.finishTime = race.raceTime;
    }
  });
  if (race.player.finished && !race.finished) {
    race.finished = true;
    race.phase = 'finished';
    const order = standings(race);
    race.results = order.map((car, i) => ({
      driver: car.driver,
      gap: i === 0 ? 0 : (car.finishTime || race.raceTime + 2 + i * 2.3) - order[0].finishTime,
      time: car.finishTime || 0,
    }));
  }
}
