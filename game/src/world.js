// Mossbank Garden — the garden itself: beds, crops, water, soil, weeds,
// bees, the shop and the season's calendar. Pure simulation, no canvas
// here, so the same step runs in the game, in the screenshot stager and
// in a headless check.

import { BEDS, CROPS, CROP_ORDER, SEASONS, SEASON_DAYS, TOTAL_DAYS, CAN, WEED_CHANCE, BEE_BONUS, GOAL_COINS, POND } from './config.js';
import { mulberry32, clamp, range, rangeInt, chance, distance } from './random.js';

export const EVENT_OVER = 1;
export const EVENT_WIN = 2;
export const TOOL_PLANT = 'plant';
export const TOOL_WATER = 'water';
export const TOOL_HARVEST = 'harvest';
export const TOOL_WEED = 'weed';

export function seasonOf(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / SEASON_DAYS));
}

export function seasonName(day) {
  return SEASONS[seasonOf(day)].name;
}

export function dayInSeason(day) {
  return ((day - 1) % SEASON_DAYS) + 1;
}

export function cropDef(kind) {
  return CROPS[kind];
}

// Growth speed for a crop on this day: favourite season grows fastest,
// Winter stops everything but the frost carrot, other seasons are slow.
export function growthRate(kind, day) {
  const def = CROPS[kind];
  const season = seasonOf(day);
  if (season === 3 && kind !== 'carrot') return 0.25;
  if (season === def.fav) return 1.5;
  if (season === 3) return 1.25;
  return 0.8;
}

export function stageOf(plot) {
  if (!plot.crop) return -1;
  const def = CROPS[plot.crop];
  const frac = clamp(plot.growth / def.days, 0, 1);
  if (frac >= 1) return 4;
  if (frac >= 0.8) return 3;
  if (frac >= 0.55) return 2;
  if (frac >= 0.25) return 1;
  return 0;
}

export function isReady(plot) {
  return Boolean(plot.crop) && plot.growth >= CROPS[plot.crop].days;
}

export function plotAt(x, y) {
  const col = Math.floor((x - BEDS.x) / (BEDS.plotW + BEDS.gap));
  const row = Math.floor((y - BEDS.y) / (BEDS.plotH + BEDS.gap));
  if (col < 0 || row < 0 || col >= BEDS.cols || row >= BEDS.rows) return -1;
  const px = BEDS.x + col * (BEDS.plotW + BEDS.gap);
  const py = BEDS.y + row * (BEDS.plotH + BEDS.gap);
  if (x < px || x > px + BEDS.plotW || y < py || y > py + BEDS.plotH) return -1;
  return row * BEDS.cols + col;
}

export function plotRect(index) {
  const col = index % BEDS.cols;
  const row = Math.floor(index / BEDS.cols);
  return {
    x: BEDS.x + col * (BEDS.plotW + BEDS.gap),
    y: BEDS.y + row * (BEDS.plotH + BEDS.gap),
    w: BEDS.plotW,
    h: BEDS.plotH,
  };
}

export function createWorld(seed = 7) {
  const rng = mulberry32(seed);
  const plots = [];
  for (let i = 0; i < BEDS.cols * BEDS.rows; i += 1) {
    plots.push({ crop: null, growth: 0, moisture: 55, weed: false, pollinated: false, wilt: false });
  }
  const world = {
    seed,
    day: 1,
    time: 0,
    coins: 30,
    can: CAN.max,
    weather: 'sunny',
    rainTimer: 6,
    gardener: { x: 480, y: 640, face: 1, moving: false, pour: 0, carry: null },
    plots,
    seeds: { sunpetal: 6, moonbean: 4, tomato: 3, carrot: 3, squash: 2 },
    harvest: { sunpetal: 0, moonbean: 0, tomato: 0, carrot: 0, squash: 0 },
    selectedCrop: 'sunpetal',
    tool: TOOL_PLANT,
    bees: [],
    particles: [],
    floats: [],
    messages: [],
    sounds: [],
    stats: { planted: 0, watered: 0, harvested: 0, weedsPulled: 0, earned: 0, sold: 0 },
    over: false,
    won: false,
    hoverPlot: -1,
  };
  for (let i = 0; i < 3; i += 1) {
    world.bees.push({ x: range(rng, 120, 880), y: range(rng, 140, 520), vx: range(rng, -30, 30), vy: range(rng, -20, 20), target: -1, rest: range(rng, 0, 3) });
  }
  return world;
}

function say(world, text) {
  world.messages.unshift({ text, at: world.time });
  if (world.messages.length > 3) world.messages.length = 3;
}

function floatUp(world, x, y, text, color) {
  world.floats.push({ x, y, text, color: color || '#fff8e0', life: 1.4 });
}

function splash(world, x, y, color) {
  for (let i = 0; i < 10; i += 1) {
    world.particles.push({ x, y, vx: range(Math.random, -60, 60), vy: range(Math.random, -90, -10), life: 0.6, color });
  }
}

// Plant the selected seed in an empty plot. Returns true when it took.
export function plantAt(world, index) {
  const plot = world.plots[index];
  if (!plot || plot.crop || plot.weed) return false;
  const kind = world.selectedCrop;
  if (world.seeds[kind] <= 0) {
    say(world, `No ${CROPS[kind].name} seeds left — buy more in the shop.`);
    return false;
  }
  world.seeds[kind] -= 1;
  plot.crop = kind;
  plot.growth = 0;
  plot.moisture = Math.max(plot.moisture, 40);
  plot.pollinated = false;
  world.stats.planted += 1;
  world.sounds.push('plant');
  const r = plotRect(index);
  splash(world, r.x + r.w / 2, r.y + r.h / 2, '#7ec850');
  floatUp(world, r.x + r.w / 2, r.y + 18, CROPS[kind].name, '#e8ffd0');
  return true;
}

// Water a plot: soil moisture rises, the can empties, growth resumes.
export function waterAt(world, index) {
  const plot = world.plots[index];
  if (!plot || !plot.crop) return false;
  if (world.can < CAN.perWater) {
    say(world, 'The can is empty — refill at the pond (click it, or press R).');
    return false;
  }
  world.can -= CAN.perWater;
  plot.moisture = 100;
  plot.wilt = false;
  world.stats.watered += 1;
  world.gardener.pour = 0.5;
  world.sounds.push('water');
  const r = plotRect(index);
  splash(world, r.x + r.w / 2, r.y + r.h / 2, '#7fb2d9');
  return true;
}

export function refillCan(world) {
  if (world.can >= CAN.max) return false;
  world.can = CAN.max;
  world.sounds.push('refill');
  say(world, 'Can refilled at the pond.');
  return true;
}

export function nearPond(x, y) {
  return ((x - POND.x) / POND.rx) ** 2 + ((y - POND.y) / POND.ry) ** 2 < 1.4;
}

// Harvest a ripe crop: it goes into the harvest basket, coins at sale.
export function harvestAt(world, index) {
  const plot = world.plots[index];
  if (!plot || !isReady(plot)) return false;
  const kind = plot.crop;
  const def = CROPS[kind];
  const season = seasonOf(world.day);
  const bonus = season === def.fav ? Math.round(def.sell / 2) : 0;
  const bee = plot.pollinated ? BEE_BONUS : 0;
  const earned = def.sell + bonus + bee;
  world.harvest[kind] += 1;
  world.coins += earned;
  world.stats.harvested += 1;
  world.stats.earned += earned;
  world.stats.sold += 1;
  world.sounds.push('harvest');
  const r = plotRect(index);
  floatUp(world, r.x + r.w / 2, r.y + 20, `+${earned} coins`, '#ffd23f');
  if (bonus > 0) say(world, `${def.name} sold in its favourite season: +${bonus} bonus.`);
  if (bee > 0) say(world, 'A bee pollinated that one: +2 coins.');
  plot.crop = null;
  plot.growth = 0;
  plot.moisture = 45;
  plot.pollinated = false;
  return true;
}

export function pullWeedAt(world, index) {
  const plot = world.plots[index];
  if (!plot || !plot.weed) return false;
  plot.weed = false;
  world.stats.weedsPulled += 1;
  world.sounds.push('weed');
  const r = plotRect(index);
  floatUp(world, r.x + r.w / 2, r.y + 18, 'Weed pulled', '#c9e8b0');
  return true;
}

export function buySeed(world, kind) {
  const def = CROPS[kind];
  if (world.coins < def.seed) {
    say(world, `Not enough coins for ${def.name} seeds (${def.seed}).`);
    return false;
  }
  world.coins -= def.seed;
  world.seeds[kind] += 1;
  world.sounds.push('buy');
  return true;
}

// One click on a plot, with the tool the player is holding.
export function useToolAt(world, index) {
  if (index < 0) return false;
  const plot = world.plots[index];
  if (plot.weed && world.tool !== TOOL_WEED) {
    pullWeedAt(world, index);
    return true;
  }
  if (world.tool === TOOL_PLANT) return plantAt(world, index);
  if (world.tool === TOOL_WATER) return waterAt(world, index);
  if (world.tool === TOOL_HARVEST) return harvestAt(world, index);
  if (world.tool === TOOL_WEED) return pullWeedAt(world, index);
  return false;
}

// End the day: crops grow where the soil is wet, dry soil wilts them,
// weeds sprout, rain waters everything, and the calendar moves on.
export function endDay(world) {
  if (world.over) return;
  const rng = mulberry32(world.seed * 1000 + world.day * 17 + 5);
  let grown = 0;
  let wilted = 0;
  for (const plot of world.plots) {
    if (!plot.crop) {
      plot.moisture = Math.max(0, plot.moisture - 15);
      continue;
    }
    const rate = growthRate(plot.crop, world.day);
    const wet = plot.moisture >= 30;
    if (wet) {
      plot.growth += rate;
      grown += 1;
    } else {
      plot.wilt = true;
      wilted += 1;
    }
    plot.moisture = Math.max(0, plot.moisture - 45);
    if (world.weather === 'rain') plot.moisture = 100;
  }
  // Weeds sprout overnight in empty or neglected plots.
  for (const plot of world.plots) {
    if (!plot.crop && !plot.weed && chance(rng, WEED_CHANCE)) plot.weed = true;
    if (plot.crop && plot.moisture < 20 && chance(rng, WEED_CHANCE * 0.6)) plot.weed = true;
  }
  world.day += 1;
  world.weather = chance(rng, 0.25) ? 'rain' : 'sunny';
  if (world.weather === 'rain') {
    for (const plot of world.plots) plot.moisture = 100;
    say(world, 'Rain overnight — every bed is watered.');
  }
  if (grown > 0) say(world, `${grown} crop${grown === 1 ? '' : 's'} grew overnight.`);
  if (wilted > 0) say(world, `${wilted} crop${wilted === 1 ? '' : 's'} wilted in dry soil — water them.`);
  if (world.day > TOTAL_DAYS) {
    world.over = true;
    world.won = world.coins >= GOAL_COINS;
  }
  world.sounds.push('day');
}

export function score(world) {
  const harvested = Object.values(world.harvest).reduce((a, b) => a + b, 0);
  return world.coins + harvested * 3 + world.stats.planted;
}

// Real-time step: gardener movement, bees, particles and floating text.
// Growth itself happens at endDay, so a day is a clean, readable beat.
export function step(world, dt, ctrl) {
  world.time += dt;
  const speed = 260;
  let mx = 0;
  let my = 0;
  if (ctrl.left) mx -= 1;
  if (ctrl.right) mx += 1;
  if (ctrl.up) my -= 1;
  if (ctrl.down) my += 1;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    world.gardener.x = clamp(world.gardener.x + (mx / len) * speed * dt, 60, 1220);
    world.gardener.y = clamp(world.gardener.y + (my / len) * speed * dt, 560, 690);
    world.gardener.face = mx !== 0 ? Math.sign(mx) : world.gardener.face;
    world.gardener.moving = true;
  } else {
    world.gardener.moving = false;
  }
  if (world.gardener.pour > 0) world.gardener.pour = Math.max(0, world.gardener.pour - dt);
  if (ctrl.refill) refillCan(world);
  // Bees drift between beds and pollinate a ready-ish crop now and then.
  for (const bee of world.bees) {
    bee.rest -= dt;
    if (bee.rest <= 0) {
      const ready = world.plots.map((p, i) => ({ p, i })).filter(({ p }) => p.crop && !p.pollinated && p.growth > 0.5);
      if (ready.length > 0) {
        const pick = ready[rangeInt(mulberry32(Math.floor(world.time * 10) + bee.x), 0, ready.length - 1)];
        bee.target = pick.i;
      } else {
        bee.target = -1;
      }
      bee.rest = range(Math.random, 2, 5);
    }
    if (bee.target >= 0) {
      const r = plotRect(bee.target);
      const tx = r.x + r.w / 2;
      const ty = r.y + r.h / 2;
      const d = distance(bee.x, bee.y, tx, ty);
      if (d < 12) {
        world.plots[bee.target].pollinated = true;
        bee.target = -1;
        bee.rest = 3;
      } else {
        bee.x += ((tx - bee.x) / d) * 70 * dt;
        bee.y += ((ty - bee.y) / d) * 70 * dt;
      }
    } else {
      bee.x += bee.vx * dt;
      bee.y += bee.vy * dt;
      if (bee.x < 80 || bee.x > 900) bee.vx *= -1;
      if (bee.y < 120 || bee.y > 540) bee.vy *= -1;
    }
  }
  for (const particle of world.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 220 * dt;
    particle.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const f of world.floats) {
    f.y -= 28 * dt;
    f.life -= dt;
  }
  world.floats = world.floats.filter((f) => f.life > 0);
  return world.over ? (world.won ? EVENT_WIN : EVENT_OVER) : 0;
}

export function seedTotal(world) {
  return CROP_ORDER.reduce((sum, k) => sum + world.seeds[k], 0);
}

export function harvestTotal(world) {
  return CROP_ORDER.reduce((sum, k) => sum + world.harvest[k], 0);
}
