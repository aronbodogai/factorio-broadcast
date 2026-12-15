// The factory the dashboard shows when no server answers.
//
// It is a fixed example, not a recording. One set of steady rates describes a
// small base making 90 science packs a minute, worked out from the 2.0 recipes
// so the two panels agree with each other, and a seeded generator puts the
// wobble on top. Same numbers on every load; nothing here reads the clock.
//
// The shapes are the sidecar's own (see `latest` and `history` in
// sidecar/src/index.ts), so the page draws this through the ordinary render
// path and has no second one to keep in step.

const SAMPLES = 300;
const SURFACE = 'nauvis';

// Per minute. Made slightly exceeds used where a base would be filling a belt.
const ITEMS = {
  produced: {
    'iron-ore': 1790, 'iron-plate': 1780, 'copper-cable': 1640, 'copper-ore': 925,
    'copper-plate': 915, coal: 745, 'electronic-circuit': 368, 'iron-gear-wheel': 322,
    'plastic-bar': 276, pipe: 184, 'advanced-circuit': 138, 'steel-plate': 93,
    'engine-unit': 91, 'transport-belt': 91, inserter: 91, 'automation-science-pack': 91,
    'logistic-science-pack': 91, 'chemical-science-pack': 90.6, sulfur: 46,
  },
  consumed: {
    'iron-ore': 1780, 'iron-plate': 1755, 'copper-cable': 1620, 'copper-ore': 915,
    'copper-plate': 900, coal: 735, 'electronic-circuit': 360, 'iron-gear-wheel': 315,
    'plastic-bar': 270, pipe: 180, 'advanced-circuit': 135, 'steel-plate': 90,
    'engine-unit': 90, 'transport-belt': 90, inserter: 90, 'automation-science-pack': 90,
    'logistic-science-pack': 90, 'chemical-science-pack': 90, sulfur: 45,
  },
};

const FLUIDS = {
  produced: { steam: 80000, water: 8680, 'crude-oil': 7560, 'petroleum-gas': 3400 },
  consumed: { steam: 80000, water: 8675, 'crude-oil': 7500, 'petroleum-gas': 3375 },
};

// Watts. The consumers add up to what the producers supply. The graphs take
// joules per tick, as the game does, so the lines are drawn at a sixtieth.
const POWER = {
  produced: { 'steam-engine': 40.0e6, 'solar-panel': 6.4e6 },
  consumed: {
    'electric-furnace': 17.2e6, 'assembling-machine-2': 11.6e6, 'electric-mining-drill': 9.3e6,
    lab: 3.1e6, 'chemical-plant': 2.6e6, roboport: 1.7e6, 'oil-refinery': 0.9e6,
  },
};

// Longer windows average more away, so their lines are calmer; the two longest
// also reach back to when the base was smaller.
const WINDOWS = {
  '1m':  { wobble: 0.05,  start: 1 },
  '10m': { wobble: 0.035, start: 0.97 },
  '1h':  { wobble: 0.025, start: 0.82 },
  '10h': { wobble: 0.02,  start: 0.25 },
};

// What an hour-by-hour history of this base would have added up to, in minutes
// of running at today's rates.
const LIFETIME_MINUTES = 1260;

/** mulberry32, seeded from the series name so each line wobbles on its own. */
function generator(key) {
  let seed = 2166136261;
  for (const char of key) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function series(key, level, { wobble, start }) {
  const random = generator(key);
  const phase = random() * Math.PI * 2;
  const period = 18 + random() * 26;
  let drift = 0;
  return Array.from({ length: SAMPLES }, (_, i) => {
    drift = drift * 0.9 + (random() - 0.5) * wobble;
    const growth = start + (1 - start) * Math.min(1, (i / SAMPLES) * 1.25);
    const value = level * growth * (1 + Math.sin(i / period + phase) * wobble * 0.6 + drift);
    return Math.round(Math.max(0, value) * 100) / 100;
  });
}

const JOULES_PER_TICK = 1 / 60;

const mapValues = (object, fn) =>
  Object.fromEntries(Object.entries(object).map(([key, value]) => [key, fn(value, key)]));

const average = (values) =>
  Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100;

const draw = (kind, window, sides, unit = 1) =>
  mapValues(sides, (levels, side) =>
    mapValues(levels, (level, name) => series(`${kind}|${window}|${side}|${name}`, level * unit, WINDOWS[window])));

const total = (levels) => Object.values(levels).reduce((a, b) => a + b, 0);

const history = { [SURFACE]: {} };
const items = {};
const fluids = {};

for (const window of Object.keys(WINDOWS)) {
  const drawn = {
    items: draw('items', window, ITEMS),
    fluids: draw('fluids', window, FLUIDS),
    power: { 1: draw('power', window, POWER, JOULES_PER_TICK) },
  };
  history[SURFACE][window] = drawn;
  // The listed rate is the mean of the line above it, as it is in game.
  items[window] = mapValues(drawn.items, (side) => mapValues(side, average));
  fluids[window] = mapValues(drawn.fluids, (side) => mapValues(side, average));
}

const lifetime = (sides) =>
  mapValues(sides, (levels) => mapValues(levels, (level) => Math.round(level * LIFETIME_MINUTES)));
items.all = lifetime(ITEMS);
fluids.all = lifetime(FLUIDS);

const snapshot = {
  tick: 9_072_000,
  receivedAt: 0,
  ups: 60,
  meta: {
    modVersion: 'sample',
    speed: 1,
    paused: false,
    research: {
      name: 'advanced-material-processing-2',
      progress: 64,
      ingredients: ['automation', 'logistic', 'chemical']
        .map((pack) => ({ name: `${pack}-science-pack`, amount: 1 })),
    },
    rockets: 0,
    evolution: 41.2,
    playersOnline: 2,
    players: [{ name: 'Engineer 1' }, { name: 'Engineer 2' }],
    surfaceNames: [SURFACE],
    mods: {},
    server: null,
    windows: [...Object.keys(WINDOWS), 'all'],
    baseWindow: '1m',
  },
  surfaces: {
    [SURFACE]: {
      name: SURFACE,
      platform: false,
      pollution: 18400,
      items,
      fluids,
      power: [{
        id: 1,
        noStats: false,
        producedW: total(POWER.produced),
        consumedW: total(POWER.consumed),
        satisfaction: 100,
        producersW: POWER.produced,
        consumersW: POWER.consumed,
      }],
      logistics: [{
        id: 1,
        cells: 14,
        bots_all: 420,
        bots_idle: 305,
        construction_all: 80,
        construction_idle: 80,
        contents: {
          'iron-plate': 18400, 'copper-plate': 12100, 'steel-plate': 3200, 'electronic-circuit': 6400,
          'advanced-circuit': 1150, 'iron-gear-wheel': 2900, 'transport-belt': 1800, inserter: 640,
          pipe: 900, 'stone-brick': 2400,
        },
      }],
    },
  },
};

export { history, snapshot };
