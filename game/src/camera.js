// The view onto the valley: a centre point in world pixels and a zoom, converted to and from
// screen pixels, kept over the map, zoomed about the cursor or a pinch, and eased toward targets.
import { MAP_H, MAP_W, TILE } from './config.js';

export const ZOOM_MIN = 0.45;
export const ZOOM_MAX = 2.4;

export function createCamera() {
  return { x: (MAP_W * TILE) / 2, y: (MAP_H * TILE) / 2, zoom: 1, w: 1280, h: 720, insetTop: 0, insetBottom: 0, insetRight: 0 };
}

/**
 * Slide a label centred at x, `half` pixels each side, fully onto the screen. With `clearPanel`
 * it also stays left of the side card; labels that mark a place pass false, so they hide with it.
 */
export function keepOnScreen(cam, x, half, clearPanel = true) {
  if (x < -half || x > cam.w + half) return x;
  return Math.max(half, Math.min(cam.w - (clearPanel ? cam.insetRight : 0) - half, x));
}

export function worldToScreen(cam, wx, wy) {
  return { x: (wx - cam.x) * cam.zoom + cam.w / 2, y: (wy - cam.y) * cam.zoom + cam.h / 2 };
}

export function screenToWorld(cam, sx, sy) {
  return { x: (sx - cam.w / 2) / cam.zoom + cam.x, y: (sy - cam.h / 2) / cam.zoom + cam.y };
}

export function clampCamera(cam) {
  cam.zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, cam.zoom));
  const mw = MAP_W * TILE;
  const mh = MAP_H * TILE;
  const halfW = cam.w / 2 / cam.zoom;
  const halfH = cam.h / 2 / cam.zoom;
  cam.x = halfW * 2 >= mw ? mw / 2 : Math.max(halfW, Math.min(mw - halfW, cam.x));
  cam.y = halfH * 2 >= mh ? mh / 2 : Math.max(halfH - 60, Math.min(mh - halfH + 60, cam.y));
}

export function zoomAt(cam, sx, sy, factor) {
  const before = screenToWorld(cam, sx, sy);
  cam.zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, cam.zoom * factor));
  const after = screenToWorld(cam, sx, sy);
  cam.x += before.x - after.x;
  cam.y += before.y - after.y;
  clampCamera(cam);
}

export function panBy(cam, dxScreen, dyScreen) {
  cam.x -= dxScreen / cam.zoom;
  cam.y -= dyScreen / cam.zoom;
  clampCamera(cam);
}

/** Frame a world rectangle (pixels) in the visible area between the HUD and the toolbar. */
export function frameRect(cam, x, y, w, h) {
  const usableH = cam.h - cam.insetTop - cam.insetBottom;
  cam.zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Math.min(cam.w / w, usableH / h)));
  cam.x = x + w / 2;
  cam.y = y + h / 2 - (cam.insetTop - cam.insetBottom) / 2 / cam.zoom;
}
