// Boot and the one loop. The title screen plays over a live, already-built valley; a new company
// starts on empty land. ?seed=N fixes the map, ?shot=title|network|company|mobile stages a
// screenshot scene and sets window.__shotReady once it has been painted.
import { createActions } from './actions.js';
import { emitSmoke } from './ambient.js';
import { createAudio } from './audio.js';
import { clampCamera, createCamera } from './camera.js';
import { MAP_H, MAP_W, MODES, TILE } from './config.js';
import { drainGame } from './feedback.js';
import { createFx, updateFx } from './fx.js';
import { createGame } from './game-state.js';
import { bindInput } from './input.js';
import { createWorldRenderer } from './render.js';
import { buildShowcase } from './scenario.js';
import { stageShot } from './shots.js';
import { stepGame } from './sim.js';
import { createUi } from './ui.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const fixedSeed = Number.isInteger(seedParam) ? seedParam : null;
const nextSeed = () => fixedSeed ?? 1 + Math.floor(Math.random() * 1e9);

function freshView() {
  return { tool: 'select', selected: null, selectedRoute: null, plotMenu: null, draft: [], preview: null, previewScreen: null, hover: null, hoverOk: false, anchor: null };
}

const canvas = document.getElementById('world');
const app = {
  game: null, cam: createCamera(), view: freshView(), fx: createFx(), audio: createAudio(), ui: null,
  screen: 'title', modal: null, resumeSpeed: 1, toasts: [], hint: '', checklistHidden: false,
};
const renderer = createWorldRenderer(canvas);
const smokeClock = { smoke: 0, steam: 0 };

function isNarrow() {
  return app.cam.w < 700;
}

/** Centre the view on a map point (world pixels) at a zoom suited to the screen. */
function lookAt(x, y, zoom) {
  app.cam.x = x;
  app.cam.y = y;
  app.cam.zoom = zoom;
  clampCamera(app.cam);
}

function overview() {
  const cover = Math.max(app.cam.w / (MAP_W * TILE), app.cam.h / (MAP_H * TILE));
  lookAt((MAP_W * TILE) / 2, (MAP_H * TILE) / 2, isNarrow() ? 0.8 : cover);
}

function reset(game, screen) {
  app.game = game;
  app.screen = screen;
  app.modal = null;
  app.view = freshView();
  app.fx = createFx();
  app.toasts = [];
  app.hint = '';
  app.checklistHidden = false;
}

function showTitle() {
  const game = createGame(nextSeed(), 'sandbox');
  buildShowcase(game, 45);
  game.fx.length = 0;
  game.events.length = 0;
  reset(game, 'title');
  overview();
  // A little closer and pinned to the north edge, so the logo sits over the hills, not the town.
  if (!isNarrow()) {
    const zoom = app.cam.zoom * 1.12;
    lookAt(app.cam.x, app.cam.h / 2 / zoom, zoom);
  }
  app.ui.refresh();
}

function newGame(mode, legacy = 0) {
  const game = createGame(nextSeed(), mode);
  game.quay.legacy = legacy;
  reset(game, 'play');
  const port = game.map.industries.find(i => i.kind === 'port');
  app.view.selected = { type: 'industry', id: port.id };
  const city = game.map.industries.find((i) => i.kind === 'city');
  lookAt((port.x + 1) * TILE, (port.y + 1) * TILE, isNarrow() ? 0.86 : 1);
  app.audio.play('fanfare');
  app.ui.toast(`Welcome to ${city.name}. ${MODES[mode].text}`, 'good', 8);
  app.ui.refresh();
}

/** Everything that moves on screen besides the rules: smoke, popups, coins. */
function animate(dt) {
  if (app.game.time.speed > 0) emitSmoke(app.fx, app.game, smokeClock, dt);
  drainGame(app);
  const target = app.ui.coinTarget();
  if (target) app.fx.coinTarget = target;
  updateFx(app.fx, dt);
}

function paint(clock) {
  renderer.draw(app.game, app.cam, app.view, app.fx, clock);
}

app.ui = createUi(app, createActions(app, { newGame, showTitle }));

function resize() {
  renderer.resize(app.cam);
  clampCamera(app.cam);
}
window.addEventListener('resize', () => {
  resize();
  app.ui.refresh();
});
resize();
bindInput(canvas, app, createActions(app, { newGame, showTitle }));

function run() {
  showTitle();
  let last = performance.now();
  let clock = 0;
  let uiTimer = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(1, Math.max(0, (now - last) / 1000));
    const dt = Math.min(0.05, elapsed);
    last = now;
    clock += dt;
    stepGame(app.game, elapsed);
    animate(dt);
    paint(clock);
    uiTimer += dt;
    if (uiTimer > 0.2) {
      uiTimer = 0;
      app.ui.tick();
      document.getElementById('cash-chip')?.classList.toggle('bump', app.fx.bump > 0.35);
    }
  }
  requestAnimationFrame(frame);
}

// ?debug exposes the running state so play-tests can read it and aim at map tiles.
if (params.has('debug')) window.__harborline = app;

const shot = params.get('shot');
if (shot) stageShot(shot, { app, reset, overview, lookAt, showTitle, animate, paint, seed: fixedSeed ?? 3 });
else run();
