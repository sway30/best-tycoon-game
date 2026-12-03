// The Industrial Research tree: six nodes in three tiers joined by their prerequisites, with
// cost, days, progress and a start button on each.
import { RESEARCH } from './config.js';
import { researchState } from './research.js';
import { button, meter, shortMoney } from './ui-kit.js';

/** Where each node sits in the tree, as percentages of the board: [left, top]. */
const SPOTS = { diesel: [0, 0], bulk: [0, 35], economy: [0, 70], signals: [35.5, 0], bridges: [35.5, 70], containers: [71, 17] };
const NODE_W = 29;
const NODE_H = 30;

function connectors(game) {
  return RESEARCH.flatMap((node) => node.needs.map((need) => {
    const [x1, y1] = SPOTS[need];
    const [x2, y2] = SPOTS[node.id];
    const ax = x1 + NODE_W;
    const ay = y1 + NODE_H / 2;
    const by = y2 + NODE_H / 2;
    const done = game.research.done.has(need);
    return `<path d="M${ax} ${ay}C${ax + 4} ${ay} ${x2 - 4} ${by} ${x2} ${by}" class="${done ? 'done' : ''}"/>`;
  })).join('');
}

function nodeCard(game, node) {
  const state = researchState(game, node);
  const [x, y] = SPOTS[node.id];
  let action;
  if (state === 'done') action = '<span class="maxed">✓ Complete</span>';
  else if (state === 'active') action = `${meter(game.research.progress, '#2a78d6')} <small>${Math.round(game.research.progress * 100)}%</small>`;
  else if (state === 'locked') action = `<small>Needs ${node.needs.map((id) => RESEARCH.find((n) => n.id === id).name).join(' + ')}</small>`;
  else action = button(`Research ${shortMoney(node.cost)}`, 'research', node.id, { cls: 'go mini', disabled: Boolean(game.research.active) || (game.mode !== 'sandbox' && game.money < node.cost) });
  return `<div class="node ${state}" style="left:${x}%;top:${y}%;width:${NODE_W}%;height:${NODE_H}%"><b>${node.name}</b><p>${node.text}</p><small>${shortMoney(node.cost)} · ${node.days} days</small><div>${action}</div></div>`;
}

export function renderResearch(app) {
  const { game } = app;
  const active = RESEARCH.find((n) => n.id === game.research.active);
  return `<h3>Industrial research <small>${game.research.done.size}/${RESEARCH.length} complete${active ? ` · working on ${active.name}` : ''}</small></h3>
    <p><small>One project at a time. Close this window to let the days pass.</small></p>
    <div class="tree"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${connectors(game)}</svg>${RESEARCH.map((n) => nodeCard(game, n)).join('')}</div>`;
}
