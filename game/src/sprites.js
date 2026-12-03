// Every building and vehicle silhouette, drawn with canvas paths in world pixels: industries
// with their animated parts (spinning saws, mine wheels, crane trolleys, windmill sails, turbine
// blades, glowing furnaces), empty plots, city blocks and houses, stations, docks, depots, the
// lighthouse, trains with wagons, trucks and tugboats with barges, and the cargo glyphs.
import { CARGO, TILE, VEHICLES } from './config.js';
import { linkMask } from './network.js';
import { trailPoint } from './vehicles.js';

const OUTLINE = 'rgba(32,26,44,0.55)';

function rrect(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

/** A 3/4-view building: roof of w x d, front wall of height h beneath it, soft shadow. */
export function box(ctx, x, y, w, d, h, roof, wall, opts = {}) {
  ctx.fillStyle = 'rgba(20,30,20,0.22)';
  ctx.fillRect(x + 4, y + 5, w, d + h);
  ctx.fillStyle = wall;
  ctx.fillRect(x, y + d, w, h);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(x, y + d + h - 2, w, 2);
  ctx.fillStyle = roof;
  ctx.fillRect(x, y, w, d);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(x, y, w, d / 2);
  if (opts.windows) {
    ctx.fillStyle = opts.windows;
    const rows = Math.max(1, Math.floor((h - 4) / 6));
    for (let r = 0; r < rows; r += 1) for (let c = x + 3; c < x + w - 4; c += 6) ctx.fillRect(c, y + d + 3 + r * 6, 3, 3);
  }
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x, y, w, d + h);
  ctx.beginPath();
  ctx.moveTo(x, y + d);
  ctx.lineTo(x + w, y + d);
  ctx.stroke();
}

function disc(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function sawBlade(ctx, x, y, r, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = '#d6dde4';
  ctx.beginPath();
  for (let k = 0; k < 12; k += 1) {
    const a = (k / 12) * Math.PI * 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.lineTo(Math.cos(a + 0.26) * r * 0.8, Math.sin(a + 0.26) * r * 0.8);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6b7580';
  ctx.lineWidth = 1;
  ctx.stroke();
  disc(ctx, 0, 0, r * 0.3, '#47505a');
  ctx.restore();
}

function blades(ctx, x, y, len, angle, color, count = 3) {
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = 3;
  for (let k = 0; k < count; k += 1) {
    const a = angle + (k / count) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  disc(ctx, x, y, 2.5, '#59636e');
}

function pad(ctx, ind, color) {
  rrect(ctx, ind.x * TILE + 2, ind.y * TILE + 2, ind.w * TILE - 4, ind.h * TILE - 4, 7, color, 'rgba(60,50,30,0.35)');
}

function lumber(ctx, ind, t) {
  const ox = ind.x * TILE;
  const oy = ind.y * TILE;
  pad(ctx, ind, '#d3ab72');
  box(ctx, ox + 6, oy + 8, 32, 13, 13, '#3f7d3a', '#9d6337');
  ctx.fillStyle = '#4b2e17';
  ctx.fillRect(ox + 18, oy + 26, 7, 8);
  for (let row = 0; row < 3; row += 1) {
    for (let k = 0; k < 5 - row; k += 1) {
      const lx = ox + 50 + k * 8 + row * 4;
      const ly = oy + 54 - row * 7;
      disc(ctx, lx, ly, 4.4, '#8a5a2e');
      disc(ctx, lx, ly, 3.4, '#ecc189');
      disc(ctx, lx, ly, 1, '#a8733e');
    }
  }
  sawBlade(ctx, ox + 74, oy + 17, 10, t * 7);
}

function mine(ctx, ind, t) {
  const ox = ind.x * TILE;
  const oy = ind.y * TILE;
  pad(ctx, ind, '#b39a80');
  ctx.fillStyle = 'rgba(40,20,10,0.25)';
  ctx.beginPath();
  ctx.ellipse(ox + 70, oy + 48, 26, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8e5d55';
  ctx.beginPath();
  ctx.ellipse(ox + 67, oy + 44, 25, 14, 0, Math.PI, 0);
  ctx.lineTo(ox + 92, oy + 47);
  ctx.lineTo(ox + 42, oy + 47);
  ctx.fill();
  ctx.fillStyle = '#b98477';
  ctx.beginPath();
  ctx.ellipse(ox + 63, oy + 38, 12, 6, 0, Math.PI, 0);
  ctx.fill();
  for (let k = 0; k < 7; k += 1) disc(ctx, ox + 50 + k * 6, oy + 42 - (k % 2) * 4, 1.3, k % 3 ? '#5c3a35' : '#ff9d5c');
  box(ctx, ox + 40, oy + 5, 26, 11, 9, '#77838f', '#c2ad8f');
  ctx.strokeStyle = '#5a4533';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ox + 10, oy + 58);
  ctx.lineTo(ox + 24, oy + 10);
  ctx.lineTo(ox + 38, oy + 58);
  ctx.moveTo(ox + 15, oy + 40);
  ctx.lineTo(ox + 33, oy + 40);
  ctx.moveTo(ox + 19, oy + 26);
  ctx.lineTo(ox + 29, oy + 26);
  ctx.stroke();
  disc(ctx, ox + 24, oy + 11, 8, '#3d3a3f');
  blades(ctx, ox + 24, oy + 11, 7, t * 3, '#c9ced4', 4);
  const cartX = ox + 34 + (Math.sin(t * 0.9) * 0.5 + 0.5) * 30;
  rrect(ctx, cartX, oy + 50, 10, 6, 1.5, '#5b5f66', OUTLINE);
  ctx.fillStyle = '#b06d5c';
  ctx.fillRect(cartX + 1, oy + 49, 8, 2);
}

function farm(ctx, ind, t) {
  const ox = ind.x * TILE;
  const oy = ind.y * TILE;
  pad(ctx, ind, '#a6d65c');
  box(ctx, ox + 6, oy + 8, 38, 16, 18, '#a82e2b', '#e24a3f');
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(ox + 19, oy + 28, 12, 13);
  ctx.beginPath();
  ctx.moveTo(ox + 19, oy + 28);
  ctx.lineTo(ox + 31, oy + 41);
  ctx.moveTo(ox + 31, oy + 28);
  ctx.lineTo(ox + 19, oy + 41);
  ctx.stroke();
  for (const sx of [52, 66]) {
    ctx.fillStyle = 'rgba(20,30,20,0.22)';
    ctx.fillRect(ox + sx + 4, oy + 14, 12, 30);
    ctx.fillStyle = '#e8e2d2';
    ctx.fillRect(ox + sx, oy + 10, 12, 32);
    ctx.fillStyle = '#c9c2ae';
    ctx.fillRect(ox + sx, oy + 10, 3, 32);
    ctx.fillStyle = '#8fa3b6';
    ctx.beginPath();
    ctx.ellipse(ox + sx + 6, oy + 10, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.strokeRect(ox + sx, oy + 10, 12, 32);
  }
  ctx.fillStyle = '#f4efe4';
  ctx.beginPath();
  ctx.moveTo(ox + 82, oy + 58);
  ctx.lineTo(ox + 86, oy + 34);
  ctx.lineTo(ox + 90, oy + 58);
  ctx.fill();
  blades(ctx, ox + 86, oy + 34, 13, t * 1.6, '#8a5a35', 4);
  for (let k = 0; k < 3; k += 1) {
    disc(ctx, ox + 12 + k * 11, oy + 53, 4.5, '#c9a23e');
    disc(ctx, ox + 12 + k * 11, oy + 52, 3.6, '#f1cf62');
  }
}

function sawmill(ctx, ind, t) {
  const ox = ind.x * TILE;
  const oy = ind.y * TILE;
  pad(ctx, ind, '#d9bb8f');
  ctx.fillStyle = '#8a8f96';
  ctx.fillRect(ox + 46, oy + 1, 6, 12);
  box(ctx, ox + 4, oy + 8, 56, 20, 14, '#cdd4dc', '#a8693b');
  ctx.fillStyle = '#7fb1dc';
  for (let k = 0; k < 5; k += 1) ctx.fillRect(ox + 7 + k * 11, oy + 10, 6, 16);
  for (const [px, w] of [[6, 22], [32, 18]]) {
    for (let r = 0; r < 4; r += 1) {
      ctx.fillStyle = r % 2 ? '#c98d4f' : '#f4c88f';
      ctx.fillRect(ox + px, oy + 46 + r * 3, w, 3);
    }
    ctx.strokeStyle = OUTLINE;
    ctx.strokeRect(ox + px, oy + 46, w, 12);
  }
  sawBlade(ctx, ox + 55, oy + 50, 6, t * 9);
}

function foundry(ctx, ind, t) {
  const ox = ind.x * TILE;
  const oy = ind.y * TILE;
  pad(ctx, ind, '#a5a3aa');
  for (const [cx, cy] of [[44, 0], [54, 6]]) {
    ctx.fillStyle = 'rgba(20,20,20,0.2)';
    ctx.fillRect(ox + cx + 3, oy + cy + 4, 8, 34);
    ctx.fillStyle = '#b5553f';
    ctx.fillRect(ox + cx, oy + cy, 8, 34);
    ctx.fillStyle = '#f2ede6';
    ctx.fillRect(ox + cx, oy + cy + 5, 8, 3);
    ctx.fillRect(ox + cx, oy + cy + 14, 8, 3);
    ctx.fillStyle = '#3a3438';
    ctx.fillRect(ox + cx - 1, oy + cy - 1, 10, 3);
  }
  box(ctx, ox + 3, oy + 14, 42, 16, 20, '#4b4655', '#7f4c40');
  const glow = 0.75 + Math.sin(t * 6) * 0.25;
  const g = ctx.createRadialGradient(ox + 22, oy + 42, 1, ox + 22, oy + 42, 14);
  g.addColorStop(0, `rgba(255,220,120,${glow})`);
  g.addColorStop(1, 'rgba(255,120,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(ox + 6, oy + 30, 32, 24);
  ctx.fillStyle = '#ff8a1f';
  ctx.fillRect(ox + 16, oy + 38, 12, 12);
  ctx.fillStyle = '#ffe08a';
  ctx.fillRect(ox + 18, oy + 42, 8, 6);
  for (let k = 0; k < 4; k += 1) rrect(ctx, ox + 34 + (k % 2) * 12, oy + 50 + Math.floor(k / 2) * 5, 10, 4, 1, '#9fb7d2', OUTLINE);
}

const CONTAINER_COLORS = ['#e0533d', '#2f7fd6', '#f2c12e', '#3fae5a', '#ff7a2f', '#7a5ad6'];

function port(ctx, ind, t) {
  const ox = ind.x * TILE;
  const oy = ind.y * TILE;
  rrect(ctx, ox + 1, oy + 2, ind.w * TILE - 2, ind.h * TILE + 2, 4, '#d6dadf', 'rgba(60,60,70,0.4)');
  ctx.fillStyle = '#8f969e';
  ctx.fillRect(ox + 1, oy + ind.h * TILE, ind.w * TILE - 2, 4);
  for (let k = 0; k < 6; k += 1) disc(ctx, ox + 8 + k * 16, oy + ind.h * TILE + 1, 1.8, '#3d434a');
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const color = CONTAINER_COLORS[(r * 3 + c + ind.id) % CONTAINER_COLORS.length];
      const x = ox + 6 + c * 16;
      const y = oy + 6 + r * 9;
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(x + 2, y + 2, 14, 7);
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 14, 7);
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(x, y, 14, 2);
    }
  }
  box(ctx, ox + 6, oy + 44, 44, 8, 8, '#3d7fd1', '#e1e6ec');
  for (let k = 0; k < 2; k += 1) {
    const cx = ox + 62 + k * 20;
    ctx.strokeStyle = '#ff8a1c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 6, oy + 8);
    ctx.lineTo(cx - 6, oy + 58);
    ctx.moveTo(cx + 6, oy + 8);
    ctx.lineTo(cx + 6, oy + 58);
    ctx.moveTo(cx - 6, oy + 10);
    ctx.lineTo(cx + 6, oy + 10);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, oy + 4);
    ctx.lineTo(cx, oy + 78);
    ctx.stroke();
    const ty = oy + 14 + (Math.sin(t * 0.8 + k * 2) * 0.5 + 0.5) * 56;
    ctx.strokeStyle = '#444';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, ty);
    ctx.lineTo(cx, ty + 6);
    ctx.stroke();
    rrect(ctx, cx - 4, ty - 3, 8, 5, 1, '#59626e');
    ctx.fillStyle = CONTAINER_COLORS[(k * 2 + 1) % CONTAINER_COLORS.length];
    ctx.fillRect(cx - 6, ty + 5, 12, 6);
  }
}

const CITY_BLOCKS = [
  [4, 8, 24, 14, 16, '#e0704a', '#f6e7d2'], [32, 2, 18, 12, 28, '#4f7fd0', '#dfe9f6'], [54, 10, 22, 12, 14, '#3fa79f', '#f3efe2'],
  [80, 0, 20, 12, 34, '#2f5f9e', '#8fd0f4'], [104, 8, 20, 14, 12, '#e46f9a', '#fbe9ef'], [4, 42, 22, 14, 14, '#f2b84a', '#fff3da'],
  [30, 38, 24, 14, 22, '#8b5ad6', '#efe6fb'], [86, 40, 18, 14, 18, '#e0533d', '#f7e1d6'], [108, 44, 16, 12, 12, '#3fae5a', '#e8f5ea'],
  [6, 72, 22, 10, 10, '#4f7fd0', '#f1ede4'], [34, 72, 20, 10, 12, '#e0704a', '#fff1e0'], [90, 72, 16, 10, 10, '#f2b84a', '#fbf3e3'], [108, 70, 16, 12, 12, '#3fa79f', '#eef6f5'],
];

function city(ctx, ind, t) {
  const ox = ind.x * TILE;
  const oy = ind.y * TILE;
  rrect(ctx, ox + 1, oy + 1, ind.w * TILE - 2, ind.h * TILE - 2, 8, '#ece3d0', 'rgba(80,70,50,0.35)');
  ctx.fillStyle = '#bdb5a4';
  ctx.fillRect(ox + 2, oy + 33, ind.w * TILE - 4, 4);
  ctx.fillRect(ox + 2, oy + 64, ind.w * TILE - 4, 4);
  ctx.fillRect(ox + 28, oy + 2, 3, ind.h * TILE - 4);
  ctx.fillRect(ox + 80, oy + 34, 3, ind.h * TILE - 36);
  rrect(ctx, ox + 58, oy + 40, 20, 22, 4, '#7fd35c');
  disc(ctx, ox + 68, oy + 51, 5, '#5cc8f2');
  disc(ctx, ox + 68, oy + 51, 2 + (t * 2 % 3), 'rgba(255,255,255,0.5)');
  const extra = Math.min(3, Math.floor(ind.growth / 3));
  for (const [bx, by, w, d, h, roof, wall] of CITY_BLOCKS) box(ctx, ox + bx, oy + by, w, d, h + (h > 20 ? extra * 3 : 0), roof, wall, { windows: h > 20 ? '#fff6b0' : '#7fb3d9' });
  ctx.fillStyle = '#fdf6e3';
  ctx.beginPath();
  ctx.arc(ox + 41, oy + 46, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a3040';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ox + 41, oy + 46);
  ctx.lineTo(ox + 41 + Math.cos(t) * 3, oy + 46 + Math.sin(t) * 3);
  ctx.stroke();
}

function windfarm(ctx, ind, t) {
  const ox = ind.x * TILE;
  const oy = ind.y * TILE;
  pad(ctx, ind, '#94db6a');
  for (const [tx, ty, ph] of [[18, 52, 0], [46, 40, 1.3], [28, 26, 2.1]]) {
    ctx.strokeStyle = 'rgba(20,50,20,0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ox + tx, oy + ty);
    ctx.lineTo(ox + tx + 14, oy + ty + 6);
    ctx.stroke();
    ctx.strokeStyle = '#f7f9fb';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ox + tx, oy + ty);
    ctx.lineTo(ox + tx, oy + ty - 24);
    ctx.stroke();
    blades(ctx, ox + tx, oy + ty - 24, 13, t * 2.6 + ph, '#ffffff');
    ctx.strokeStyle = 'rgba(80,90,100,0.4)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(ox + tx, oy + ty - 24, 13, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function warehouse(ctx, ind, t) {
  const ox = ind.x * TILE;
  const oy = ind.y * TILE;
  pad(ctx, ind, '#cfd3d8');
  box(ctx, ox + 5, oy + 6, 54, 22, 16, '#3d7fd1', '#e6ebf0');
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let k = 1; k < 6; k += 1) {
    ctx.beginPath();
    ctx.moveTo(ox + 5 + k * 9, oy + 6);
    ctx.lineTo(ox + 5 + k * 9, oy + 28);
    ctx.stroke();
  }
  for (let k = 0; k < 4; k += 1) {
    rrect(ctx, ox + 8 + k * 11, oy + 50, 9, 9, 1, '#c98d4f', OUTLINE);
  }
  const fx = ox + 10 + (Math.sin(t * 0.7) * 0.5 + 0.5) * 40;
  rrect(ctx, fx, oy + 44, 8, 5, 1, '#ffc928', OUTLINE);
}

const DRAW = { lumber, mine, farm, sawmill, foundry, port, city, windfarm, warehouse };

export function drawIndustry(ctx, ind, t) {
  DRAW[ind.kind](ctx, ind, t);
}

/** Where an industry's chimneys puff, in world pixels: [x, y, dark?]. */
export function smokeVents(ind) {
  const ox = ind.x * TILE;
  const oy = ind.y * TILE;
  if (ind.kind === 'foundry') return [[ox + 48, oy - 1, true], [ox + 58, oy + 5, true]];
  if (ind.kind === 'sawmill') return [[ox + 49, oy, false]];
  if (ind.kind === 'lumber') return [[ox + 30, oy + 6, false]];
  if (ind.kind === 'farm') return [];
  return [];
}

export function drawPlot(ctx, plot, t, highlight) {
  const ox = plot.x * TILE;
  const oy = plot.y * TILE;
  rrect(ctx, ox + 2, oy + 2, 60, 60, 6, '#e6d3a3');
  ctx.setLineDash([5, 4]);
  rrect(ctx, ox + 3, oy + 3, 58, 58, 6, null, highlight ? '#ffffff' : 'rgba(120,90,40,0.8)');
  ctx.setLineDash([]);
  for (const [cx, cy] of [[6, 6], [58, 6], [6, 58], [58, 58]]) {
    ctx.fillStyle = '#8a5a2e';
    ctx.fillRect(ox + cx - 1, oy + cy - 6, 2, 7);
    ctx.fillStyle = '#ff6a3d';
    ctx.fillRect(ox + cx, oy + cy - 6, 4, 3);
  }
  const pulse = 1 + Math.sin(t * 3) * 0.08;
  disc(ctx, ox + 32, oy + 27, 12 * pulse, 'rgba(47,191,113,0.35)');
  disc(ctx, ox + 32, oy + 27, 10, '#22b566');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ox + 31, oy + 21, 2.5, 12);
  ctx.fillRect(ox + 26, oy + 26, 12, 2.5);
  rrect(ctx, ox + 12, oy + 42, 40, 12, 6, '#1d2433');
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 8px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BUILD $6k+', ox + 32, oy + 51);
}

const HOUSE_ROOFS = ['#e0704a', '#4f7fd0', '#3fa79f', '#e46f9a'];
const HOUSE_WALLS = ['#fbecd8', '#eef3fb', '#f3f1e4', '#fdeef3'];

export function drawHouse(ctx, house) {
  const ox = house.x * TILE;
  const oy = house.y * TILE;
  box(ctx, ox + 5, oy + 6, 22, 10, 11, HOUSE_ROOFS[house.style], HOUSE_WALLS[house.style], { windows: '#7fb3d9' });
  disc(ctx, ox + 27, oy + 26, 4, '#3d9a40');
}

export function drawLighthouse(ctx, lh, t) {
  const x = lh.x * TILE + 16;
  const y = lh.y * TILE + 26;
  ctx.fillStyle = 'rgba(20,30,40,0.25)';
  ctx.beginPath();
  ctx.ellipse(x + 6, y + 2, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x - 6, y);
  ctx.lineTo(x - 3.5, y - 30);
  ctx.lineTo(x + 3.5, y - 30);
  ctx.lineTo(x + 6, y);
  ctx.fill();
  ctx.fillStyle = '#e23b2e';
  ctx.fillRect(x - 5.4, y - 9, 10.8, 5);
  ctx.fillRect(x - 4.4, y - 21, 8.8, 5);
  ctx.fillStyle = '#ffe15c';
  ctx.fillRect(x - 3.5, y - 36, 7, 6);
  ctx.fillStyle = '#2b3240';
  ctx.fillRect(x - 4.5, y - 39, 9, 3);
  const a = t * 1.4;
  ctx.fillStyle = 'rgba(255,240,140,0.28)';
  ctx.beginPath();
  ctx.moveTo(x, y - 33);
  ctx.arc(x, y - 33, 70, a - 0.16, a + 0.16);
  ctx.fill();
}

export function drawStation(ctx, st, game) {
  const ox = st.x * TILE;
  const oy = st.y * TILE;
  ctx.save();
  if (st.kind === 'dock') {
    ctx.fillStyle = 'rgba(10,40,70,0.3)';
    ctx.fillRect(ox + 4, oy + 6, 28, 26);
    ctx.fillStyle = '#b07a45';
    ctx.fillRect(ox + 2, oy + 3, 28, 26);
    ctx.fillStyle = '#8a5a2e';
    for (let k = 0; k < 5; k += 1) ctx.fillRect(ox + 2, oy + 6 + k * 5.5, 28, 1);
    for (const [bx, by] of [[5, 6], [27, 6], [5, 26], [27, 26]]) disc(ctx, ox + bx, oy + by, 2, '#2f3440');
    ctx.strokeStyle = '#ffc928';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ox + 24, oy + 24);
    ctx.lineTo(ox + 24, oy + 4);
    ctx.lineTo(ox + 12, oy + 10);
    ctx.stroke();
  } else {
    const mask = linkMask(game.net, st.kind === 'rail' ? 'rail' : 'road', st.x, st.y);
    const vertical = (mask & 5) && !(mask & 10);
    ctx.translate(ox + 16, oy + 16);
    if (vertical) ctx.rotate(Math.PI / 2);
    if (st.kind === 'rail') {
      for (const side of [-1, 1]) {
        ctx.fillStyle = '#dfe3e8';
        ctx.fillRect(-16, side < 0 ? -16 : 9, 32, 7);
        ctx.fillStyle = '#ffd23f';
        ctx.fillRect(-16, side < 0 ? -10 : 9, 32, 1.4);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(-13, -18, 30, 9);
      ctx.fillStyle = '#ff6b3d';
      ctx.fillRect(-15, -21, 30, 9);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-15, -21, 30, 2);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1;
      ctx.strokeRect(-15, -21, 30, 9);
    } else {
      ctx.fillStyle = '#e8e2d2';
      ctx.fillRect(-16, -16, 32, 6);
      ctx.fillStyle = '#2f8de4';
      ctx.fillRect(-12, -20, 24, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-12, -20, 24, 2);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1;
      ctx.strokeRect(-12, -20, 24, 8);
    }
  }
  ctx.restore();
}

/** Crates and little people stacked beside a station: a glance shows a busy queue. */
export function drawWaiting(ctx, st) {
  const ox = st.x * TILE + 26;
  const oy = st.y * TILE + 26;
  let k = 0;
  for (const cargo of Object.keys(st.waiting)) {
    const n = Math.min(4, Math.ceil(st.waiting[cargo] / 25));
    for (let j = 0; j < n; j += 1, k += 1) {
      const x = ox + (k % 4) * 5;
      const y = oy - Math.floor(k / 4) * 5;
      if (cargo === 'pax') {
        disc(ctx, x + 2, y - 2, 1.8, '#ffd9c2');
        ctx.fillStyle = CARGO.pax.color;
        ctx.fillRect(x + 0.5, y, 3, 4);
      } else {
        ctx.fillStyle = CARGO[cargo].color;
        ctx.fillRect(x, y, 4.5, 4.5);
        ctx.fillStyle = CARGO[cargo].light;
        ctx.fillRect(x, y, 4.5, 1.4);
      }
    }
  }
}

export function drawDepot(ctx, depot) {
  const ox = depot.x * TILE;
  const oy = depot.y * TILE;
  box(ctx, ox + 3, oy + 1, 26, 13, 13, depot.kind === 'rail' ? '#5b6b8c' : '#7a6a5a', '#d4d8de');
  ctx.fillStyle = '#2c2f38';
  ctx.beginPath();
  ctx.roundRect(ox + 9, oy + 18, 14, 9, [5, 5, 0, 0]);
  ctx.fill();
  for (let k = 0; k < depot.level; k += 1) disc(ctx, ox + 8 + k * 6, oy + 5, 2, '#ffd23f');
}

export function drawCargoGlyph(ctx, cargo, x, y, r) {
  disc(ctx, x, y, r + 1.5, '#1d2433');
  disc(ctx, x, y, r, CARGO[cargo].color);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = r * 0.22;
  const s = r * 0.5;
  ctx.beginPath();
  if (cargo === 'wood') {
    ctx.arc(x - s * 0.5, y, s * 0.55, 0, Math.PI * 2);
    ctx.moveTo(x + s * 1.1, y);
    ctx.arc(x + s * 0.5, y, s * 0.55, 0, Math.PI * 2);
    ctx.stroke();
  } else if (cargo === 'ore') {
    ctx.moveTo(x - s, y + s * 0.6);
    ctx.lineTo(x - s * 0.3, y - s);
    ctx.lineTo(x + s, y - s * 0.2);
    ctx.lineTo(x + s * 0.6, y + s * 0.8);
    ctx.fill();
  } else if (cargo === 'grain') {
    ctx.moveTo(x, y + s * 1.2);
    ctx.lineTo(x, y - s * 1.1);
    for (let k = 0; k < 3; k += 1) {
      ctx.moveTo(x, y - s * 0.6 + k * s * 0.5);
      ctx.lineTo(x - s * 0.6, y - s * 1 + k * s * 0.5);
      ctx.moveTo(x, y - s * 0.6 + k * s * 0.5);
      ctx.lineTo(x + s * 0.6, y - s * 1 + k * s * 0.5);
    }
    ctx.stroke();
  } else if (cargo === 'planks') {
    for (let k = -1; k <= 1; k += 1) ctx.rect(x - s * 1.1, y + k * s * 0.65 - s * 0.22, s * 2.2, s * 0.44);
    ctx.fill();
  } else if (cargo === 'steel') {
    ctx.rect(x - s, y - s, s * 2, s * 0.45);
    ctx.rect(x - s, y + s * 0.55, s * 2, s * 0.45);
    ctx.rect(x - s * 0.22, y - s, s * 0.44, s * 2);
    ctx.fill();
  } else {
    ctx.arc(x, y - s * 0.55, s * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y + s * 0.75, s * 0.85, s * 0.6, 0, Math.PI, 0);
    ctx.fill();
  }
}

function hull(ctx, x, y, angle, len, wid, draw) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(15,25,30,0.28)';
  ctx.fillRect(-len / 2 + 2, -wid / 2 + 3, len, wid);
  draw(ctx, len, wid);
  ctx.restore();
}

function wagon(ctx, p, cargo, kind) {
  hull(ctx, p.x, p.y, p.angle, kind === 'ship' ? 22 : 17, kind === 'ship' ? 12 : 10, (c, len, wid) => {
    rrect(c, -len / 2, -wid / 2, len, wid, 2, kind === 'ship' ? '#6b4b33' : '#5a4f4a', OUTLINE);
    if (cargo) {
      c.fillStyle = CARGO[cargo].color;
      c.fillRect(-len / 2 + 2, -wid / 2 + 2, len - 4, wid - 4);
      c.fillStyle = CARGO[cargo].light;
      c.fillRect(-len / 2 + 2, -wid / 2 + 2, len - 4, 2);
    } else {
      c.fillStyle = '#3a3330';
      c.fillRect(-len / 2 + 2, -wid / 2 + 2, len - 4, wid - 4);
    }
  });
}

export function vehiclePose(v) {
  if (v.state === 'queue') return trailPoint(v, (v.queueSlot + 1) * (v.kind === 'train' ? 74 : 24));
  return { x: v.x, y: v.y, angle: v.angle };
}

export function drawVehicle(ctx, v, routeColor, t) {
  const model = VEHICLES[v.model];
  const head = vehiclePose(v);
  const back = v.state === 'queue' ? (v.queueSlot + 1) * (v.kind === 'train' ? 74 : 24) : 0;
  const cargo = v.cargo?.type ?? null;
  const cars = v.kind === 'ship' ? 1 : model.wagons;
  for (let k = cars; k >= 1; k -= 1) wagon(ctx, trailPoint(v, back + (v.kind === 'ship' ? 24 : 19) * k + 2), cargo, v.kind);
  if (v.kind === 'train') {
    hull(ctx, head.x, head.y, head.angle, 24, 12, (c) => {
      if (v.model === 'diesel') {
        rrect(c, -12, -6, 24, 12, 3, '#ffcf2e', OUTLINE);
        c.fillStyle = routeColor;
        c.fillRect(-12, -2, 24, 4);
        c.fillStyle = '#1e2a3a';
        c.fillRect(6, -5, 4, 10);
      } else {
        rrect(c, -12, -5, 18, 10, 4, '#2b2e3a', OUTLINE);
        c.fillStyle = '#d6403a';
        c.fillRect(-12, -5, 18, 2);
        rrect(c, -13, -6, 8, 12, 2, routeColor, OUTLINE);
        disc(c, 8, 0, 3, '#3d404c');
        disc(c, 11, 0, 2, '#ffe9a0');
      }
    });
  } else if (v.kind === 'truck') {
    hull(ctx, head.x, head.y, head.angle, 20, 10, (c) => {
      rrect(c, -10, -5, 13, 10, 2, cargo ? CARGO[cargo].color : '#8a8f98', OUTLINE);
      if (cargo) {
        c.fillStyle = CARGO[cargo].light;
        c.fillRect(-9, -4, 11, 2);
      }
      rrect(c, 3, -5, 7, 10, 2.5, routeColor, OUTLINE);
      c.fillStyle = '#bfe6ff';
      c.fillRect(7, -3.5, 2, 7);
    });
  } else {
    const wobble = Math.sin(t * 3 + v.id) * 0.04;
    hull(ctx, head.x, head.y, head.angle + wobble, 24, 13, (c) => {
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(-12, -6);
      c.lineTo(6, -6);
      c.quadraticCurveTo(13, 0, 6, 6);
      c.lineTo(-12, 6);
      c.closePath();
      c.fill();
      c.strokeStyle = '#e0412f';
      c.lineWidth = 2;
      c.stroke();
      rrect(c, -7, -4, 9, 8, 2, '#f2d04a', OUTLINE);
      disc(c, -9, 0, 2.5, routeColor);
    });
  }
  if (v.state === 'broken') {
    disc(ctx, head.x, head.y - 15, 7, '#e23b2e');
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', head.x, head.y - 11);
  }
  if (v.flash > 0) {
    ctx.strokeStyle = `rgba(255,230,80,${v.flash})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(head.x, head.y, 18, 0, Math.PI * 2);
    ctx.stroke();
  }
}
