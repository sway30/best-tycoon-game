// Supply and demand: every buyer pays a price multiplier per cargo that sinks as you flood it and
// recovers over the days after, booms and slumps that move those targets, a drifting fuel price
// with forecast spikes, storms that slow the tugboats and harvest festivals at the farm.
import { CARGO_IDS, INDUSTRY } from './config.js';

const SATURATION = { city: 1100, port: 1500, sawmill: 2400, foundry: 2400 };

export function createMarket(map, rng) {
  const mult = {};
  const target = {};
  for (const ind of map.industries) {
    mult[ind.id] = {};
    target[ind.id] = {};
    for (const cargo of INDUSTRY[ind.kind].accepts) {
      target[ind.id][cargo] = 0.9 + rng() * 0.25;
      mult[ind.id][cargo] = target[ind.id][cargo];
    }
  }
  return {
    mult, target, fuel: 1, fuelTarget: 1, fuelSpike: 0, storm: 0, harvestBoost: 0,
    events: [], pending: [], history: [], nextEventDay: 14,
  };
}

export function registerBuyer(game, ind) {
  const m = game.market;
  m.mult[ind.id] = {};
  m.target[ind.id] = {};
  for (const cargo of INDUSTRY[ind.kind].accepts) {
    m.target[ind.id][cargo] = 1.05;
    m.mult[ind.id][cargo] = 1.15;
  }
}

export function priceMultiplier(game, ind, cargo) {
  return game.market.mult[ind.id]?.[cargo] ?? 1;
}

/** Deliveries push a buyer's price down; the more you ship at once, the further it falls. */
export function saturate(game, ind, cargo, amount) {
  const m = game.market.mult[ind.id];
  if (!m || m[cargo] === undefined) return;
  m[cargo] = Math.max(0.4, m[cargo] - amount / (SATURATION[ind.kind] ?? 1500));
}

/** The best price multiplier any buyer on the map offers for a cargo, for the market strip. */
export function bestQuote(game, cargo) {
  let best = 0;
  for (const ind of game.map.industries) best = Math.max(best, game.market.mult[ind.id]?.[cargo] ?? 0);
  return best;
}

function buyersOf(game, cargo) {
  return game.map.industries.filter((ind) => INDUSTRY[ind.kind].accepts.includes(cargo) && (ind.kind === 'city' || ind.kind === 'port'));
}

function startEvent(game) {
  const rng = game.rng;
  const day = Math.floor(game.time.day);
  const roll = rng();
  const m = game.market;
  if (roll < 0.34) {
    const cargo = rng.pick(['planks', 'steel', 'grain', 'pax']);
    const ind = rng.pick(buyersOf(game, cargo));
    const lift = 0.4 + rng() * 0.3;
    m.target[ind.id][cargo] += lift;
    m.events.push({ kind: 'boom', ind: ind.id, cargo, lift, until: day + 30 });
    game.notify(`Boom at ${ind.name}: ${cargo === 'pax' ? 'passenger fares' : `${cargo} prices`} +${Math.round(lift * 100)}% for 30 days!`, 'good');
  } else if (roll < 0.56) {
    const cargo = rng.pick(['grain', 'planks', 'steel']);
    const ind = rng.pick(buyersOf(game, cargo));
    m.target[ind.id][cargo] -= 0.35;
    m.events.push({ kind: 'slump', ind: ind.id, cargo, lift: -0.35, until: day + 25 });
    game.notify(`Slump: ${ind.name} pays 35% less for ${cargo} for 25 days.`, 'bad');
  } else if (roll < 0.76) {
    m.pending.push({ kind: 'fuel', day: day + 8 });
    game.notify(`Fuel forecast: prices jump ~45% from Day ${day + 8}. Lean routes win.`, 'warn');
  } else if (roll < 0.9) {
    m.pending.push({ kind: 'storm', day: day + 4 });
    game.notify(`Storm warning: tugboats at half speed from Day ${day + 4}.`, 'warn');
  } else {
    m.harvestBoost = 15;
    game.notify('Harvest festival! The Grain Farm doubles output for 15 days.', 'good');
  }
}

export function tickMarket(game) {
  const m = game.market;
  const day = Math.floor(game.time.day);
  for (const id of Object.keys(m.mult)) {
    for (const cargo of Object.keys(m.mult[id])) m.mult[id][cargo] += (m.target[id][cargo] - m.mult[id][cargo]) * 0.06;
  }
  m.events = m.events.filter((ev) => {
    if (day < ev.until) return true;
    m.target[ev.ind][ev.cargo] -= ev.lift;
    return false;
  });
  m.pending = m.pending.filter((p) => {
    if (day < p.day) return true;
    if (p.kind === 'fuel') {
      m.fuelSpike = 30;
      game.notify('Fuel spike! Running costs up for 30 days.', 'bad');
    } else {
      m.storm = 6;
      game.notify('Storm at sea! Tugboats crawl for 6 days.', 'bad');
    }
    return false;
  });
  if (m.fuelSpike > 0) m.fuelSpike -= 1;
  if (m.storm > 0) m.storm -= 1;
  if (m.harvestBoost > 0) m.harvestBoost -= 1;
  m.fuelTarget = Math.max(0.75, Math.min(1.3, m.fuelTarget + (game.rng() - 0.5) * 0.05));
  const goal = m.fuelTarget * (m.fuelSpike > 0 ? 1.45 : 1);
  m.fuel += (goal - m.fuel) * 0.25;
  if (day >= m.nextEventDay) {
    startEvent(game);
    m.nextEventDay = day + 16 + Math.floor(game.rng() * 14);
  }
}

/** Month-end snapshot of the average price multiplier per cargo, for the market sparkline. */
export function recordMarketMonth(game) {
  const row = {};
  for (const cargo of CARGO_IDS) {
    const quotes = [];
    for (const ind of game.map.industries) if (game.market.mult[ind.id]?.[cargo] !== undefined) quotes.push(game.market.mult[ind.id][cargo]);
    row[cargo] = quotes.length ? quotes.reduce((a, b) => a + b, 0) / quotes.length : 0;
  }
  game.market.history.push(row);
  if (game.market.history.length > 24) game.market.history.shift();
}
