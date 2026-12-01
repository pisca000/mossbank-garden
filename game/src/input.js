// Mossbank Garden — keyboard and mouse. Click a bed to use the tool in
// hand, click the seed shelf or shop to choose a crop, press 1–5 for a
// seed, Q for the watering can, H to harvest, E to end the day.

import { CROP_ORDER, TOOL_WATER, TOOL_PLANT, TOOL_HARVEST } from './config.js';
import { plotAt } from './world.js';

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    mouse: { x: 0, y: 0, inside: false },
    clickedPlot: -1,
    clickedPoint: null,
    edges: { start: false, restart: false, endDay: false, refill: false, place: false },
    keys,
  };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(event);
    state.mouse.x = p.x;
    state.mouse.y = p.y;
    state.mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => {
    state.mouse.inside = false;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = canvasPoint(event);
    state.clickedPoint = p;
    state.clickedPlot = plotAt(p.x, p.y);
    state.edges.place = true;
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    if (event.key === 'Enter' || event.key === ' ') state.edges.start = true;
    if (event.key.toLowerCase() === 'r') state.edges.restart = true;
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
  });
  return state;
}

// Keys held down this frame, as movement and tool choices.
export function poll(input, world) {
  const keys = input.keys;
  const ctrl = {
    left: keys.has('a') || keys.has('arrowleft'),
    right: keys.has('d') || keys.has('arrowright'),
    up: keys.has('w') || keys.has('arrowup'),
    down: keys.has('s') || keys.has('arrowdown'),
    refill: false,
    endDay: false,
  };
  // Number keys pick a seed; Q takes the watering can, H harvests.
  for (let i = 0; i < CROP_ORDER.length; i += 1) {
    if (keys.has(String(i + 1))) {
      world.selectedCrop = CROP_ORDER[i];
      world.tool = TOOL_PLANT;
    }
  }
  if (keys.has('q')) world.tool = TOOL_WATER;
  if (keys.has('h')) world.tool = TOOL_HARVEST;
  // E and R fire once per press, not once per frame while held.
  if (keys.has('e')) { ctrl.endDay = true; keys.delete('e'); }
  if (keys.has('r')) { ctrl.refill = true; keys.delete('r'); }
  return ctrl;
}

export function consumeEdges(input) {
  const edges = { ...input.edges };
  input.edges.start = false;
  input.edges.restart = false;
  input.edges.endDay = false;
  input.edges.refill = false;
  input.edges.place = false;
  input.clickedPlot = -1;
  input.clickedPoint = null;
  return edges;
}
