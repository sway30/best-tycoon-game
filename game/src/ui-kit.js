// Shared bits of the interface: money and number formatting, buttons, meters, cargo chips, inline
// SVG icons (no emoji or web fonts needed) and an innerHTML setter that only touches the page when
// something changed and keeps scroll positions.
import { CARGO } from './config.js';

export function money(v) {
  const n = Math.round(v);
  return `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('en-US')}`;
}

export function shortMoney(v) {
  const sign = v < 0 ? '−' : '';
  const a = Math.abs(v);
  if (a >= 1e6) return `${sign}$${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1)}M`;
  if (a >= 1e4) return `${sign}$${Math.round(a / 1000)}k`;
  if (a >= 1000) return `${sign}$${(a / 1000).toFixed(1).replace('.0', '')}k`;
  return `${sign}$${Math.round(a)}`;
}

export function esc(text) {
  return String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

/** A button that reports `act` (with optional comma separated args) to the action table. */
export function button(label, act, args = '', opts = {}) {
  const cls = ['btn', opts.cls].filter(Boolean).join(' ');
  const title = opts.title ? ` title="${esc(opts.title)}"` : '';
  return `<button type="button" class="${cls}" data-act="${act}" data-args="${args}"${opts.disabled ? ' disabled' : ''}${title}>${label}</button>`;
}

export function meter(fraction, color = '#22b566') {
  const w = Math.round(Math.max(0, Math.min(1, fraction)) * 100);
  return `<span class="meter"><span style="width:${w}%;background:${color}"></span></span>`;
}

export function ratingColor(r) {
  return r >= 0.65 ? '#1f9d55' : r >= 0.4 ? '#e8a100' : '#d93a2b';
}

export function cargoChip(cargo, text = CARGO[cargo].name) {
  return `<span class="cargo"><i style="background:${CARGO[cargo].color}"></i>${text}</span>`;
}

const PATHS = {
  select: '<path d="M6 3l13 8-6 1.5 3.5 6.5-3 1.6-3.5-6.6L6 18z" fill="currentColor"/>',
  rail: '<path d="M7 2v20M17 2v20M4 6h16M4 11h16M4 16h16M4 21h16" stroke="currentColor" stroke-width="2" fill="none"/>',
  road: '<path d="M7 3L3 21M17 3l4 18" stroke="currentColor" stroke-width="2.4" fill="none"/><path d="M12 4v3M12 10v4M12 17v4" stroke="currentColor" stroke-width="2"/>',
  station: '<path d="M2 10l10-7 10 7v2H2zM5 12v9h14v-9h-4v9h-2v-9h-2v9H9v-9z" fill="currentColor"/>',
  stop: '<path d="M3 6h12v10H3zM15 9h4l2 3v4h-6z" fill="currentColor"/><circle cx="7" cy="18" r="2.4" fill="currentColor"/><circle cx="17" cy="18" r="2.4" fill="currentColor"/>',
  dock: '<circle cx="12" cy="5" r="2.4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7v13M7 11h10M4 14c0 4 4 6 8 6s8-2 8-6" stroke="currentColor" stroke-width="2" fill="none"/>',
  depot: '<path d="M3 9l9-6 9 6v12H3zm5 12h8v-7a4 4 0 00-8 0z" fill="currentColor" fill-rule="evenodd"/>',
  factory: '<path d="M2 21V10l6 4v-4l6 4V3h5l1 18z" fill="currentColor"/>',
  route: '<circle cx="5" cy="18" r="3" fill="currentColor"/><circle cx="19" cy="6" r="3" fill="currentColor"/><path d="M8 18h7a3 3 0 000-6H9a3 3 0 010-6h7" stroke="currentColor" stroke-width="2" fill="none" stroke-dasharray="3 2"/>',
  bulldoze: '<path d="M3 4h2l1 9h9v-3h4l2 5v3H3zM2 20h20v2H2z" fill="currentColor"/>',
  pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor"/>',
  play: '<path d="M7 4l13 8-13 8z" fill="currentColor"/>',
  fast: '<path d="M2 5l10 7-10 7zM12 5l10 7-10 7z" fill="currentColor"/>',
  faster: '<path d="M0 6l8 6-8 6zM8 6l8 6-8 6zM16 6l8 6-8 6z" fill="currentColor"/>',
  sound: '<path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor"/><path d="M16 8c2 2 2 6 0 8M19 5c4 4 4 10 0 14" stroke="currentColor" stroke-width="2" fill="none"/>',
  muted: '<path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor"/><path d="M16 9l6 6M22 9l-6 6" stroke="currentColor" stroke-width="2"/>',
  plus: '<path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z" fill="currentColor"/>',
  minus: '<path d="M4 10h16v4H4z" fill="currentColor"/>',
  fleet: '<path d="M4 4h16v12H4zm2 2v4h12V6zM7 18a2 2 0 100 .1M17 18a2 2 0 100 .1" fill="currentColor" fill-rule="evenodd"/><circle cx="8" cy="19" r="2" fill="currentColor"/><circle cx="16" cy="19" r="2" fill="currentColor"/>',
  research: '<path d="M9 3h6v2h-1v5l6 9a2 2 0 01-2 3H6a2 2 0 01-2-3l6-9V5H9z" fill="currentColor"/>',
  contract: '<path d="M5 2h11l4 4v16H5zm3 8h9v2H8zm0 4h9v2H8zm0 4h6v2H8z" fill="currentColor" fill-rule="evenodd"/>',
  crew: '<circle cx="8" cy="8" r="3.5" fill="currentColor"/><circle cx="17" cy="9" r="3" fill="currentColor"/><path d="M1 21c0-5 3-7 7-7s7 2 7 7zM14 21c0-3-1-5-2-6 5-2 11 0 11 6z" fill="currentColor"/>',
  help: '<circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M9 9c0-4 7-4 6 0-.5 2-3 2-3 5M12 17v1" stroke="#fff" stroke-width="2.4" fill="none"/>',
  close: '<path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>',
};

export function icon(name, size = 20) {
  return `<svg class="ico" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${PATHS[name]}</svg>`;
}

export function setHtml(el, html) {
  if (el.lastHtml === html) return;
  const scrolls = [...el.querySelectorAll('[data-scroll]')].map((node) => [node.dataset.scroll, node.scrollTop]);
  const active = el.contains(document.activeElement) ? document.activeElement : null;
  el.innerHTML = html;
  if (active?.dataset.act) {
    const replacement = [...el.querySelectorAll('[data-act]')].find(node =>
      node.dataset.act === active.dataset.act && node.dataset.args === active.dataset.args);
    replacement?.focus({ preventScroll: true });
  }
  el.lastHtml = html;
  for (const [key, top] of scrolls) {
    const node = el.querySelector(`[data-scroll="${key}"]`);
    if (node) node.scrollTop = top;
  }
}
