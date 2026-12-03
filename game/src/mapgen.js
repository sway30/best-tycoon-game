// Builds the sunlit valley: a curving coastline, a meandering river to the sea, rocky hills in the
// north-west, forests, a farm's fields, and the fixed industry sites and empty industrial plots
// the player builds around. The same seed always gives the same valley.
import { MAP_H, MAP_W, T } from './config.js';
import { fractalNoise } from './noise.js';
import { createRng } from './random.js';
import { createIndustry } from './industries.js';

const CITY_NAMES = ['Brightwater', 'Gullhaven', 'Saltmere', 'Coralton', 'Fairhaven', 'Sunreach'];

export function tileIndex(x, y) {
  return y * MAP_W + x;
}

export function inMap(x, y) {
  return x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
}

export function isWater(t) {
  return t === T.RIVER || t === T.SEA;
}

function carveTerrain(terrain, seed, rng) {
  const phase = rng() * Math.PI * 2;
  const phase2 = rng() * Math.PI * 2;
  const coast = [];
  for (let x = 0; x < MAP_W; x += 1) {
    const wobble = (fractalNoise(x * 0.16, 2.5, seed + 3) - 0.5) * 3;
    coast.push(21 + 2 * Math.sin(x * 0.21 + phase) + wobble - Math.max(0, x - 25) * 0.52);
  }
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) terrain[tileIndex(x, y)] = y >= coast[x] ? T.SEA : T.GRASS;
  }
  // The river: one tile wide, two where it swells, 4-connected so tugboats can sail it.
  let base = 16.5 + rng() * 2.5;
  let prevX = -1;
  for (let y = 0; y < MAP_H; y += 1) {
    const x = Math.round(base + 2.3 * Math.sin(y * 0.34 + phase2));
    if (terrain[tileIndex(x, y)] === T.SEA) {
      if (prevX >= 0) for (let fill = Math.min(prevX, x); fill <= Math.max(prevX, x); fill += 1) if (terrain[tileIndex(fill, y)] !== T.SEA) terrain[tileIndex(fill, y)] = T.RIVER;
      break;
    }
    if (prevX >= 0 && prevX !== x) for (let fill = Math.min(prevX, x); fill <= Math.max(prevX, x); fill += 1) terrain[tileIndex(fill, y)] = T.RIVER;
    terrain[tileIndex(x, y)] = T.RIVER;
    if (Math.sin(y * 0.5 + phase) > 0.35 && x + 1 < MAP_W) terrain[tileIndex(x + 1, y)] = T.RIVER;
    prevX = x;
    base += 0.1;
  }
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      const i = tileIndex(x, y);
      if (terrain[i] !== T.GRASS) continue;
      const hillBias = 1 - Math.hypot(x - 6, y - 4) / 13;
      const hillNoise = fractalNoise(x * 0.2, y * 0.2, seed + 7);
      if (hillNoise * 0.75 + hillBias * 0.7 > 0.78) {
        terrain[i] = T.HILL;
        continue;
      }
      const forestBias = Math.max(1 - Math.hypot(x - 40, y - 4) / 10, 1 - Math.hypot(x - 2, y - 19) / 6, 0.1);
      if (fractalNoise(x * 0.24, y * 0.24, seed + 13) * 0.8 + forestBias * 0.55 > 0.8) terrain[i] = T.FOREST;
    }
  }
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      const i = tileIndex(x, y);
      if (isWater(terrain[i])) continue;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (inMap(x + dx, y + dy) && terrain[tileIndex(x + dx, y + dy)] === T.SEA) terrain[i] = T.SAND;
        }
      }
    }
  }
}

function footprintFree(map, x, y, w, h, margin) {
  for (let yy = y - margin; yy < y + h + margin; yy += 1) {
    for (let xx = x - margin; xx < x + w + margin; xx += 1) {
      if (!inMap(xx, yy)) return false;
      const i = tileIndex(xx, yy);
      if (map.occ[i] || isWater(map.terrain[i])) return false;
    }
  }
  return true;
}

function findSpot(map, tx, ty, w, h) {
  for (let r = 0; r < 14; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (footprintFree(map, tx + dx, ty + dy, w, h, 1)) return { x: tx + dx, y: ty + dy };
      }
    }
  }
  return null;
}

function findPortSpot(map, tx) {
  let best = null;
  for (let x = 24; x < MAP_W - 4; x += 1) {
    for (let y = 4; y < MAP_H - 3; y += 1) {
      if (!footprintFree(map, x, y, 3, 2, 0)) continue;
      let seaBelow = 0;
      for (let xx = x; xx < x + 3; xx += 1) if (map.terrain[tileIndex(xx, y + 2)] === T.SEA) seaBelow += 1;
      if (seaBelow < 3) continue;
      const score = Math.abs(x - tx);
      if (!best || score < best.score) best = { x, y, score };
    }
  }
  return best;
}

/** A jagged coast can leave no flat shore for the port: level a short quay where it belongs. */
function carveHarbor(map, x0) {
  let shore = 0;
  while (shore < MAP_H - 1 && map.terrain[tileIndex(x0 + 1, shore)] !== T.SEA) shore += 1;
  shore = Math.max(6, Math.min(MAP_H - 4, shore));
  for (let x = x0 - 1; x <= x0 + 3; x += 1) {
    for (let y = shore - 3; y < MAP_H; y += 1) map.terrain[tileIndex(x, y)] = y >= shore ? T.SEA : y === shore - 1 ? T.SAND : T.GRASS;
  }
}

export function claimFootprint(map, x, y, w, h, ref) {
  for (let yy = y; yy < y + h; yy += 1) {
    for (let xx = x; xx < x + w; xx += 1) {
      const i = tileIndex(xx, yy);
      map.occ[i] = ref;
      if (map.terrain[i] === T.FOREST || map.terrain[i] === T.FIELD) map.terrain[i] = T.GRASS;
    }
  }
}

function placeIndustry(map, kind, spot, name) {
  const ind = createIndustry(map.industries.length, kind, spot.x, spot.y, name);
  map.industries.push(ind);
  claimFootprint(map, ind.x, ind.y, ind.w, ind.h, { type: 'industry', id: ind.id });
  return ind;
}

function sowFields(map, farm, seed) {
  for (let y = farm.y - 3; y <= farm.y + farm.h + 2; y += 1) {
    for (let x = farm.x - 3; x <= farm.x + farm.w + 3; x += 1) {
      if (!inMap(x, y)) continue;
      const i = tileIndex(x, y);
      if (map.occ[i] || map.terrain[i] !== T.GRASS && map.terrain[i] !== T.FOREST) continue;
      if (fractalNoise(x * 0.5, y * 0.5, seed + 21) > 0.36) map.terrain[i] = T.FIELD;
    }
  }
}

export function generateMap(seed) {
  const rng = createRng(seed ^ 0x51ed);
  const map = {
    w: MAP_W,
    h: MAP_H,
    terrain: new Uint8Array(MAP_W * MAP_H),
    occ: new Array(MAP_W * MAP_H).fill(null),
    industries: [],
    plots: [],
    houses: [],
    cityName: CITY_NAMES[Math.floor(rng() * CITY_NAMES.length)],
    lighthouse: null,
  };
  carveTerrain(map.terrain, seed, rng);
  const jitter = () => Math.round(rng() * 2 - 1);
  const portColumn = 34 + jitter();
  let port = findPortSpot(map, portColumn);
  if (!port) {
    carveHarbor(map, portColumn);
    port = findPortSpot(map, portColumn);
  }
  placeIndustry(map, 'port', port, 'Port Terminal');
  placeIndustry(map, 'mine', findSpot(map, 4 + jitter(), 3, 3, 2), 'Iron Mine');
  placeIndustry(map, 'lumber', findSpot(map, 39 + jitter(), 3, 3, 2), 'Lumber Camp');
  const farm = placeIndustry(map, 'farm', findSpot(map, 4, 12 + jitter(), 3, 2), 'Grain Farm');
  placeIndustry(map, 'city', findSpot(map, 24 + jitter(), 6, 4, 3), `${map.cityName} City`);
  sowFields(map, farm, seed);
  const plotTargets = [[11, 6], [34, 8], [21, 12], [10, 17], [28, 13]];
  for (const [tx, ty] of plotTargets) {
    const spot = findSpot(map, tx, ty, 2, 2);
    if (!spot) continue;
    const plot = { id: map.plots.length, x: spot.x, y: spot.y, w: 2, h: 2, built: null };
    map.plots.push(plot);
    claimFootprint(map, plot.x, plot.y, 2, 2, { type: 'plot', id: plot.id });
  }
  for (let x = port.x + 4; x < MAP_W - 1; x += 1) {
    for (let y = 2; y < MAP_H - 1; y += 1) {
      const i = tileIndex(x, y);
      if (map.terrain[i] === T.SAND && !map.occ[i] && map.terrain[tileIndex(x, y + 1)] === T.SEA) {
        map.lighthouse = { x, y };
        map.occ[i] = { type: 'decor' };
        break;
      }
    }
    if (map.lighthouse) break;
  }
  return map;
}
