/* sabi.fit – UI-Grundlagen: Icons, Ebenen, Dialoge, Diagramme, Ziehen */
'use strict';
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const readJSON = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };

const IC = {
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', back: '<path d="M15 6l-6 6 6 6"/>', chev: '<path d="M9 6l6 6-6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', plus: '<path d="M12 5v14M5 12h14"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>', dots: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>', swap: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>',
  later: '<path d="M12 5v14M6 13l6 6 6-6"/>', skip: '<path d="M5 12h10M11 6l6 6-6 6M19 5v14"/>', trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>', pause: '<path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/>',
  dumbbell: '<path d="M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11"/>', list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>', chart: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>', alt: '<path d="M16 3l4 4-4 4M20 7H4M8 21l-4-4 4-4M4 17h16"/>'
};
const svg = (n, s = 20, w = 2.2) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${IC[n]}</svg>`;

function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

// Dialog (Bestätigen / Eingabe) als Promise
function dialog({ title, text, ok = 'OK', cancel = 'Abbrechen', danger = false, fields = null }) {
  return new Promise(res => {
    const el = document.createElement('div'); el.className = 'layer'; el.style.zIndex = 70;
    el.innerHTML = `<div class="scrim"></div><div class="dialog" role="dialog" aria-modal="true">
      <div class="disp" style="font-size:21px">${esc(title)}</div>
      ${text ? `<div class="muted" style="font-size:14px;line-height:1.45">${text}</div>` : ''}
      ${(fields || []).map((f, i) => `<label class="field">${esc(f.label)}<input data-f="${i}" value="${esc(f.value || '')}" placeholder="${esc(f.ph || '')}" ${f.type ? `type="${f.type}"` : ''}></label>`).join('')}
      <button class="btn ${danger ? '' : ''}" data-r="ok" style="${danger ? 'background:var(--rose)' : ''}">${esc(ok)}</button>
      ${cancel ? `<button class="btn ghost" data-r="cancel">${esc(cancel)}</button>` : ''}
    </div>`;
    document.body.appendChild(el);
    const inp = el.querySelector('input'); if (inp) setTimeout(() => inp.focus(), 50);
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-r]');
      if (!b && !e.target.classList.contains('scrim')) return;
      const okd = b && b.dataset.r === 'ok';
      const vals = $$('input', el).map(i => i.value);
      el.remove();
      res(okd ? (fields ? vals : true) : (fields ? null : false));
    });
  });
}

// Liniendiagramm
function lineChart(pts, opts = {}) {
  if (!pts.length) return `<div class="empty">Noch keine Daten.</div>`;
  const W = 326, H = 170, L = 40, R = 14, T = 18, B = 26;
  const vals = pts.map(p => p.v);
  let mn = Math.min(...vals), mx = Math.max(...vals);
  if (mn === mx) { mn -= 1; mx += 1; }
  const pad = (mx - mn) * 0.15; mn -= pad; mx += pad; if (Math.min(...vals) >= 0 && mn < 0) mn = 0;
  const t0 = +new Date(pts[0].d), t1 = +new Date(pts[pts.length - 1].d);
  const X = i => pts.length === 1 ? (L + W - R) / 2 : L + (W - L - R) * ((+new Date(pts[i].d) - t0) / ((t1 - t0) || 1));
  const Y = v => T + (H - T - B) * (1 - (v - mn) / (mx - mn));
  const f = opts.fmt || (v => fmt(v));
  let line = '', dots = '';
  pts.forEach((p, i) => { line += (i ? ' L ' : 'M ') + X(i).toFixed(1) + ' ' + Y(p.v).toFixed(1); dots += `<circle cx="${X(i).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="3.5" fill="${opts.color || 'var(--lilac)'}"/>`; });
  const grid = [0, 0.5, 1].map(k => { const v = mn + (mx - mn) * k, y = Y(v); return `<line x1="${L - 4}" y1="${y}" x2="${W - R}" y2="${y}" stroke="var(--line2)"/><text x="0" y="${y + 4}" font-size="11" font-weight="600" fill="var(--muted)">${f(v)}</text>`; }).join('');
  const li = pts.length - 1, lx = X(li), ly = Y(pts[li].v);
  const dl = d => new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
  const lbl = opts.label ? `<g><rect x="${Math.min(lx - 6, W - 96)}" y="${Math.max(ly - 32, 0)}" width="${opts.label.length * 7 + 14}" height="22" rx="7" fill="var(--butter)"/><text x="${Math.min(lx - 6, W - 96) + 7}" y="${Math.max(ly - 32, 0) + 15}" font-size="12" font-weight="800" fill="#1A1817">${esc(opts.label)}</text></g>` : '';
  return `<svg role="img" aria-label="${esc(opts.aria || 'Verlauf')}" viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;font-family:Figtree,sans-serif">${grid}
    <text x="${L}" y="${H - 6}" font-size="11" font-weight="600" fill="var(--muted)">${dl(pts[0].d)}</text>
    ${pts.length > 1 ? `<text x="${W - R}" y="${H - 6}" text-anchor="end" font-size="11" font-weight="600" fill="var(--muted)">${dl(pts[li].d)}</text>` : ''}
    <path d="${line}" fill="none" stroke="${opts.color || 'var(--lilac)'}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${dots}
    <circle cx="${lx}" cy="${ly}" r="7" fill="var(--butter)" stroke="var(--card)" stroke-width="3"/>${lbl}</svg>`;
}

// Gedrückt halten + ziehen zum Sortieren
const Drag = (() => {
  let s = null, timer = null, start = null;
  const HOLD = 320, SLOP = 8;
  function pt(e) { const t = e.touches ? e.touches[0] : e; return { x: t.clientX, y: t.clientY }; }
  function begin(card, p) {
    const list = card.closest('.drag-list');
    if (!list) return;
    list.classList.add('dragging');
    const cards = $$('[data-drag]', list);
    const rects = cards.map(c => c.getBoundingClientRect());
    const idx = cards.indexOf(card);
    s = { list, cards, rects, idx, target: idx, y0: p.y, card, h: rects[idx].height + 10 };
    card.classList.add('lifted');
    if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) {}
    // Karte in den sichtbaren Bereich holen
    const r = card.getBoundingClientRect();
    if (r.top < 60 || r.bottom > innerHeight - 100) { const dy = r.top - innerHeight / 2; window.scrollBy(0, dy); const sc = list.closest('.page'); if (sc) sc.scrollTop += dy; s.rects = cards.map(c => c.getBoundingClientRect()); }
  }
  function move(p) {
    const dy = p.y - s.y0;
    s.card.style.transform = `translateY(${dy}px) scale(1.03)`;
    const mid = s.rects[s.idx].top + s.rects[s.idx].height / 2 + dy;
    let t = s.idx;
    s.rects.forEach((r, i) => { const m = r.top + r.height / 2; if (i < s.idx && mid < m) t = Math.min(t, i); if (i > s.idx && mid > m) t = Math.max(t, i); });
    s.target = t;
    s.cards.forEach((c, i) => {
      if (i === s.idx) return;
      let off = 0;
      if (s.idx < t && i > s.idx && i <= t) off = -s.h;
      if (s.idx > t && i < s.idx && i >= t) off = s.h;
      c.style.transform = off ? `translateY(${off}px)` : '';
    });
  }
  function end() {
    if (!s) return;
    const keys = s.cards.map(c => c.dataset.drag);
    const [k] = keys.splice(s.idx, 1); keys.splice(s.target, 0, k);
    const name = s.list.dataset.list, changed = s.idx !== s.target;
    s.cards.forEach(c => { c.style.transform = ''; c.classList.remove('lifted'); });
    s.list.classList.remove('dragging');
    s = null;
    if (changed && Drag.onDrop) Drag.onDrop(name, keys);
  }
  function cancelHold() { clearTimeout(timer); timer = null; start = null; }
  function down(e) {
    if (s) return;
    const card = e.target.closest('[data-drag]');
    if (!card || e.target.closest('input,textarea,select,button.check,.no-drag')) return;
    if (e.type === 'mousedown' && e.button !== 0) return;
    start = pt(e);
    timer = setTimeout(() => { timer = null; begin(card, start); }, HOLD);
  }
  function mv(e) {
    if (s) { if (e.cancelable) e.preventDefault(); move(pt(e)); return; }
    if (timer && start) { const p = pt(e); if (Math.hypot(p.x - start.x, p.y - start.y) > SLOP) cancelHold(); }
  }
  function up(e) { if (s) { if (e.cancelable) e.preventDefault(); end(); Drag.justDropped = Date.now(); } cancelHold(); }
  document.addEventListener('touchstart', down, { passive: true });
  document.addEventListener('touchmove', mv, { passive: false });
  document.addEventListener('touchend', up, { passive: false });
  document.addEventListener('touchcancel', up);
  document.addEventListener('mousedown', down);
  document.addEventListener('mousemove', mv);
  document.addEventListener('mouseup', up);
  document.addEventListener('contextmenu', e => { if (e.target.closest('[data-drag]')) e.preventDefault(); });
  return { onDrop: null, justDropped: 0 };
})();
