// The transport network: rail and road tiles (bridges where they cross the river), stations,
// truck stops, docks and depots, and breadth-first pathfinding for trains, trucks and tugboats.
import { CARGO_IDS, MAP_H, MAP_W, STATION_RADIUS, T } from './config.js';
import { industriesInRadius } from './industries.js';
import { isWater, tileIndex } from './mapgen.js';

export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export function createNetwork() {
  const size = MAP_W * MAP_H;
  return {
    rail: new Uint8Array(size),
    road: new Uint8Array(size),
    stationAt: new Int16Array(size).fill(-1),
    depotAt: new Int16Array(size).fill(-1),
    stations: [],
    depots: [],
    version: 1,
    tiles: 0,
    nextDepotId: 0,
  };
}

const PLACE_LABEL = { mine: 'Ironridge', lumber: 'Timberline', farm: 'Harvest Hill', port: 'Harbor', sawmill: 'Millside', foundry: 'Forge', windfarm: 'Windy Point', warehouse: 'Storehouse' };
const STATION_SUFFIX = { rail: 'Station', truck: 'Truck Stop', dock: 'Wharf' };

function stationName(game, kind, x, y) {
  const near = industriesInRadius(game.map, x, y, STATION_RADIUS + 3);
  let label = 'Valley';
  let best = Infinity;
  for (const ind of near) {
    const d = Math.hypot(ind.x + ind.w / 2 - x, ind.y + ind.h / 2 - y);
    if (d < best) {
      best = d;
      label = ind.kind === 'city' ? game.map.cityName : PLACE_LABEL[ind.kind];
    }
  }
  const taken = game.net.stations.filter((s) => s.place === label).length;
  return { place: label, name: `${label}${taken ? ` ${['II', 'III', 'IV', 'V', 'VI'][taken - 1] ?? taken + 1}` : ''} ${STATION_SUFFIX[kind]}` };
}

export function refreshCatchments(game) {
  for (const st of game.net.stations) st.served = industriesInRadius(game.map, st.x, st.y, STATION_RADIUS).map((ind) => ind.id);
}

export function addStation(game, kind, x, y) {
  const st = {
    id: game.net.stations.length, kind, x, y, name: '', served: [], rating: 0.6, lastPickup: game.time.day,
    routes: 0, waiting: Object.fromEntries(CARGO_IDS.map((c) => [c, 0])), loading: 0, queue: 0,
  };
  Object.assign(st, stationName(game, kind, x, y));
  game.net.stations.push(st);
  game.net.stationAt[tileIndex(x, y)] = st.id;
  refreshCatchments(game);
  game.net.version += 1;
  return st;
}

export function addDepot(game, kind, x, y) {
  const depot = { id: game.net.nextDepotId++, kind, x, y, level: 0 };
  game.net.depots.push(depot);
  game.net.depotAt[tileIndex(x, y)] = depot.id;
  game.net.version += 1;
  return depot;
}

export function setTrack(game, kind, i, on) {
  const layer = kind === 'rail' ? game.net.rail : game.net.road;
  if (layer[i] === (on ? 1 : 0)) return;
  layer[i] = on ? 1 : 0;
  game.net.tiles += on ? 1 : -1;
  game.net.version += 1;
}

/** Which of the 4 neighbours a rail or road tile joins: a bitmask N=1, E=2, S=4, W=8. */
export function linkMask(net, layerName, x, y) {
  const layer = net[layerName];
  let mask = 0;
  for (let d = 0; d < 4; d += 1) {
    const nx = x + DIRS[d][0];
    const ny = y + DIRS[d][1];
    if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
    if (layer[tileIndex(nx, ny)]) mask |= 1 << d;
  }
  return mask;
}

function passable(game, kind, i) {
  if (kind === 'train') return game.net.rail[i] === 1;
  if (kind === 'truck') return game.net.road[i] === 1;
  return isWater(game.map.terrain[i]);
}

const pathCache = new Map();
let cacheVersion = -1;

/** Shortest 4-way path of tile indices from a to b (both included) for a vehicle kind, or null. */
export function findPath(game, kind, a, b) {
  if (cacheVersion !== game.net.version) {
    pathCache.clear();
    cacheVersion = game.net.version;
  }
  const key = `${kind}:${a}:${b}`;
  if (pathCache.has(key)) return pathCache.get(key);
  let result = null;
  if (passable(game, kind, a) && passable(game, kind, b)) {
    const prev = new Int32Array(MAP_W * MAP_H).fill(-1);
    prev[a] = a;
    const queue = [a];
    for (let head = 0; head < queue.length; head += 1) {
      const cur = queue[head];
      if (cur === b) break;
      const cx = cur % MAP_W;
      const cy = (cur - cx) / MAP_W;
      for (const [dx, dy] of DIRS) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
        const ni = tileIndex(nx, ny);
        if (prev[ni] !== -1 || !passable(game, kind, ni)) continue;
        prev[ni] = cur;
        queue.push(ni);
      }
    }
    if (prev[b] !== -1) {
      result = [b];
      for (let cur = b; cur !== a; cur = prev[cur]) result.push(prev[cur]);
      result.reverse();
    }
  }
  pathCache.set(key, result);
  return result;
}

export function vehicleKindForStation(kind) {
  return kind === 'rail' ? 'train' : kind === 'truck' ? 'truck' : 'ship';
}

/** Total length in tiles of a route's loop through its stops, or null when a leg is unreachable. */
export function routeLength(game, route) {
  let total = 0;
  for (let s = 0; s < route.stops.length; s += 1) {
    const a = game.net.stations[route.stops[s]];
    const b = game.net.stations[route.stops[(s + 1) % route.stops.length]];
    const path = findPath(game, route.kind, tileIndex(a.x, a.y), tileIndex(b.x, b.y));
    if (!path) return null;
    total += path.length - 1;
  }
  return total;
}

export function isBridge(game, i) {
  return game.map.terrain[i] === T.RIVER && (game.net.rail[i] || game.net.road[i]);
}
