// Ember Coast GP — game configuration: drivers, tracks, shots, HUD layout.
// All numbers are world units unless marked px (screen space, 1280x720 canvas).

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const TRACK_HALF = 55; // half width of the asphalt
export const CAR_LEN = 46;
export const CAR_WID = 22;
export const MAX_SPEED = 430; // world units per second at full throttle
export const LAPS = 3;

// The six drivers. Silhouette is the car shape each one drives; no two share one.
export const DRIVERS = [
  { id: 'sola', name: 'SOLA', number: 7, color: '#F5C518', dark: '#8A6D00', shape: 'coupe', skill: 1.0, player: true },
  { id: 'coral', name: 'CORAL', number: 3, color: '#E5484D', dark: '#7A1F22', shape: 'openwheel', skill: 0.99 },
  { id: 'tide', name: 'TIDE', number: 12, color: '#3E8FE8', dark: '#1B4E8A', shape: 'van', skill: 0.97 },
  { id: 'vesper', name: 'VESPER', number: 21, color: '#9B6DFF', dark: '#4B2E9E', shape: 'wedge', skill: 0.96 },
  { id: 'nova', name: 'NOVA', number: 9, color: '#2FBF71', dark: '#14663A', shape: 'hatch', skill: 0.95 },
  { id: 'ash', name: 'ASH', number: 5, color: '#F28C28', dark: '#7A4510', shape: 'pickup', skill: 0.94 },
];

// Ember Coast: a coastal loop. The finish line (s = 0) sits just past the
// hairpin exit on the bottom straight at (650, 1150), so the cover shows
// the pack coming out of the corner and across the line.
export const EMBER_POINTS = [
  [650, 1150], [1400, 1150], [2000, 1150], [2380, 1000], [2440, 650],
  [2250, 360], [1600, 300], [900, 300], [450, 420],
  [280, 700], [280, 970],
];

// Neon Loop: a night-city loop with long sweepers instead of one hairpin.
export const NEON_POINTS = [
  [1400, 1150], [1900, 1180], [2300, 1000], [2350, 600],
  [2100, 350], [1500, 280], [900, 330], [500, 550],
  [350, 900], [600, 1180],
];

export const TRACKS = {
  ember: {
    id: 'ember', name: 'EMBER COAST', sub: 'Coastal GP · Day',
    points: EMBER_POINTS,
    ground: '#69B34C', groundDark: '#5DA344', speckle: '#7CC35F',
    sea: '#3D9BD6', sand: '#F2DFA8', asphalt: '#3A3F4A', edge: '#F4F6F8',
    night: false,
    countdownCam: { cx: 700, cy: 1010, zoom: 1.6 },
  },
  neon: {
    id: 'neon', name: 'NEON LOOP', sub: 'City GP · Night',
    points: NEON_POINTS,
    ground: '#232838', groundDark: '#1D2230', speckle: '#2C3247',
    sea: null, sand: null, asphalt: '#343945', edge: '#E8ECF2',
    night: true,
    countdownCam: { cx: 1400, cy: 1010, zoom: 1.6 },
  },
};

// Staged screenshot setups. s is distance along the track from the finish
// line (negative = before the line), lat is the lateral lane offset.
// Cover rule (v8): no car may overlap the finish line, and no two cars touch.
export const SHOTS = {
  cover: {
    track: 'ember', camera: { cx: 700, cy: 1010, zoom: 1.6 },
    lap: 3, pos: 2, speed: 206, time: '2:41.600', best: '1:01.400',
    // Leader already past the line (+55, rear clears it by ~30); the player
    // sits just before it (-55). The tail of the pack is still in the
    // hairpin, so the corner reads in the same frame as the line.
    // Gaps of 70+ along the track (wider on the bend, where headings
    // converge), lanes alternate, no two cars touch.
    cars: [
      { driver: 'coral', s: 55, lat: 0 },
      { driver: 'sola', s: -60, lat: -22 },
      { driver: 'tide', s: -140, lat: 22 },
      { driver: 'vesper', s: -220, lat: -22 },
      { driver: 'nova', s: -300, lat: 22 },
      { driver: 'ash', s: -370, lat: 0 },
    ],
  },
  drift: {
    track: 'neon', camera: { cx: 0, cy: 0, zoom: 1.55 },
    lap: 2, pos: 1, speed: 140, time: '1:15.100', best: '0:58.900',
    // True two-abreast pairs: same s, 52 apart laterally (wide enough that
    // the drift slip angle cannot push two cars together), pairs 85 apart.
    // Staged on the right-side sweeper (s ~980..1150); the camera is
    // centred on the pack itself, so the shot can never miss the track.
    cameraFromPack: true,
    cameraShift: { x: -140, y: 0 },
    // Slip in radians, negative = nose left of travel (left-hand sweeper).
    cars: [
      { driver: 'sola', s: 1150, lat: -26, slip: -0.28 },
      { driver: 'coral', s: 1150, lat: 26, slip: -0.14 },
      { driver: 'tide', s: 1065, lat: -26, slip: -0.17 },
      { driver: 'vesper', s: 1065, lat: 26, slip: -0.10 },
      { driver: 'nova', s: 980, lat: -26, slip: -0.17 },
      { driver: 'ash', s: 980, lat: 26, slip: -0.10 },
    ],
  },
  finish: {
    track: 'ember', camera: { cx: 700, cy: 1010, zoom: 1.6 },
    gaps: [3.0, 5.3, 7.6, 9.9, 12.2], // seconds behind the winner, in order
  },
};

// HUD panel rects in screen pixels. Decor placement must keep these clear.
// Speed sits bottom-left over the sand/sea, the minimap top-right under the
// timer: neither panel ever covers the road.
export const HUD = {
  lap: { x: 16, y: 16, w: 184, h: 94 },
  timer: { x: 1080, y: 16, w: 184, h: 94 },
  speed: { x: 16, y: 645, w: 320, h: 62 },
  minimap: { x: 1090, y: 130, w: 170, h: 114 },
};

// Small deterministic RNG (mulberry32) so staged shots never wobble.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
