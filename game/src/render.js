// Mossbank Garden — every pixel the player sees: the beds and their crops
// at every stage, the gardener with a watering can in hand, the pond, the
// bees, and a HUD that keeps the seed and harvest inventory and the
// season's calendar on screen at all times.

import { FIELD, BEDS, CROPS, CROP_ORDER, SEASONS, SEASON_DAYS, TOTAL_DAYS, CAN, GOAL_COINS, POND, PALETTE, FONT } from './config.js';
import { seasonOf, dayInSeason, stageOf, isReady, plotRect, plotAt, harvestTotal, seedTotal } from './world.js';
import { clamp } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

// Right-hand panel geometry, shared with the click handling in main.js.
export const PANEL = { x: 906, y: 96, w: 338, h: 446 };
export const END_DAY = { x: 906, y: 566, w: 338, h: 52 };
export const SEED_ROW_H = 38;

export function seedRowRect(i) {
  return { x: PANEL.x + 10, y: PANEL.y + 52 + i * SEED_ROW_H, w: PANEL.w - 20, h: 34 };
}

export function buyRect(i) {
  const r = seedRowRect(i);
  return { x: r.x + r.w - 44, y: r.y + 4, w: 40, h: 26 };
}

// What a click at (x, y) means in the panel, or null for the beds.
export function hitPanel(x, y) {
  if (x >= END_DAY.x && x <= END_DAY.x + END_DAY.w && y >= END_DAY.y && y <= END_DAY.y + END_DAY.h) {
    return { type: 'endDay' };
  }
  for (let i = 0; i < CROP_ORDER.length; i += 1) {
    const buy = buyRect(i);
    if (x >= buy.x && x <= buy.x + buy.w && y >= buy.y && y <= buy.y + buy.h) {
      return { type: 'buy', crop: CROP_ORDER[i] };
    }
    const row = seedRowRect(i);
    if (x >= row.x && x <= row.x + row.w && y >= row.y && y <= row.y + row.h) {
      return { type: 'select', crop: CROP_ORDER[i] };
    }
  }
  if (x >= POND.x - POND.rx && x <= POND.x + POND.rx && y >= POND.y - POND.ry && y <= POND.y + POND.ry) {
    return { type: 'pond' };
  }
  return null;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || PALETTE.panel;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.fillStyle = color;
  ctx.font = `${weight || ''} ${size}px ${FONT}`.trim();
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawLeaf(ctx, x, y, size, color, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -size / 2, size / 3, size / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrop(ctx, plot, rect, time) {
  const cx = rect.x + rect.w / 2;
  const base = rect.y + rect.h - 14;
  const stage = stageOf(plot);
  if (stage < 0) return;
  const def = CROPS[plot.crop];
  const sway = Math.sin(time * 1.6 + rect.x) * 2;
  if (stage === 0) {
    ctx.fillStyle = '#e8dcc8';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.arc(cx + i * 10, base - 4, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  // Stem.
  ctx.strokeStyle = def.leaf;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, base);
  ctx.quadraticCurveTo(cx + sway, base - 26, cx + sway, base - 42);
  ctx.stroke();
  if (stage === 1) {
    drawLeaf(ctx, cx - 8, base - 18, 16, def.leaf, -0.7);
    drawLeaf(ctx, cx + 8, base - 18, 16, def.leaf, 0.7);
    return;
  }
  // Leafy bush.
  for (const [dx, dy, s] of [[-16, -22, 22], [14, -26, 24], [0, -36, 26], [-8, -14, 18], [10, -14, 18]]) {
    drawLeaf(ctx, cx + dx, base + dy, s, def.leaf, dx * 0.04);
  }
  if (stage === 2) return;
  // Buds, then fruit.
  const fruit = stage === 4;
  const spots = fruit
    ? [[-14, -30], [10, -36], [0, -22], [-4, -42]]
    : [[-8, -34], [8, -30]];
  for (const [dx, dy] of spots) {
    ctx.fillStyle = fruit ? def.color : '#f7f0da';
    ctx.beginPath();
    ctx.arc(cx + dx + sway * 0.4, base + dy, fruit ? 8 : 5, 0, Math.PI * 2);
    ctx.fill();
    if (fruit) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(cx + dx + sway * 0.4 - 2, base + dy - 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (fruit && plot.crop === 'moonbean') {
    // Moonbeans climb a little cane.
    ctx.strokeStyle = '#8a6b46';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + 18, base);
    ctx.lineTo(cx + 14, base - 52);
    ctx.stroke();
  }
  if (fruit && plot.crop === 'carrot') {
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.moveTo(cx - 6, base - 2);
    ctx.lineTo(cx + 6, base - 2);
    ctx.lineTo(cx, base + 10);
    ctx.closePath();
    ctx.fill();
  }
}

function drawWeed(ctx, rect, time) {
  const cx = rect.x + 22;
  const base = rect.y + rect.h - 12;
  ctx.strokeStyle = PALETTE.weed;
  ctx.lineWidth = 3;
  for (const [dx, h] of [[-6, 26], [0, 34], [6, 24]]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx, base);
    ctx.quadraticCurveTo(cx + dx + Math.sin(time + dx) * 3, base - h / 2, cx + dx, base - h);
    ctx.stroke();
  }
  text(ctx, 'weed!', rect.x + 14, rect.y + 16, 12, '#e8ffd0', 'left', 'bold');
}

function drawGardener(ctx, world, time) {
  const g = world.gardener;
  const bob = g.moving ? Math.sin(time * 12) * 2 : Math.sin(time * 2) * 1;
  ctx.save();
  ctx.translate(g.x, g.y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 18, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body and head.
  ctx.fillStyle = PALETTE.gardenerShirt;
  ctx.beginPath();
  ctx.moveTo(-13, 16);
  ctx.quadraticCurveTo(-16, -4, 0, -8);
  ctx.quadraticCurveTo(16, -4, 13, 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.gardenerSkin;
  ctx.beginPath();
  ctx.arc(0, -14, 10, 0, Math.PI * 2);
  ctx.fill();
  // Straw hat.
  ctx.fillStyle = PALETTE.gardenerHat;
  ctx.beginPath();
  ctx.ellipse(0, -20, 17, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -22, 9, Math.PI, 0);
  ctx.fill();
  // The watering can, always in hand.
  const pour = g.pour > 0;
  ctx.save();
  ctx.translate(g.face * 18, 4);
  ctx.rotate(pour ? -0.5 * g.face : 0.15 * g.face);
  ctx.fillStyle = PALETTE.can;
  roundRect(ctx, -10, -8, 20, 16, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.canDark;
  ctx.fillRect(-12, -4, 4, 8);
  ctx.strokeStyle = PALETTE.canDark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(10, -4);
  ctx.lineTo(20, -10);
  ctx.stroke();
  ctx.fillStyle = '#cfe8f7';
  ctx.beginPath();
  ctx.arc(21, -11, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (pour) {
    ctx.fillStyle = '#9ecfec';
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.arc(g.face * 34, 18 + i * 9 + Math.sin(time * 9 + i) * 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawCalendar(ctx, world) {
  const x0 = 330;
  const y0 = 18;
  const cell = 21;
  const gap = 3;
  text(ctx, 'SEASON', x0, 10, 10, PALETTE.hudMuted, 'left', 'bold');
  for (let d = 1; d <= TOTAL_DAYS; d += 1) {
    const s = seasonOf(d);
    const x = x0 + (d - 1) * (cell + gap);
    const y = y0 + 8;
    ctx.fillStyle = d === world.day ? '#ffffff' : SEASONS[s].color;
    roundRect(ctx, x, y, cell, cell, 5);
    ctx.fill();
    if (d === world.day) {
      ctx.strokeStyle = '#2c2417';
      ctx.lineWidth = 2;
      roundRect(ctx, x, y, cell, cell, 5);
      ctx.stroke();
    }
    text(ctx, String(d), x + cell / 2, y + cell / 2 + 1, 11, d === world.day ? '#2c2417' : '#2c2417', 'center', 'bold');
  }
  text(ctx, `Day ${world.day} of ${TOTAL_DAYS} · ${SEASONS[seasonOf(world.day)].name} ${dayInSeason(world.day)}/${SEASON_DAYS}`, x0, y0 + 56, 12, PALETTE.hudText, 'left', 'bold');
}

function drawPanel(ctx, world) {
  panel(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h);
  text(ctx, 'SEEDS & SHOP — click a row to plant it, + to buy', PANEL.x + 14, PANEL.y + 18, 12, PALETTE.hudText, 'left', 'bold');
  for (let i = 0; i < CROP_ORDER.length; i += 1) {
    const kind = CROP_ORDER[i];
    const def = CROPS[kind];
    const row = seedRowRect(i);
    const selected = world.selectedCrop === kind;
    if (selected) {
      ctx.fillStyle = 'rgba(255,210,63,0.22)';
      roundRect(ctx, row.x, row.y, row.w, row.h, 8);
      ctx.fill();
    }
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(row.x + 12, row.y + 17, 7, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, def.name, row.x + 26, row.y + 12, 13, PALETTE.hudText, 'left', 'bold');
    text(ctx, `${def.days}d · sells ${def.sell} · ${SEASONS[def.fav].name} ★`, row.x + 26, row.y + 26, 11, PALETTE.hudMuted, 'left');
    text(ctx, `×${world.seeds[kind]}`, row.x + row.w - 58, row.y + 17, 14, '#ffffff', 'right', 'bold');
    const buy = buyRect(i);
    ctx.fillStyle = world.coins >= def.seed ? '#ffd23f' : '#8a8578';
    roundRect(ctx, buy.x, buy.y, buy.w, buy.h, 6);
    ctx.fill();
    text(ctx, `+${def.seed}c`, buy.x + buy.w / 2, buy.y + 14, 11, '#2c2417', 'center', 'bold');
  }
  const hy = PANEL.y + 52 + CROP_ORDER.length * SEED_ROW_H + 8;
  text(ctx, 'HARVEST BASKET', PANEL.x + 14, hy, 12, PALETTE.hudText, 'left', 'bold');
  let hx = PANEL.x + 14;
  for (const kind of CROP_ORDER) {
    const def = CROPS[kind];
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(hx + 7, hy + 20, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `×${world.harvest[kind]}`, hx + 16, hy + 20, 12, PALETTE.hudText, 'left', 'bold');
    hx += 62;
  }
  text(ctx, `Harvested: ${harvestTotal(world)} · Planted: ${world.stats.planted}`, PANEL.x + 14, hy + 40, 12, PALETTE.hudMuted, 'left');
  // Watering can gauge.
  const gy = hy + 62;
  text(ctx, 'WATERING CAN', PANEL.x + 14, gy, 12, PALETTE.hudText, 'left', 'bold');
  text(ctx, `${Math.round(world.can)} / ${CAN.max} — refill at the pond (R)`, PANEL.x + 150, gy, 11, PALETTE.hudMuted, 'left');
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, PANEL.x + 14, gy + 12, PANEL.w - 28, 14, 7);
  ctx.fill();
  ctx.fillStyle = PALETTE.water;
  roundRect(ctx, PANEL.x + 16, gy + 14, Math.max(0, (PANEL.w - 32) * clamp(world.can / CAN.max, 0, 1)), 10, 5);
  ctx.fill();
  const ty = gy + 40;
  text(ctx, `Tool: ${world.tool === 'plant' ? `Plant ${CROPS[world.selectedCrop].name}` : world.tool === 'water' ? 'Watering can' : world.tool === 'harvest' ? 'Harvest' : 'Weed puller'}`, PANEL.x + 14, ty, 12, '#ffd23f', 'left', 'bold');
  text(ctx, '1–5 seeds · Q water · H harvest · E end day', PANEL.x + 14, ty + 18, 11, PALETTE.hudMuted, 'left');
}

export function render(ctx, world, screen, time) {
  const season = SEASONS[seasonOf(world.day)];
  // Sky and grass, tinted by the season.
  ctx.fillStyle = season.sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 84, FIELD.width, FIELD.height - 84);
  ctx.fillStyle = PALETTE.grassDark;
  for (let i = 0; i < 40; i += 1) {
    const x = ((i * 137) % 1240) + 20;
    const y = 100 + ((i * 89) % 560);
    ctx.beginPath();
    ctx.ellipse(x, y, 26, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (seasonOf(world.day) === 3) {
    ctx.fillStyle = 'rgba(238,246,251,0.5)';
    ctx.fillRect(0, 84, FIELD.width, FIELD.height - 84);
  }
  ctx.fillStyle = season.tint;
  ctx.fillRect(0, 84, FIELD.width, FIELD.height - 84);

  // Top bar.
  panel(ctx, 0, 0, FIELD.width, 84, 'rgba(20,28,20,0.88)');
  text(ctx, 'MOSSBANK GARDEN', 20, 26, 24, '#f7f0da', 'left', 'bold');
  text(ctx, `Goal: ${GOAL_COINS} coins by Day ${TOTAL_DAYS}`, 20, 52, 13, PALETTE.hudMuted, 'left');
  text(ctx, `🪙 ${world.coins}`, 20, 70, 15, PALETTE.coin, 'left', 'bold');
  drawCalendar(ctx, world);
  text(ctx, world.weather === 'rain' ? '☂ Rain — beds watered' : '☀ Sunny', 1120, 30, 14, PALETTE.hudText, 'left', 'bold');
  text(ctx, `Seeds ${seedTotal(world)} · Harvest ${harvestTotal(world)}`, 1120, 54, 12, PALETTE.hudMuted, 'left');

  // Beds.
  for (let i = 0; i < world.plots.length; i += 1) {
    const plot = world.plots[i];
    const rect = plotRect(i);
    ctx.fillStyle = PALETTE.bedWood;
    roundRect(ctx, rect.x - 4, rect.y - 4, rect.w + 8, rect.h + 8, 8);
    ctx.fill();
    ctx.fillStyle = plot.moisture >= 30 ? PALETTE.soilWet : PALETTE.soil;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 6);
    ctx.fill();
    // Soil rows.
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    for (let r = 1; r < 3; r += 1) {
      ctx.beginPath();
      ctx.moveTo(rect.x + 8, rect.y + (rect.h / 3) * r);
      ctx.lineTo(rect.x + rect.w - 8, rect.y + (rect.h / 3) * r);
      ctx.stroke();
    }
    if (isReady(plot)) {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 3;
      roundRect(ctx, rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4, 6);
      ctx.stroke();
      text(ctx, 'READY', rect.x + rect.w - 8, rect.y + 14, 11, '#ffd23f', 'right', 'bold');
    }
    if (plot.wilt) text(ctx, 'THIRSTY', rect.x + 8, rect.y + 14, 11, '#ff9a7a', 'left', 'bold');
    if (plot.pollinated) text(ctx, '🐝', rect.x + rect.w - 10, rect.y + rect.h - 12, 13, '#ffd23f', 'right');
    drawCrop(ctx, plot, rect, time);
    if (plot.weed) drawWeed(ctx, rect, time);
    if (plot.crop && !isReady(plot)) {
      const def = CROPS[plot.crop];
      const frac = clamp(plot.growth / def.days, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      roundRect(ctx, rect.x + 8, rect.y + rect.h - 12, rect.w - 16, 5, 2);
      ctx.fill();
      ctx.fillStyle = '#7ec850';
      roundRect(ctx, rect.x + 8, rect.y + rect.h - 12, (rect.w - 16) * frac, 5, 2);
      ctx.fill();
    }
  }
  // Hover highlight and the tool's name at the cursor.
  if (world.hoverPlot >= 0 && screen === SCREEN_PLAY) {
    const rect = plotRect(world.hoverPlot);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    roundRect(ctx, rect.x - 2, rect.y - 2, rect.w + 4, rect.h + 4, 8);
    ctx.stroke();
  }

  drawPanel(ctx, world);

  // End Day button.
  ctx.fillStyle = '#ffd23f';
  roundRect(ctx, END_DAY.x, END_DAY.y, END_DAY.w, END_DAY.h, 12);
  ctx.fill();
  text(ctx, `END DAY ${world.day}  →  Day ${Math.min(world.day + 1, TOTAL_DAYS)}  (E)`, END_DAY.x + END_DAY.w / 2, END_DAY.y + 27, 17, '#2c2417', 'center', 'bold');

  // Pond, bottom right, where the can refills.
  ctx.fillStyle = PALETTE.waterDeep;
  ctx.beginPath();
  ctx.ellipse(POND.x, POND.y, POND.rx, POND.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.water;
  ctx.beginPath();
  ctx.ellipse(POND.x, POND.y - 4, POND.rx - 12, POND.ry - 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(POND.x - 24, POND.y - 14, 26, 7, -0.3, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'POND — click to refill can', POND.x, POND.y + POND.ry + 13, 12, '#eaf6ff', 'center', 'bold');

  // Bees.
  for (const bee of world.bees) {
    ctx.fillStyle = PALETTE.bee;
    ctx.beginPath();
    ctx.ellipse(bee.x, bee.y + Math.sin(time * 10 + bee.x) * 2, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c2417';
    ctx.fillRect(bee.x - 1, bee.y - 4, 2, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.ellipse(bee.x - 3, bee.y - 6, 4, 2.5, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Particles and floating text.
  for (const p of world.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = clamp(p.life * 1.6, 0, 1);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of world.floats) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    text(ctx, f.text, f.x, f.y, 15, f.color, 'center', 'bold');
  }
  ctx.globalAlpha = 1;

  // The gardener, walking the strip below the beds, can in hand.
  drawGardener(ctx, world, time);

  // Hints and messages.
  text(ctx, 'Click a bed to plant / water / harvest · click a weed to pull it · WASD to walk', 36, 692, 13, '#f7f0da', 'left');
  let my = 640;
  for (const m of world.messages.slice(0, 2)) {
    text(ctx, m.text, 36, my, 13, '#fff8e0', 'left');
    my += 18;
  }
  // Mouse label.
  if (world.hoverPlot >= 0 && screen === SCREEN_PLAY) {
    const plot = world.plots[world.hoverPlot];
    const label = !plot.crop ? `Empty bed — plant ${CROPS[world.selectedCrop].name}` : isReady(plot) ? `${CROPS[plot.crop].name} is ready — click to harvest` : `${CROPS[plot.crop].name} · ${Math.round((plot.growth / CROPS[plot.crop].days) * 100)}% grown · soil ${Math.round(plot.moisture)}%`;
    text(ctx, label, 36, 668, 13, '#ffd23f', 'left', 'bold');
  }

  if (screen === SCREEN_TITLE) {
    ctx.fillStyle = 'rgba(12,20,12,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(ctx, 290, 150, 700, 400, PALETTE.panelLight);
    text(ctx, 'MOSSBANK GARDEN', 640, 200, 40, '#2c5d33', 'center', 'bold');
    text(ctx, 'A garden game in four seasons', 640, 238, 18, '#5d6b52', 'center');
    text(ctx, 'Plant seeds in the beds, water them with your can, pull the weeds,', 640, 292, 16, PALETTE.ink, 'center');
    text(ctx, 'and harvest in the crop’s favourite season for a bonus. Bees help.', 640, 318, 16, PALETTE.ink, 'center');
    text(ctx, `Earn ${GOAL_COINS} coins by the end of Day ${TOTAL_DAYS} to win the season.`, 640, 344, 16, PALETTE.ink, 'center');
    text(ctx, 'Click a bed to plant · Q water · H harvest · E end the day', 640, 386, 15, '#2c5d33', 'center', 'bold');
    text(ctx, 'Press Enter or click to begin', 640, 440, 18, '#b3541e', 'center', 'bold');
    text(ctx, 'Beds · watering can · seeds & harvest · season calendar — all on screen', 640, 500, 13, '#5d6b52', 'center');
  }

  if (screen === SCREEN_OVER) {
    ctx.fillStyle = 'rgba(12,20,12,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(ctx, 340, 170, 600, 360, PALETTE.panelLight);
    text(ctx, world.won ? 'A BOUNTIFUL SEASON!' : 'THE SEASON ENDS', 640, 220, 34, world.won ? '#2c5d33' : '#8a4a2b', 'center', 'bold');
    text(ctx, world.won ? `You earned ${world.coins} coins — past the ${GOAL_COINS}-coin goal.` : `You earned ${world.coins} coins — the goal was ${GOAL_COINS}.`, 640, 268, 17, PALETTE.ink, 'center');
    text(ctx, `Harvested ${harvestTotal(world)} crops · planted ${world.stats.planted} · watered ${world.stats.watered} times`, 640, 306, 16, PALETTE.ink, 'center');
    text(ctx, `Weeds pulled ${world.stats.weedsPulled} · best score ${Math.max(score(world), 0)}`, 640, 334, 16, PALETTE.ink, 'center');
    text(ctx, 'Press R to plant a new season', 640, 400, 17, '#b3541e', 'center', 'bold');
    text(ctx, 'Mossbank Garden — an original game, grown from seed', 640, 470, 13, '#5d6b52', 'center');
  }
}

function score(world) {
  const harvested = Object.values(world.harvest).reduce((a, b) => a + b, 0);
  return world.coins + harvested * 3 + world.stats.planted;
}
