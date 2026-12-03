// The living valley: chimney smoke and locomotive steam, townsfolk strolling the city streets,
// and customers walking between towns and the stations that serve them. Walkers are a pure
// function of time, so they cost no state; smoke is emitted into the shared effects pool.
import { CARGO, TILE } from './config.js';
import { puff } from './fx.js';
import { hash2 } from './random.js';
import { smokeVents, vehiclePose } from './sprites.js';

const SHIRTS = ['#e0527a', '#2f7fd6', '#f2a62e', '#7a5ad6', '#1f9d6b', '#e0533d'];
/** Street rows and columns of the city art, in pixels from its top-left corner. */
const STREET_ROWS = [35, 66];
const STREET_COLS = [29.5, 81.5];

function person(ctx, x, y, color, step) {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(x - 2, y + 3, 5, 2);
  ctx.fillStyle = color;
  ctx.fillRect(x - 1.8, y - 2, 3.6, 5);
  ctx.fillStyle = '#3a3040';
  ctx.fillRect(x - 1.6 + Math.sin(step) * 0.8, y + 3, 1.2, 2);
  ctx.fillRect(x + 0.4 - Math.sin(step) * 0.8, y + 3, 1.2, 2);
  ctx.fillStyle = '#ffd9b8';
  ctx.beginPath();
  ctx.arc(x, y - 3.8, 2, 0, Math.PI * 2);
  ctx.fill();
}

function strollers(ctx, city, t) {
  const ox = city.x * TILE;
  const oy = city.y * TILE;
  const count = Math.min(26, 12 + Math.floor(city.growth * 2));
  for (let k = 0; k < count; k += 1) {
    const h = hash2(k, 3, city.id);
    const along = (t * (0.03 + h * 0.04) + hash2(k, 5, 11)) % 1;
    const back = along < 0.5 ? along * 2 : 2 - along * 2;
    const vertical = k % 4 === 3;
    const x = vertical ? ox + STREET_COLS[k % 2] : ox + 6 + back * (city.w * TILE - 12);
    const y = vertical ? oy + 6 + back * (city.h * TILE - 12) : oy + STREET_ROWS[k % 2] + (k % 3) - 1;
    person(ctx, x, y, SHIRTS[k % SHIRTS.length], t * 8 + k);
  }
}

function customers(ctx, game, t) {
  for (const st of game.net.stations) {
    if (st.removed || st.routes === 0) continue;
    for (const id of st.served) {
      const ind = game.map.industries[id];
      if (ind.kind !== 'city' && ind.kind !== 'port') continue;
      const ax = (ind.x + ind.w / 2) * TILE;
      const ay = (ind.y + ind.h / 2) * TILE;
      const bx = st.x * TILE + TILE / 2;
      const by = st.y * TILE + TILE / 2;
      const count = 2 + Math.round(st.rating * 5);
      for (let k = 0; k < count; k += 1) {
        const phase = (t * 0.12 + k / count + hash2(k, st.id, 7) * 0.2) % 1;
        const x = ax + (bx - ax) * phase + Math.sin(phase * 9 + k) * 5;
        const y = ay + (by - ay) * phase + Math.cos(phase * 7 + k) * 4;
        if (phase > 0.15) person(ctx, x, y, k % 3 ? SHIRTS[(k + st.id) % SHIRTS.length] : CARGO.pax.color, t * 9 + k);
      }
    }
  }
}

export function drawWalkers(ctx, game, t) {
  for (const ind of game.map.industries) if (ind.kind === 'city') strollers(ctx, ind, t);
  customers(ctx, game, t);
}

/** Puff smoke from working chimneys and steam locomotives; `clock` keeps the emission rate steady. */
export function emitSmoke(effects, game, clock, dt) {
  clock.smoke += dt;
  clock.steam += dt;
  if (clock.smoke > 0.32) {
    clock.smoke = 0;
    for (const ind of game.map.industries) for (const [x, y, dark] of smokeVents(ind)) puff(effects, x, y, { dark, life: 2.4 });
  }
  if (clock.steam > 0.13) {
    clock.steam = 0;
    for (const v of game.vehicles) {
      if (v.kind !== 'train' || v.state === 'broken') continue;
      const p = vehiclePose(v);
      puff(effects, p.x + Math.cos(p.angle) * 6, p.y - 6, { r: v.model === 'steam' ? 3 : 1.6, grow: v.model === 'steam' ? 7 : 3, life: 1.1, dark: v.model !== 'steam' });
    }
    for (const v of game.vehicles) {
      if (v.state !== 'broken') continue;
      const p = vehiclePose(v);
      puff(effects, p.x, p.y - 4, { dark: true, life: 1.4 });
    }
  }
}
