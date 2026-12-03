// Industries and towns: daily production (seasonal for the farm), processing at the sawmill and
// foundry, handing cargo to the stations that serve them by station rating, accepting deliveries,
// and the city growing new houses as it is supplied.
import { CARGO_IDS, DAYS_PER_YEAR, INDUSTRY, STATION_CAP, T } from './config.js';

export function createIndustry(id, kind, x, y, name) {
  const def = INDUSTRY[kind];
  return {
    id, kind, name: name ?? def.name, x, y, w: def.w, h: def.h,
    output: 0, input: 0, growth: 0, level: 1,
    producedMonth: 0, movedMonth: 0, lastProduced: 0, lastMoved: 0,
    delivered: Object.fromEntries(CARGO_IDS.map((c) => [c, 0])),
  };
}

/** Industries whose footprint lies within `r` tiles (square) of tile x,y. */
export function industriesInRadius(map, x, y, r) {
  return map.industries.filter((ind) => ind.x <= x + r && ind.x + ind.w - 1 >= x - r && ind.y <= y + r && ind.y + ind.h - 1 >= y - r);
}

/** The industry that buys `cargo` at a station, or null when nothing in its catchment does. */
export function acceptorAt(game, station, cargo) {
  for (const id of station.served) {
    const ind = game.map.industries[id];
    if (INDUSTRY[ind.kind].accepts.includes(cargo)) return ind;
  }
  return null;
}

/** Whether any stop on a route can sell something another stop on it produces. */
export function routeCarries(game, stops) {
  return stops.some((from) => game.net.stations[from].served.some((id) => {
    const cargo = INDUSTRY[game.map.industries[id].kind].produces;
    return cargo !== null && stops.some((to) => to !== from && acceptorAt(game, game.net.stations[to], cargo));
  }));
}

export function producedCargo(ind) {
  return INDUSTRY[ind.kind].produces;
}

export function seasonIndex(day) {
  return Math.floor((day % DAYS_PER_YEAR) / 90);
}

export function windfarmCount(game) {
  return game.map.industries.filter((ind) => ind.kind === 'windfarm').length;
}

function warehouseNear(game, station) {
  return game.map.industries.some((ind) => ind.kind === 'warehouse' && Math.abs(ind.x + 1 - station.x) <= 5 && Math.abs(ind.y + 1 - station.y) <= 5);
}

export function stationCapacity(game, station) {
  return warehouseNear(game, station) ? STATION_CAP * 1.6 : STATION_CAP;
}

function produce(game, ind) {
  const def = INDUSTRY[ind.kind];
  if (!def.produces) return 0;
  if (def.converts) {
    const take = Math.min(ind.input, def.capacity * ind.level);
    ind.input -= take;
    return take * Object.values(def.converts)[0];
  }
  let amount = def.rate * (0.85 + game.rng() * 0.3);
  if (def.seasonal) amount *= def.seasonal[seasonIndex(game.time.day)] * (game.market.harvestBoost > 0 ? 1.8 : 1);
  if (ind.kind === 'city' || ind.kind === 'port') amount *= 1 + ind.growth * 0.05;
  return amount;
}

function rateStation(game, station) {
  const since = game.time.day - station.lastPickup;
  let rating = 0.28 + 0.6 * Math.max(0, 1 - since / 24);
  rating += game.staff.agent * 0.035;
  if (warehouseNear(game, station)) rating += 0.2;
  const waiting = CARGO_IDS.reduce((sum, c) => sum + station.waiting[c], 0);
  if (waiting > 260) rating -= 0.12;
  station.rating = Math.max(0.05, Math.min(0.98, rating));
}

/** One day of production, processing and pickup by the stations that have a route calling. */
export function tickIndustries(game) {
  const stations = game.net.stations.filter((st) => st.routes > 0);
  for (const st of stations) rateStation(game, st);
  for (const ind of game.map.industries) {
    const cargo = producedCargo(ind);
    if (!cargo) continue;
    const made = produce(game, ind);
    ind.producedMonth += made;
    const takers = stations.filter((st) => st.served.includes(ind.id));
    if (takers.length === 0 || made <= 0) continue;
    const best = Math.max(...takers.map((st) => st.rating));
    const total = takers.reduce((sum, st) => sum + st.rating, 0);
    const moved = made * best;
    ind.movedMonth += moved;
    for (const st of takers) {
      st.waiting[cargo] = Math.min(stationCapacity(game, st), st.waiting[cargo] + (moved * st.rating) / total);
    }
  }
}

/** Monthly rollover of the production figures the inspector shows. */
export function closeIndustryMonth(game) {
  for (const ind of game.map.industries) {
    ind.lastProduced = Math.round(ind.producedMonth);
    ind.lastMoved = Math.round(ind.movedMonth);
    ind.producedMonth = 0;
    ind.movedMonth = 0;
  }
}

function spawnHouse(game, city) {
  const map = game.map;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const x = city.x - 3 + Math.floor(game.rng() * (city.w + 6));
    const y = city.y - 3 + Math.floor(game.rng() * (city.h + 6));
    if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
    const i = y * map.w + x;
    if (map.occ[i] || game.net.rail[i] || game.net.road[i] || game.net.stationAt[i] >= 0) continue;
    if (map.terrain[i] !== T.GRASS && map.terrain[i] !== T.FOREST) continue;
    map.terrain[i] = T.GRASS;
    map.occ[i] = { type: 'house' };
    map.houses.push({ x, y, style: Math.floor(game.rng() * 4) });
    game.terrainDirty = true;
    return true;
  }
  return false;
}

/** Cargo arriving at an accepting industry: processors stock up, the city and port grow. */
export function receiveCargo(game, ind, cargo, amount) {
  ind.delivered[cargo] += amount;
  const def = INDUSTRY[ind.kind];
  if (def.converts) {
    ind.input += amount;
    return;
  }
  if (ind.kind === 'city' || ind.kind === 'port') {
    const before = Math.floor(ind.growth);
    ind.growth += amount / (cargo === 'pax' ? 900 : 380);
    if (ind.kind === 'city' && Math.floor(ind.growth) > before) {
      if (spawnHouse(game, ind)) game.notify(`${ind.name} is growing: a new block went up!`, 'good');
    }
  }
}
