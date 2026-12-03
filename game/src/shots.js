// The scenes behind ?shot=title|network|company|mobile: the game's own rules build a company and
// play it forward, then the frame loop runs without a clock until coins are landing, so each
// screenshot is a real moment of the game that the same seed reproduces.
import { worldToScreen } from './camera.js';
import { TILE } from './config.js';
import { createGame } from './game-state.js';
import { buildShowcase } from './scenario.js';
import { startResearch } from './research.js';
import { runFor } from './sim.js';
import { select } from './tools.js';

const FRAME = 1 / 30;

function company(stage, days) {
  const game = createGame(stage.seed, 'campaign');
  buildShowcase(game, days);
  if (!game.research.active) startResearch(game, 'bulk');
  runFor(game, 24);
  // Freight pays in lumps: play on to a month that closed in the black before taking the picture.
  const lastMonth = () => game.finance.months[game.finance.months.length - 1];
  for (let k = 0; k < 360 && !(lastMonth().profit > 8000); k += 1) runFor(game, 1.6);
  game.outcome = null;
  game.fx.length = 0;
  game.events.length = 0;
  stage.reset(game, 'play');
  stage.app.checklistHidden = true;
  return game;
}

/** Whether a fresh profit popup sits inside the open part of the screen. */
function inView(app, p) {
  const s = worldToScreen(app.cam, p.x, p.y);
  const right = app.view.selected ? app.cam.w - 320 : app.cam.w - 30;
  return p.text.startsWith('+') && p.life > 0.15 && p.life < 1 && s.x > 30 && s.x < right && s.y > 150 && s.y < app.cam.h - 150;
}

function trainInView(app) {
  return app.game.vehicles.some((v) => {
    const s = worldToScreen(app.cam, v.x, v.y);
    return v.kind === 'train' && v.state === 'run' && s.x > 60 && s.x < app.cam.w - 40 && s.y > 150 && s.y < app.cam.h - 180;
  });
}

/** Run the live loop until `wanted` fresh profit popups (and, if asked, a train) are on screen. */
function liven(stage, wanted, needTrain = false) {
  const { app } = stage;
  for (let k = 0; k < 1800; k += 1) {
    runFor(app.game, FRAME);
    stage.animate(FRAME);
    if (k > 90 && (!needTrain || trainInView(app)) && app.fx.popups.filter((p) => inView(app, p)).length >= wanted) break;
  }
  app.game.outcome = null;
}

function centreOn(stage, kinds, zoom, dx = 0, dy = 0) {
  const parts = stage.app.game.map.industries.filter((i) => kinds.includes(i.kind));
  const x = parts.reduce((s, i) => s + (i.x + i.w / 2) * TILE, 0) / parts.length;
  const y = parts.reduce((s, i) => s + (i.y + i.h / 2) * TILE, 0) / parts.length;
  stage.lookAt(x + dx, y + dy, zoom);
}

const SCENES = {
  title(stage) {
    stage.showTitle();
    liven(stage, 2);
  },
  network(stage) {
    const game = company(stage, 170);
    centreOn(stage, ['port', 'city', 'foundry', 'sawmill'], 1.04, 60, -6);
    const plot = game.map.plots.find((p) => p.built === null);
    if (plot) select(stage.app, { type: 'plot', id: plot.id });
    liven(stage, 3);
  },
  company(stage) {
    company(stage, 400);
    stage.overview();
    liven(stage, 1);
    stage.app.modal = 'company';
    stage.app.resumeSpeed = 1;
    stage.app.game.time.speed = 0;
  },
  mobile(stage) {
    company(stage, 200);
    centreOn(stage, ['city', 'windfarm', 'port'], 0.95, 4, 0);
    liven(stage, 1, true);
    const port = stage.app.game.map.industries.find(ind => ind.kind === 'port');
    select(stage.app, { type: 'industry', id: port.id });
  },
};

export function stageShot(name, stage) {
  (SCENES[name] ?? SCENES.title)(stage);
  stage.app.toasts.length = Math.min(stage.app.toasts.length, name === 'mobile' ? 1 : 2);
  let painted = 0;
  let clock = 12.4;
  function frame() {
    stage.paint(clock);
    stage.app.ui.refresh();
    painted += 1;
    clock += 0.001;
    if (painted < 3) requestAnimationFrame(frame);
    else window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}
