// Mouse, touch and keyboard. One pointer taps, pans or drags out a track line; two pointers
// pinch-zoom and pan; the wheel zooms about the cursor; keys pick tools, speed and windows.
import { panBy, screenToWorld, zoomAt } from './camera.js';
import { TOOLS } from './hud.js';
import { LINE_TOOLS, clearPreview, commitLine, previewLine, tapTile, tileOf, updateHover } from './tools.js';

const DRAG_SLOP = 8;
const PAN_STEP = 60;
const MODAL_KEYS = { KeyB: 'company', KeyJ: 'research', KeyC: 'contracts', KeyU: 'crew' };

export function bindInput(canvas, app, actions) {
  const pointers = new Map();
  let drag = null;
  let pinch = null;

  const worldAt = (event) => screenToWorld(app.cam, event.clientX, event.clientY);
  const screenOf = (event) => ({ x: event.clientX, y: event.clientY });

  function pinchState() {
    const [a, b] = [...pointers.values()];
    return { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  canvas.addEventListener('pointerdown', (event) => {
    app.audio.unlock();
    if (app.screen !== 'play' || app.modal) return;
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, screenOf(event));
    if (pointers.size === 2) {
      drag = null;
      clearPreview(app);
      pinch = pinchState();
      return;
    }
    const line = LINE_TOOLS.includes(app.view.tool) && event.button === 0;
    drag = { x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY, moved: false, line, button: event.button, tile: tileOf(worldAt(event)) };
  });

  canvas.addEventListener('pointermove', (event) => {
    if (app.screen !== 'play') return;
    if (pointers.has(event.pointerId)) pointers.set(event.pointerId, screenOf(event));
    if (pinch && pointers.size >= 2) {
      const next = pinchState();
      zoomAt(app.cam, next.x, next.y, next.dist / pinch.dist);
      panBy(app.cam, next.x - pinch.x, next.y - pinch.y);
      pinch = next;
      return;
    }
    if (!drag) {
      if (event.pointerType === 'mouse') updateHover(app, tileOf(worldAt(event)), screenOf(event));
      return;
    }
    if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > DRAG_SLOP) drag.moved = true;
    if (!drag.moved) return;
    if (drag.line) previewLine(app, drag.tile, tileOf(worldAt(event)), screenOf(event));
    else panBy(app.cam, event.clientX - drag.lastX, event.clientY - drag.lastY);
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
  });

  function release(event, cancelled) {
    pointers.delete(event.pointerId);
    if (pinch) {
      if (pointers.size === 0) pinch = null;
      return;
    }
    if (!drag) return;
    const finished = drag;
    drag = null;
    if (cancelled) {
      clearPreview(app);
      return;
    }
    if (finished.moved) {
      if (finished.line) {
        app.view.anchor = null;
        commitLine(app, finished.tile, tileOf(worldAt(event)));
      }
    } else if (finished.button === 2) {
      app.view.anchor = null;
      clearPreview(app);
    } else if (finished.button === 0) tapTile(app, worldAt(event));
    if (event.pointerType !== 'mouse') app.view.hover = null;
    app.ui.refresh();
  }

  canvas.addEventListener('pointerup', (event) => release(event, false));
  canvas.addEventListener('pointercancel', (event) => release(event, true));
  canvas.addEventListener('pointerleave', () => {
    if (!drag) app.view.hover = null;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (app.screen === 'play' && !app.modal) zoomAt(app.cam, event.clientX, event.clientY, Math.exp(-event.deltaY * 0.0015));
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || app.screen !== 'play') return;
    app.audio.unlock();
    const code = event.code;
    const tool = TOOLS.find((t) => code === `Key${t.key}`);
    const pan = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[code];
    if (code === 'Escape') actions.escape();
    else if (code === 'KeyM') actions.mute();
    else if (MODAL_KEYS[code]) actions.toggle(MODAL_KEYS[code]);
    else if (event.key === '?') actions.toggle('help');
    else if (app.modal) return;
    else if (code === 'Space') actions.togglepause();
    else if (/^(Digit|Numpad)[123]$/.test(code)) actions.speed(code.slice(-1));
    else if (tool) actions.tool(tool.id);
    else if (pan) panBy(app.cam, pan[0] * PAN_STEP, pan[1] * PAN_STEP);
    else if (code === 'Equal' || code === 'NumpadAdd') actions.zoom('in');
    else if (code === 'Minus' || code === 'NumpadSubtract') actions.zoom('out');
    else return;
    event.preventDefault();
    app.ui.refresh();
  });
}
