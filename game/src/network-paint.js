// Paints rails, roads and bridges into a cached 2x canvas, repainted when the network changes:
// gravel ballast with timber sleepers and steel rails, asphalt roads with curbs and a dashed
// centre line, curved corners, and red truss or concrete bridges over the river.
import { MAP_H, MAP_W, T, TILE } from './config.js';
import { tileIndex } from './mapgen.js';
import { DIRS, linkMask } from './network.js';
import { TERRAIN_SCALE } from './terrain-paint.js';

const HALF = TILE / 2;

/** The centre-line pieces of one tile: a quarter arc for a corner, else straight arms. */
function pieces(x, y, mask) {
  const cx = x * TILE + HALF;
  const cy = y * TILE + HALF;
  const arms = [0, 1, 2, 3].filter((d) => mask & (1 << d));
  if (arms.length === 2 && (arms[1] - arms[0]) % 2 === 1) {
    const [a, b] = arms.map((d) => DIRS[d]);
    const ox = cx + HALF * (a[0] + b[0]);
    const oy = cy + HALF * (a[1] + b[1]);
    let a1 = Math.atan2(-b[1], -b[0]);
    let a2 = Math.atan2(-a[1], -a[0]);
    if ((a2 - a1 + Math.PI * 2) % (Math.PI * 2) > Math.PI) [a1, a2] = [a2, a1];
    return [{ arc: true, ox, oy, a1, a2 }];
  }
  if (arms.length === 0) return [{ x1: cx - HALF * 0.7, y1: cy, x2: cx + HALF * 0.7, y2: cy }];
  return arms.map((d) => ({ x1: cx, y1: cy, x2: cx + DIRS[d][0] * HALF, y2: cy + DIRS[d][1] * HALF }));
}

function strokePieces(ctx, list, offset) {
  ctx.beginPath();
  for (const p of list) {
    if (p.arc) {
      ctx.moveTo(p.ox + Math.cos(p.a1) * (HALF + offset), p.oy + Math.sin(p.a1) * (HALF + offset));
      ctx.arc(p.ox, p.oy, HALF + offset, p.a1, p.a2);
    } else {
      const len = Math.hypot(p.x2 - p.x1, p.y2 - p.y1) || 1;
      const nx = (-(p.y2 - p.y1) / len) * offset;
      const ny = ((p.x2 - p.x1) / len) * offset;
      ctx.moveTo(p.x1 + nx, p.y1 + ny);
      ctx.lineTo(p.x2 + nx, p.y2 + ny);
    }
  }
  ctx.stroke();
}

function eachTile(layer, fn) {
  for (let y = 0; y < MAP_H; y += 1) for (let x = 0; x < MAP_W; x += 1) if (layer[tileIndex(x, y)]) fn(x, y, tileIndex(x, y));
}

function paintBridge(ctx, game, x, y, mask, layerName) {
  const vertical = (mask & 5) && !(mask & 10);
  const px = x * TILE;
  const py = y * TILE;
  ctx.save();
  ctx.translate(px + HALF, py + HALF);
  if (vertical) ctx.rotate(Math.PI / 2);
  ctx.fillStyle = 'rgba(10,50,90,0.35)';
  ctx.fillRect(-HALF + 3, -11 + 5, TILE, 22);
  ctx.fillStyle = layerName === 'rail' ? '#9a6a3c' : '#c3c7cd';
  ctx.fillRect(-HALF - 1, -11, TILE + 2, 22);
  ctx.strokeStyle = layerName === 'rail' ? '#e2432f' : '#ffffff';
  ctx.lineWidth = 2;
  for (const side of [-11, 11]) {
    ctx.beginPath();
    ctx.moveTo(-HALF, side);
    ctx.lineTo(HALF, side);
    ctx.stroke();
    if (layerName === 'rail') {
      ctx.beginPath();
      for (let k = 0; k < 4; k += 1) {
        ctx.moveTo(-HALF + k * 8, side);
        ctx.lineTo(-HALF + k * 8 + 4, side + (side < 0 ? -4 : 4));
        ctx.lineTo(-HALF + k * 8 + 8, side);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function paintNetwork(canvas, game) {
  canvas.width = MAP_W * TILE * TERRAIN_SCALE;
  canvas.height = MAP_H * TILE * TERRAIN_SCALE;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(TERRAIN_SCALE, 0, 0, TERRAIN_SCALE, 0, 0);
  ctx.clearRect(0, 0, MAP_W * TILE, MAP_H * TILE);
  ctx.lineCap = 'butt';
  const net = game.net;
  const roads = [];
  const rails = [];
  eachTile(net.road, (x, y, i) => {
    const mask = linkMask(net, 'road', x, y);
    if (game.map.terrain[i] === T.RIVER) paintBridge(ctx, game, x, y, mask, 'road');
    roads.push(...pieces(x, y, mask));
  });
  eachTile(net.rail, (x, y, i) => {
    const mask = linkMask(net, 'rail', x, y);
    if (game.map.terrain[i] === T.RIVER && !net.road[i]) paintBridge(ctx, game, x, y, mask, 'rail');
    rails.push(...pieces(x, y, mask));
  });
  const pass = (list, width, color, offset = 0, dash = null) => {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.setLineDash(dash ?? []);
    strokePieces(ctx, list, offset);
  };
  pass(roads, 22, 'rgba(40,40,30,0.18)', 1.5);
  pass(roads, 20, '#efe6cf');
  pass(roads, 16, '#5a606b');
  pass(roads, 1.6, '#ffffff', 0, [5, 5]);
  pass(rails, 15, 'rgba(60,45,30,0.2)', 1.5);
  pass(rails, 13, '#c4b394');
  pass(rails, 12, '#7b4e2c', 0, [2.5, 3.5]);
  for (const off of [-3.8, 3.8]) {
    pass(rails, 2.4, '#4d5560', off);
    pass(rails, 1, '#e3e8ee', off - 0.6);
  }
  ctx.setLineDash([]);
}
