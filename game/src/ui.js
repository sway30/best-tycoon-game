// The interface controller: owns the page's overlay elements, re-renders them a few times a
// second (only what changed), shows the modal windows and the notice feed, and routes every
// button press to the action table.
import { renderContracts, renderCrew } from './business-panel.js';
import { renderFleet } from './fleet-panel.js';
import { renderHud, renderToolbar } from './hud.js';
import { renderSide } from './inspector.js';
import { renderLedger } from './ledger-panel.js';
import { renderResearch } from './research-panel.js';
import { renderChecklist, renderHelp, renderOutcome, renderTitle } from './title-screen.js';
import { button, esc, icon, money, setHtml } from './ui-kit.js';
import { companyValue } from './finance.js';

const TABS = [['company', 'Fleet & Ledger'], ['research', 'Research'], ['contracts', 'Contracts & Market'], ['crew', 'Crew & Clients'], ['help', 'Help']];

function renderCompany(app) {
  const { game } = app;
  const month = game.finance.months.at(-1);
  const metrics = [[month ? 'Last month’s profit' : 'Closed months', month ? money(month.profit) : '0'], ['Fleet in service', game.vehicles.length], ['Cargo delivered', Math.floor(game.stats.delivered).toLocaleString('en-US')]];
  return `<header class="balance-strip">${metrics.map(([label, value]) => `<div><small>${label}</small><b>${value}</b></div>`).join('')}</header><div class="company"><section class="ledger">${renderLedger(app)}</section>
    <section class="fleet-side">${renderFleet(app)}</section>
    <section class="people">${renderCrew(app, true)}<div class="summary">Cash <b>${money(game.money)}</b> · Company value <b>${money(companyValue(game))}</b> · Delivered <b>${Math.round(game.stats.delivered).toLocaleString('en-US')}</b></div></section></div>`;
}

const PANELS = { company: renderCompany, research: renderResearch, contracts: renderContracts, crew: (app) => renderCrew(app), help: renderHelp };

function renderModal(app) {
  if (!app.modal) return '';
  const tabs = TABS.map(([id, label]) => button(label, 'open', id, { cls: `tab${app.modal === id ? ' on' : ''}` })).join('');
  return `<div class="window win-${app.modal}" role="dialog" aria-modal="true"><div class="window-head"><div class="tabs">${tabs}</div>${button(icon('close', 14), 'close', '', { cls: 'sq', title: 'Close (Esc)' })}</div>
    <div class="window-body" data-scroll="modal-${app.modal}">${PANELS[app.modal](app)}</div></div>`;
}

export function createUi(app, actions) {
  const pick = (id) => document.getElementById(id);
  const els = {
    hud: pick('hud'), toolbar: pick('toolbar'), side: pick('side'), feed: pick('feed'), checklist: pick('checklist'),
    modal: pick('modal'), title: pick('title'), outcome: pick('outcome'), hint: pick('hint'), status: pick('status'),
  };
  const dockSize = new ResizeObserver(() => {
    document.body.style.setProperty('--hud-height', els.hud.offsetHeight + 'px');
    document.body.style.setProperty('--dock-height', els.toolbar.offsetHeight + 'px');
  });
  dockSize.observe(els.hud);
  dockSize.observe(els.toolbar);
  let held = false;

  document.addEventListener('click', (event) => {
    const target = event.target.closest('[data-act]');
    if (!target || target.disabled) return;
    app.audio.unlock();
    const args = target.dataset.args ? target.dataset.args.split(',') : [];
    actions[target.dataset.act]?.(...args);
    refresh();
  });
  // Rebuilding a panel between press and release would swallow the click, so hold still meanwhile.
  document.addEventListener('pointerdown', (event) => {
    if (event.target.closest('[data-act]')) held = true;
  }, true);
  for (const type of ['pointerup', 'pointercancel']) {
    document.addEventListener(type, () => setTimeout(() => {
      held = false;
    }, 60), true);
  }

  function refresh() {
    const playing = app.screen === 'play';
    document.body.dataset.screen = app.screen;
    setHtml(els.title, app.screen === 'title' && !app.modal ? renderTitle(app) : '');
    setHtml(els.hud, playing ? renderHud(app) : '');
    setHtml(els.toolbar, playing ? renderToolbar(app) : '');
    setHtml(els.side, playing ? renderSide(app) : '');
    setHtml(els.checklist, playing && !app.modal && !els.side.lastHtml ? renderChecklist(app) : '');
    setHtml(els.modal, renderModal(app));
    setHtml(els.outcome, playing && app.game.outcome && !app.game.outcome.continued && !app.modal ? renderOutcome(app) : '');
    setHtml(els.hint, playing && app.hint && !app.modal ? esc(app.hint) : '');
    const now = performance.now();
    app.toasts = app.toasts.filter((t) => t.until > now);
    setHtml(els.feed, playing && !app.modal ? app.toasts.map((t) => `<div class="toast ${t.kind}">${esc(t.text)}</div>`).join('') : '');
    document.body.classList.toggle('has-side', Boolean(els.side.lastHtml));
    document.body.classList.toggle('has-hint', Boolean(els.hint.lastHtml));
    // On wide screens the side card covers the map's right edge: keep popups and labels clear of it.
    app.cam.insetRight = els.side.lastHtml && window.innerWidth > 760 ? els.side.offsetWidth + 16 : 0;
  }

  return {
    refresh,
    tick() {
      if (!held) refresh();
    },
    toast(text, kind = 'info', seconds = 5) {
      app.toasts.unshift({ text, kind, until: performance.now() + seconds * 1000 });
      app.toasts.length = Math.min(app.toasts.length, window.innerWidth < 600 ? 2 : 4);
    },
    announce(text) {
      els.status.textContent = text;
    },
    /** Where the coins should fly to, in screen pixels. */
    coinTarget() {
      const chip = document.getElementById('cash-chip');
      if (!chip) return null;
      const box = chip.getBoundingClientRect();
      return { x: box.left + 20, y: box.top + box.height / 2 };
    },
  };
}
