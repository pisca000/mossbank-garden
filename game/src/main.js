// Mossbank Garden — the game loop: fixed-step simulation, canvas
// rendering, and the ?shot= scenes the screenshots are taken from.
// Open game/index.html in a desktop browser; add ?shot=start, ?shot=play,
// ?shot=harvest or ?shot=end for a staged frame, ?seed=N to grow a
// different garden.

import { FIELD, STEP, BEST_KEY, TOOL_WATER, TOOL_PLANT } from './config.js';
import { createWorld, step, endDay, useToolAt, refillCan, buySeed, plotAt, score, isReady, EVENT_OVER, EVENT_WIN } from './world.js';
import { render, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, hitPanel } from './render.js';
import { createInput, poll, consumeEdges } from './input.js';
import { playSound, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function fitCanvas() {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
}
fitCanvas();

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const shotName = params.get('shot');
let world = createWorld(seed);
let screen = SCREEN_TITLE;
let best = 0;
try { best = Number(localStorage.getItem(BEST_KEY) || 0); } catch { best = 0; }

if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  best = score(world);
}

const input = createInput(canvas);
let last = performance.now();
let acc = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const edges = consumeEdges(input);
  if (edges.start) unlockAudio();
  if (screen === SCREEN_TITLE && edges.start && !shotName) screen = SCREEN_PLAY;
  if (screen === SCREEN_OVER && edges.restart) {
    world = createWorld(seed);
    screen = SCREEN_PLAY;
  }
  if (screen === SCREEN_PLAY && !shotName) {
    const ctrl = poll(input, world);
    // Mouse: hover a bed, click a bed, a panel row, the pond or End Day.
    if (input.mouse.inside) {
      world.hoverPlot = plotAt(input.mouse.x, input.mouse.y);
    }
    if (edges.place && input.clickedPoint) {
      const p = input.clickedPoint;
      const hit = hitPanel(p.x, p.y);
      if (hit && hit.type === 'endDay') {
        endDay(world);
      } else if (hit && hit.type === 'buy') {
        buySeed(world, hit.crop);
      } else if (hit && hit.type === 'select') {
        world.selectedCrop = hit.crop;
        world.tool = TOOL_PLANT;
      } else if (hit && hit.type === 'pond') {
        refillCan(world);
      } else if (input.clickedPlot >= 0) {
        const plot = world.plots[input.clickedPlot];
        if (plot && isReady(plot)) {
          const saved = world.tool;
          world.tool = 'harvest';
          useToolAt(world, input.clickedPlot);
          world.tool = saved;
        } else {
          useToolAt(world, input.clickedPlot);
        }
      }
    }
    if (ctrl.endDay && !edges.place) {
      endDay(world);
      ctrl.endDay = false;
    }
    if (ctrl.refill) refillCan(world);
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      const before = world.sounds.length;
      const event = step(world, STEP, ctrl);
      for (let i = before; i < world.sounds.length; i += 1) playSound(world.sounds[i]);
      world.sounds.length = 0;
      if (event === EVENT_OVER || event === EVENT_WIN) {
        screen = SCREEN_OVER;
        const s = score(world);
        if (s > best) {
          best = s;
          try { localStorage.setItem(BEST_KEY, String(s)); } catch { /* private mode */ }
        }
        break;
      }
    }
  }
  render(ctx, world, screen, now / 1000);
  if (status) {
    status.textContent = screen === SCREEN_TITLE
      ? 'Mossbank Garden title screen. Press Enter to begin.'
      : `Day ${world.day}, ${world.coins} coins, score ${score(world)}.`;
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', fitCanvas);
requestAnimationFrame(frame);
