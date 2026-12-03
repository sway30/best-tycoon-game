// The fleet: routes of 2-4 stops, buying trains, trucks and tugboats at a depot or dock, moving
// them tile by tile along the network, queueing at busy stations, unloading for pay, picking the
// best cargo to load, breakdowns, upgrades and the daily running costs.
import { CAPACITY_UPGRADE, CARGO, ENGINE_UPGRADE, MAP_W, ROUTE_COLORS, TILE, VEHICLES, BREAKDOWN_CHANCE, DAY_SECONDS } from './config.js';
import { earn, pay, spend } from './finance.js';
import { acceptorAt, receiveCargo, windfarmCount } from './industries.js';
import { priceMultiplier, saturate } from './market.js';
import { findPath, vehicleKindForStation } from './network.js';
import { recordDelivery } from './contracts.js';
import { tileIndex } from './mapgen.js';

const KIND_NAMES = { train: 'Line', truck: 'Haul', ship: 'Ferry' };

export function createRoute(game, stops) {
  const kind = vehicleKindForStation(game.net.stations[stops[0]].kind);
  const route = {
    id: game.routes.length,
    kind,
    stops: [...stops],
    color: ROUTE_COLORS[game.routes.length % ROUTE_COLORS.length],
    name: `${KIND_NAMES[kind]} ${game.routes.length + 1}`,
    profitYear: 0,
  };
  game.routes.push(route);
  for (const id of stops) game.net.stations[id].routes += 1;
  return route;
}

export function capacityOf(game, v) {
  const base = VEHICLES[v.model].capacity * (1 + v.capLevel * CAPACITY_UPGRADE.capBonus);
  return Math.round(base * (game.research.done.has('bulk') ? 1.35 : 1));
}

export function speedOf(game, v) {
  const model = VEHICLES[v.model];
  let speed = model.speed * (1 + v.engine * ENGINE_UPGRADE.speedBonus);
  if (v.kind === 'train') {
    if (game.research.done.has('diesel')) speed *= 1.15;
    if (game.research.done.has('signals')) speed *= 1.1;
  }
  if (v.kind === 'ship' && game.market.storm > 0) speed *= 0.5;
  return speed;
}

export function baysAt(game, station) {
  return game.research.done.has('signals') || station.kind === 'truck' ? 2 : 1;
}

export function tileCenter(i) {
  const x = i % MAP_W;
  return { x: (x + 0.5) * TILE, y: ((i - x) / MAP_W + 0.5) * TILE };
}

/** Can this route be served from a depot (or, for tugboats, its first dock)? Returns the spawn tile or null. */
export function spawnTileFor(game, route) {
  const first = game.net.stations[route.stops[0]];
  const target = tileIndex(first.x, first.y);
  if (route.kind === 'ship') return target;
  const depotKind = route.kind === 'train' ? 'rail' : 'road';
  for (const depot of game.net.depots) {
    if (depot.kind !== depotKind) continue;
    if (findPath(game, route.kind, tileIndex(depot.x, depot.y), target)) return tileIndex(depot.x, depot.y);
  }
  return null;
}

export function modelsFor(game, kind) {
  return Object.keys(VEHICLES).filter((id) => VEHICLES[id].kind === kind && (!VEHICLES[id].needs || game.research.done.has(VEHICLES[id].needs)));
}

export function buyVehicle(game, route, modelId) {
  const model = VEHICLES[modelId];
  const spawn = spawnTileFor(game, route);
  if (spawn === null) return { ok: false, why: route.kind === 'ship' ? 'No dock' : `Build a ${route.kind === 'train' ? 'rail' : 'road'} depot linked to this line first` };
  if (!pay(game, 'vehicles', model.cost)) return { ok: false, why: 'Not enough cash' };
  const c = tileCenter(spawn);
  const count = game.vehicles.filter((v) => v.model === modelId).length + 1;
  const v = {
    id: game.nextVehicleId++, model: modelId, kind: model.kind, name: `${model.name.split(' ')[0]} #${count}`,
    routeId: route.id, stopIdx: 0, path: [spawn], seg: 0, t: 0, x: c.x, y: c.y, angle: 0,
    state: 'run', timer: 0, cargo: null, engine: 0, capLevel: 0, value: model.cost * 0.85,
    profitYear: 0, profitLast: 0, lifetimeFreight: 0, commissioned: game.time.day, trips: 0, age: 0, trail: [{ x: c.x, y: c.y }], queueAt: -1, flash: 0,
  };
  planLeg(game, v, spawn);
  game.vehicles.push(v);
  game.fx.push({ type: 'build', x: c.x, y: c.y });
  return { ok: true, vehicle: v };
}

export function sellVehicle(game, v) {
  game.money += Math.round(v.value);
  leaveStation(game, v);
  game.vehicles = game.vehicles.filter((o) => o !== v);
}

/** Close a route: its vehicles are sold and its stations freed. Ids stay put, so it is only flagged. */
export function deleteRoute(game, route) {
  for (const v of game.vehicles.filter((o) => o.routeId === route.id)) sellVehicle(game, v);
  for (const id of route.stops) game.net.stations[id].routes -= 1;
  route.removed = true;
}

/** Realized freight per operating second. A proposed throughput increase assumes
 * the route continues to carry the same mix of cargo with sufficient supply. */
export function freightRate(game, v) {
  const seconds = (game.time.day - v.commissioned) * DAY_SECONDS;
  return seconds > 0 ? v.lifetimeFreight / seconds : 0;
}

export function upgradeYield(game, v, which) {
  const attribute = which === 'engine' ? 'engine' : 'capLevel';
  const throughput = which === 'engine' ? speedOf : capacityOf;
  const upgraded = { ...v, [attribute]: v[attribute] + 1 };
  return freightRate(game, v) * (throughput(game, upgraded) / throughput(game, v) - 1);
}

export function upgradeCost(v, which) {
  const model = VEHICLES[v.model];
  const level = which === 'engine' ? v.engine : v.capLevel;
  const factor = which === 'engine' ? ENGINE_UPGRADE.costFactor : CAPACITY_UPGRADE.costFactor;
  return Math.round(model.cost * factor * (level + 1));
}

export function upgradeVehicle(game, v, which) {
  const max = which === 'engine' ? ENGINE_UPGRADE.max : CAPACITY_UPGRADE.max;
  const level = which === 'engine' ? v.engine : v.capLevel;
  if (level >= max) return false;
  const cost = upgradeCost(v, which);
  if (!pay(game, 'vehicles', cost)) return false;
  if (which === 'engine') v.engine += 1;
  else v.capLevel += 1;
  v.value += cost * 0.6;
  v.flash = 1;
  return true;
}

function planLeg(game, v, from) {
  const route = game.routes[v.routeId];
  const st = game.net.stations[route.stops[v.stopIdx]];
  const path = findPath(game, v.kind, from, tileIndex(st.x, st.y));
  v.path = path ?? [from];
  v.seg = 0;
  v.t = 0;
  v.stuck = !path;
}

function leaveStation(game, v) {
  if (v.queueAt >= 0) {
    const st = game.net.stations[v.queueAt];
    if (v.state === 'load') st.loading -= 1;
    else if (v.state === 'queue') st.queue -= 1;
    v.queueAt = -1;
  }
}

function fuelRate(game, v) {
  let rate = VEHICLES[v.model].fuel * game.market.fuel;
  if (game.research.done.has('economy')) rate *= 0.75;
  return rate * Math.max(0.64, 1 - 0.12 * windfarmCount(game));
}

function pushTrail(v) {
  const last = v.trail[v.trail.length - 1];
  if (Math.hypot(v.x - last.x, v.y - last.y) >= 4) {
    v.trail.push({ x: v.x, y: v.y });
    if (v.trail.length > 48) v.trail.shift();
  }
}

/** Point `back` pixels behind the vehicle along where it has been: wagons and queue spots. */
export function trailPoint(v, back) {
  let px = v.x;
  let py = v.y;
  let left = back;
  for (let k = v.trail.length - 1; k >= 0; k -= 1) {
    const q = v.trail[k];
    const d = Math.hypot(px - q.x, py - q.y);
    if (d >= left && d > 0) return { x: px + ((q.x - px) * left) / d, y: py + ((q.y - py) * left) / d, angle: Math.atan2(py - q.y, px - q.x) };
    left -= d;
    px = q.x;
    py = q.y;
  }
  return { x: px, y: py, angle: v.angle };
}

function moveAlong(game, v, dist) {
  let tiles = 0;
  while (dist > 0 && v.seg < v.path.length - 1) {
    const step = Math.min(dist, 1 - v.t);
    v.t += step;
    dist -= step;
    tiles += step;
    if (v.t >= 1 - 1e-9) {
      v.seg += 1;
      v.t = 0;
    }
  }
  const a = tileCenter(v.path[v.seg]);
  const b = v.seg < v.path.length - 1 ? tileCenter(v.path[v.seg + 1]) : a;
  const nx = a.x + (b.x - a.x) * v.t;
  const ny = a.y + (b.y - a.y) * v.t;
  if (nx !== v.x || ny !== v.y) v.angle = Math.atan2(ny - v.y, nx - v.x);
  v.x = nx;
  v.y = ny;
  pushTrail(v);
  if (tiles > 0) spend(game, 'fuel', tiles * fuelRate(game, v));
  return v.seg >= v.path.length - 1;
}

function deliver(game, v, st) {
  if (!v.cargo) return;
  const buyer = acceptorAt(game, st, v.cargo.type);
  if (!buyer) return;
  const from = game.net.stations[v.cargo.from];
  const dist = Math.max(8, Math.abs(from.x - st.x) + Math.abs(from.y - st.y));
  const days = game.time.day - v.cargo.day;
  const timely = Math.max(0.55, 1 - Math.max(0, days - 14) / 40);
  const bonus = game.research.done.has('containers') ? 1.25 : 1;
  const amount = v.cargo.amount;
  const income = Math.round(amount * CARGO[v.cargo.type].pay * dist * priceMultiplier(game, buyer, v.cargo.type) * timely * bonus);
  earn(game, v.cargo.type === 'pax' ? 'passengers' : 'cargo', income);
  saturate(game, buyer, v.cargo.type, amount);
  receiveCargo(game, buyer, v.cargo.type, amount);
  recordDelivery(game, buyer, v.cargo.type, amount);
  v.lifetimeFreight += income;
  v.profitYear += income;
  game.routes[v.routeId].profitYear += income;
  game.stats.delivered += amount;
  game.fx.push({ type: 'pay', x: st.x * TILE + TILE / 2, y: st.y * TILE, amount: income, cargo: v.cargo.type, kind: v.kind });
  v.cargo = null;
}

function load(game, v, st) {
  const route = game.routes[v.routeId];
  const cap = capacityOf(game, v);
  const others = route.stops.filter((id) => id !== st.id).map((id) => game.net.stations[id]);
  let pick = v.cargo?.type ?? null;
  if (!pick) {
    let most = 0.99;
    for (const cargo of Object.keys(st.waiting)) {
      if (st.waiting[cargo] > most && others.some((o) => acceptorAt(game, o, cargo))) {
        most = st.waiting[cargo];
        pick = cargo;
      }
    }
  }
  if (!pick) return 0;
  const room = cap - (v.cargo?.amount ?? 0);
  const take = Math.floor(Math.min(room, st.waiting[pick]));
  if (take <= 0) return 0;
  st.waiting[pick] -= take;
  st.lastPickup = game.time.day;
  if (v.cargo) v.cargo.amount += take;
  else v.cargo = { type: pick, amount: take, from: st.id, day: game.time.day };
  return take / cap;
}

function arrive(game, v) {
  const route = game.routes[v.routeId];
  const st = game.net.stations[route.stops[v.stopIdx]];
  v.queueAt = st.id;
  if (st.loading >= baysAt(game, st)) {
    v.state = 'queue';
    v.queueSlot = st.queue;
    st.queue += 1;
    return;
  }
  beginLoading(game, v, st);
}

function beginLoading(game, v, st) {
  st.loading += 1;
  v.state = 'load';
  deliver(game, v, st);
  const fill = load(game, v, st);
  const fast = game.research.done.has('containers') ? 0.5 : 1;
  v.timer = (0.9 + fill * 1.6) * fast;
  v.trips += 1;
}

function depart(game, v) {
  const route = game.routes[v.routeId];
  leaveStation(game, v);
  const here = v.path[v.path.length - 1];
  v.stopIdx = (v.stopIdx + 1) % route.stops.length;
  planLeg(game, v, here);
  v.state = 'run';
  if (v.kind === 'train' && game.rng() < 0.5) game.fx.push({ type: 'whistle', x: v.x, y: v.y });
}

/** Advance one vehicle by dt seconds of game time (already scaled by the speed setting). */
export function stepVehicle(game, v, dt) {
  if (v.flash > 0) v.flash = Math.max(0, v.flash - dt);
  if (v.state === 'broken') {
    v.timer -= dt;
    if (v.timer <= 0) v.state = v.resume ?? 'run';
    return;
  }
  if (v.state === 'queue') {
    const st = game.net.stations[v.queueAt];
    if (st.loading < baysAt(game, st)) {
      const ahead = game.vehicles.some((o) => o !== v && o.state === 'queue' && o.queueAt === st.id && o.queueSlot < v.queueSlot);
      if (!ahead) {
        st.queue -= 1;
        for (const o of game.vehicles) if (o.state === 'queue' && o.queueAt === st.id) o.queueSlot -= 1;
        beginLoading(game, v, st);
      }
    }
    return;
  }
  if (v.state === 'load') {
    v.timer -= dt;
    if (v.timer <= 0) depart(game, v);
    return;
  }
  if (v.stuck) {
    planLeg(game, v, v.path[v.seg]);
    if (v.stuck) return;
  }
  if (moveAlong(game, v, speedOf(game, v) * dt)) arrive(game, v);
}

/** Daily: wages, maintenance, ageing, depreciation and the odd breakdown. */
export function dailyFleetCosts(game) {
  for (const v of game.vehicles) {
    const model = VEHICLES[v.model];
    const depot = game.net.depots.find((d) => d.kind === (v.kind === 'train' ? 'rail' : 'road'));
    const workshop = depot ? depot.level : 0;
    spend(game, 'upkeep', model.upkeep * (1 - workshop * 0.12));
    spend(game, 'wages', model.wage);
    v.age += 1;
    v.value *= 0.9995;
    const risk = (BREAKDOWN_CHANCE * (1 + v.age / 720) * (1 - workshop * 0.25)) / (1 + 0.45 * game.staff.mechanic);
    if (v.state === 'run' && game.rng() < risk) {
      v.state = 'broken';
      v.resume = 'run';
      v.timer = DAY_SECONDS * 1.5;
      game.stats.breakdowns += 1;
      game.fx.push({ type: 'breakdown', x: v.x, y: v.y });
    }
  }
}

export function closeFleetYear(game) {
  for (const v of game.vehicles) {
    v.profitLast = v.profitYear;
    v.profitYear = 0;
  }
  for (const r of game.routes) r.profitYear = 0;
}
