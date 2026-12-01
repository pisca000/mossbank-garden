// The screenshot scenes behind ?shot=start|play|harvest|end. Each one
// plays the real rules forward from a fresh world for a fixed number of
// days, steered by a simple autopilot (plant the best seed for the season
// in every empty bed, water everything, harvest what is ripe), so the
// frame is what a real game looks like and the same seed always gives
// the same frame.

import { CROP_ORDER, CROPS, GOAL_COINS } from './config.js';
import { seasonOf, endDay, plantAt, waterAt, harvestAt, isReady, refillCan, pullWeedAt } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

// The best seed to plant on this day: the favourite crop of the season
// the player can afford, falling back to the fastest crop.
function bestCrop(world) {
  const season = seasonOf(world.day);
  const fav = CROP_ORDER.find((k) => CROPS[k].fav === season && world.seeds[k] > 0);
  if (fav) return fav;
  const any = CROP_ORDER.find((k) => world.seeds[k] > 0);
  return any || 'sunpetal';
}

function tendDay(world, opts) {
  // Pull weeds, harvest ripe crops, then plant and water. The final frame
  // of a staged shot skips the harvest, so ripe crops stay visible.
  for (let i = 0; i < world.plots.length; i += 1) {
    if (world.plots[i].weed) pullWeedAt(world, i);
  }
  if (!opts || opts.harvest !== false) {
    for (let i = 0; i < world.plots.length; i += 1) {
      if (isReady(world.plots[i])) harvestAt(world, i);
    }
  }
  for (let i = 0; i < world.plots.length; i += 1) {
    const plot = world.plots[i];
    if (!plot.crop && !plot.weed) {
      world.selectedCrop = bestCrop(world);
      if (world.seeds[world.selectedCrop] > 0) plantAt(world, i);
    }
  }
  for (let i = 0; i < world.plots.length; i += 1) {
    if (world.plots[i].crop) {
      if (world.can < 25) refillCan(world);
      waterAt(world, i);
    }
  }
  // Buy a few seeds for tomorrow with the morning's coins, keeping a
  // reserve so the purse never looks empty in a staged frame.
  for (const kind of CROP_ORDER) {
    if (world.coins >= CROPS[kind].seed + 14 && world.seeds[kind] < 2) {
      world.coins -= CROPS[kind].seed;
      world.seeds[kind] += 1;
    }
  }
}

function playDays(world, days) {
  for (let d = 0; d < days; d += 1) {
    tendDay(world);
    endDay(world);
    if (world.over) break;
  }
  tendDay(world, { harvest: false });
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: Day 1, Spring, fresh sprouts and a full can.
 * play: Day 9, Summer, beds at every stage of growth.
 * harvest: Day 17, Autumn, ripe crops and a full basket.
 * end: Day 28, Winter, the season's end screen over the garden.
 */
export function stageShot(name, world) {
  world.tool = 'water';
  world.selectedCrop = 'sunpetal';
  const finish = (screen) => {
    // A staged frame is a still: floating labels, messages and the pour
    // animation from tending would freeze mid-air, so clear them.
    world.floats.length = 0;
    world.particles.length = 0;
    world.messages.length = 0;
    world.gardener.pour = 0;
    world.can = 100;
    return { screen };
  };
  if (name === 'play') {
    playDays(world, 8);
    return finish(SCREEN_PLAY);
  }
  if (name === 'harvest') {
    playDays(world, 16);
    return finish(SCREEN_PLAY);
  }
  if (name === 'end') {
    playDays(world, 27);
    world.over = true;
    world.won = world.coins >= GOAL_COINS;
    return finish(SCREEN_OVER);
  }
  // start: two mornings of planting and watering, so the cover shows
  // sprouts and leafy crops, a can in hand, the seed shelf and the
  // calendar at once.
  playDays(world, 2);
  return finish(SCREEN_PLAY);
}
