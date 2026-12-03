// The port earns handling dues on a regular sailing. Local tenants add cargo volume,
// hoists shorten the turnaround, and certified exports earn a higher price per unit.
import { TILE } from './config.js';
import { earn, pay } from './finance.js';

export const DUES = { warehouse: 16, windfarm: 20, sawmill: 48, foundry: 76 };
const EQUIPMENT = {
  hoist: { name: 'Winch gears', price: 1200, max: 4 },
  hold: { name: 'Cargo holds', price: 1400, max: 5 },
  grade: { name: 'Export grading', price: 3600, max: 3 },
  foreman: { name: 'Shift foreman', price: 5200, max: 1 },
};

export function createQuay() {
  return { hoist: 0, hold: 0, grade: 0, foreman: 0, progress: 0, sailings: 0, tenants: 0, base: 18, legacy: 0 };
}

export function charter(q) {
  return q.tenants >= 3 ? 'Ocean charter' : q.tenants >= 1 ? 'Coastal charter' : 'Local charter';
}

export function sailing(q) {
  const seconds = 6 / (1 + q.hoist * 0.2);
  const units = (q.base + q.hold * 12) * 6;
  const premium = (1 + q.grade * 0.25) * (q.tenants >= 3 ? 1.2 : 1);
  const gross = units * premium * 1.25 ** q.legacy;
  const express = Math.round(gross / 5);
  const payout = gross + q.foreman * express;
  return { seconds, gross, express, payout, rate: payout / seconds };
}

export function tenantGain(q, kind) {
  const after = { ...q, base: q.base + DUES[kind], tenants: q.tenants + 1 };
  return sailing(after).rate - sailing(q).rate;
}

export function quayOffers(q) {
  return Object.entries(EQUIPMENT).map(([id, spec]) => {
    const level = q[id];
    const locked = id === 'grade' && q.tenants < 1 || id === 'foreman' && q.hold < 2;
    const cost = Math.round(spec.price * 1.85 ** level);
    const gain = sailing({ ...q, [id]: level + 1 }).rate - sailing(q).rate;
    const requirement = id === 'grade' ? 'Build a tenant' : 'Fit 2 cargo holds';
    return { id, name: spec.name, cost, gain, level, max: spec.max, locked, requirement };
  });
}

export function fitQuay(game, id) {
  const offer = quayOffers(game.quay).find(o => o.id === id);
  if (!offer || offer.locked || offer.level >= offer.max || !pay(game, 'construction', offer.cost)) return false;
  game.quay[id] += 1;
  return true;
}

function receive(game, amount) {
  const port = game.map.industries.find(i => i.kind === 'port');
  earn(game, 'quay', amount);
  game.fx.push({ type: 'pay', x: (port.x + 1.5) * TILE, y: port.y * TILE, amount });
}

export function loadExpress(game) {
  receive(game, sailing(game.quay).express);
}

export function tickQuay(game, dt) {
  const q = game.quay;
  const trip = sailing(q);
  q.progress += dt / trip.seconds;
  if (q.progress + 1e-10 < 1) return;
  q.progress = Math.max(0, q.progress - 1);
  q.sailings++;
  receive(game, trip.payout);
}
