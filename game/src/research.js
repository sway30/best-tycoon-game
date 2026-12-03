// The six-node Industrial Research tree: one project at a time, paid up front, finished after its
// days pass; a node opens once the nodes it needs are done.
import { RESEARCH } from './config.js';
import { pay } from './finance.js';

export function createResearch() {
  return { done: new Set(), active: null, progress: 0 };
}

export function researchState(game, node) {
  if (game.research.done.has(node.id)) return 'done';
  if (game.research.active === node.id) return 'active';
  if (!node.needs.every((id) => game.research.done.has(id))) return 'locked';
  return 'open';
}

export function startResearch(game, id) {
  const node = RESEARCH.find((n) => n.id === id);
  if (!node || game.research.active || researchState(game, node) !== 'open') return false;
  if (!pay(game, 'research', node.cost)) return false;
  game.research.active = id;
  game.research.progress = 0;
  game.notify(`Research started: ${node.name} (${node.days} days).`, 'info');
  return true;
}

export function tickResearch(game) {
  const r = game.research;
  if (!r.active) return;
  const node = RESEARCH.find((n) => n.id === r.active);
  r.progress += 1 / node.days;
  if (r.progress >= 1) {
    r.done.add(node.id);
    r.active = null;
    r.progress = 0;
    game.notify(`Breakthrough: ${node.name}! ${node.text}`, 'good');
    game.fx.push({ type: 'research' });
  }
}
