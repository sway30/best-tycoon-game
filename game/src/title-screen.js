// The title screen over the live valley (mode choice, how to play, what you can build), the
// help card and the end-of-game result.
import { INDUSTRY, MODES, PLOT_BUILDINGS } from './config.js';
import { companyValue } from './finance.js';
import { button, icon, money, shortMoney } from './ui-kit.js';

export function renderTitle() {
  const modes = Object.entries(MODES).map(([id, m]) => button(`<b>${m.name}</b><small>${m.text}</small><em>${id === 'sandbox' ? 'Free build' : `Start with ${shortMoney(m.money)}`}</em>`, 'newgame', id, { cls: `mode mode-${id}` })).join('');
  const plots = PLOT_BUILDINGS.map((b) => `<span class="build-tag"><span class="swatch swatch-${b.kind}"></span>${INDUSTRY[b.kind].name} <b>${shortMoney(b.cost)}</b></span>`).join('');
  return `<div class="title-banner"><div class="logo"><span>HARBORLINE</span><span>TYCOON</span></div>
      <p>Lay rail, roads and sea lanes. Feed the factories. Grow a coastal empire.</p></div>
    <div class="title-foot"><div class="modes">${modes}</div>
      <div class="build-tags">${plots}</div>
      <p class="hint">Trains · Trucks · Tugboats · Contracts · Research · Quarterly ledger</p></div>`;
}

export function renderHelp() {
  const keys = [['V R H S T', 'Select, Rail, Road, Station, Truck stop'], ['K D F L X', 'Dock, Depot, Factory, Route, Clear'], ['Space 1 2 3', 'Pause and speed'], ['B J C U', 'Ledger, Research, Contracts, Crew'], ['Arrows + −', 'Pan and zoom (or drag and wheel)'], ['M · Esc', 'Mute · close or cancel']]
    .map(([k, v]) => `<tr><td><kbd>${k}</kbd></td><td>${v}</td></tr>`).join('');
  return `<div class="cols"><section><h3>Your first line</h3><ol class="steps">
      <li><b>Lay track</b> with Rail or Road: drag, or tap one end then the other.</li>
      <li><b>Place stations</b> (or truck stops, or docks) within 3 tiles of a producer and a buyer.</li>
      <li><b>Add a depot</b> on the line.</li>
      <li><b>Route tool</b>: pick the stops in order, create, then buy a vehicle.</li>
      <li><b>Process goods</b>: a Sawmill or Foundry on a plot turns raw cargo into rich cargo.</li></ol>
      <p><small>Longer trips pay more. Fast delivery pays more. Flooded buyers pay less.</small></p></section>
    <section><h3>Controls</h3><table class="keys">${keys}</table><p><small>Touch: drag to pan, pinch to zoom, tap to build.</small></p>${button('New company', 'quit', '', { cls: 'danger' })}</section></div>`;
}

export function renderOutcome(app) {
  const { game } = app;
  const o = game.outcome;
  return `<div class="result ${o.won ? 'won' : 'lost'}"><h2>${o.won ? 'Harbor magnate!' : 'Final whistle'}</h2><p>${o.reason}</p>
    <div class="stats"><span><b>${money(companyValue(game))}</b>company value</span><span><b>${Math.round(game.stats.delivered).toLocaleString('en-US')}</b>cargo delivered</span>
    <span><b>${game.vehicles.length}</b>vehicles</span><span><b>${game.stats.contractsWon}</b>contracts won</span></div>
    <div class="row">${button(`${icon('play', 14)} Keep playing`, 'continue', '', { cls: 'go' })}${button('New company', 'quit', '')}</div></div>`;
}

/** The first-steps checklist shown to new companies until every step is done or it is dismissed. */
export function renderChecklist(app) {
  const { game } = app;
  const steps = [
    ['Lay rail or road from a producer to a buyer', game.stats.built > 0],
    ['Place two stations beside them', game.net.stations.length >= 2],
    ['Add a depot on the line (docks need none)', game.net.depots.length > 0],
    ['Route tool: pick stops, then buy a vehicle', game.vehicles.length > 0],
    ['Open a factory on an empty plot', game.map.plots.some((p) => p.built !== null)],
  ];
  if (app.checklistHidden || steps.every(([, done]) => done)) return '';
  return `<div class="checklist"><div class="card-head"><b>First steps</b>${button(icon('close', 10), 'hidechecklist', '', { cls: 'sq' })}</div>
    <ul>${steps.map(([text, done]) => `<li class="${done ? 'done' : ''}">${done ? '✓' : '○'} ${text}</li>`).join('')}</ul>
    <small>Easy start: Road from Grain Farm to ${game.map.cityName} City.</small></div>`;
}
