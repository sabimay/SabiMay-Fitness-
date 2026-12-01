/* sabi.fit 2.0 – App */
'use strict';

// ================= Zustand =================
let FRESH = false;
(function load() {
  let d = readJSON(KEY_DATA);
  if (!d) { const legacy = readJSON(KEY_LEGACY); d = legacy; FRESH = true; }
  DATA = normalize(d);
  localStorage.setItem(KEY_DATA, JSON.stringify(DATA));
})();
let draft = readJSON(KEY_DRAFT);
if (draft && !draft.order) draft = null;
let local = Object.assign({ theme: 'dark' }, readJSON(KEY_LOCAL) || {});
const ui = { view: 'train', layers: [], progEx: null, progMetric: 'weight', openHist: null, bodyMetric: 'weight', editBody: null, planSel: null, planOpen: null, planToo: false, anim: { playing: true, slow: false } };

const touch = o => { o.updatedAt = nowIso(); return o; };
function save() { resetPR(); sortData(DATA); localStorage.setItem(KEY_DATA, JSON.stringify(DATA)); Sync.schedule(); }
function saveDraft() { if (draft) localStorage.setItem(KEY_DRAFT, JSON.stringify(draft)); else localStorage.removeItem(KEY_DRAFT); }
function saveLocal() { localStorage.setItem(KEY_LOCAL, JSON.stringify(local)); }
let saveT = null; const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(save, 600); };

function applyTheme() {
  const t = local.theme === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : local.theme;
  document.documentElement.dataset.theme = t;
  const m = $('meta[name=theme-color]'); if (m) m.content = t === 'light' ? '#F5F0E8' : '#161514';
}
matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => { applyTheme(); });

// ================= Hilfen =================
const planLetter = p => { const w = (p.name || '?').trim().split(/\s+/); return (w.length > 1 ? w[w.length - 1] : w[0]).slice(0, 2); };
const planColor = id => { const p = DATA.plans.find(x => x.id === id); return 'var(--' + ((p && p.color) || 'lilac') + ')'; };
const setStr = s => (num(s.w) != null ? fmt(num(s.w)) : 'KG') + ' × ' + (s.r || '–');
function targetMeta(t) { return (t.sets || 0) + ' Sätze · ' + (t.repsMin === t.repsMax || !t.repsMax ? t.repsMin : t.repsMin + '–' + t.repsMax) + ' Wdh.' + (t.repsNote ? ' ' + t.repsNote : '') + (t.rest ? ' · Pause ' + t.rest : ''); }

// ================= Training: Entwurf =================
function targetFrom(item) { return { sets: item.sets, repsMin: item.repsMin, repsMax: item.repsMax, repsNote: item.repsNote || '', rest: item.rest || '', step: item.step }; }
function newDraftItem(exId, target, planItemId) {
  const ex = getEx(exId);
  return { key: planItemId || ('x-' + uid()), exId, planItemId: planItemId || null, target, sets: initSets(target, ex), skipped: false };
}
function startWorkout(pid) {
  const p = getPlan(pid); if (!p) return;
  const items = {};
  const order = [];
  p.items.forEach(it => { if (!getEx(it.exId)) return; const d = newDraftItem(it.exId, targetFrom(it), it.id); items[d.key] = d; order.push(d.key); });
  draft = { planId: p.id, planName: p.name, startedAt: nowIso(), order, items, warmup: { device: 'band', vals: {}, mob: {} }, light: false, cur: null };
  saveDraft(); ui.view = 'workout'; render(); scrollTo(0, 0);
}
const itemDone = it => { const w = it.sets.filter(s => !s.warm); return w.length > 0 && w.every(s => s.done); };
const itemStarted = it => it.sets.some(s => s.done);
function activeKey() {
  if (!draft) return null;
  if (draft.cur && draft.items[draft.cur] && !draft.items[draft.cur].skipped && !itemDone(draft.items[draft.cur])) return draft.cur;
  return draft.order.find(k => !draft.items[k].skipped && !itemDone(draft.items[k])) || null;
}

// ================= Rendern =================
function render() {
  applyTheme();
  const main = $('#main');
  const inWorkout = ui.view === 'workout' && draft;
  if (ui.view === 'workout' && !draft) ui.view = 'train';
  main.innerHTML = inWorkout ? vWorkout() : ({ train: vHome, plans: vPlans, progress: vProgress, history: vHistory, body: vBody }[ui.view] || vHome)();
  $('#nav').innerHTML = inWorkout ? '' : vNav();
  $('#nav').classList.toggle('hidden', !!inWorkout);
  renderLayers();
}
function renderLayers() {
  const host = $('#layers');
  const scrolls = $$('.page,.sheet', host).map(e => e.scrollTop);
  host.innerHTML = ui.layers.map((l, i) => `<div class="layer" style="z-index:${40 + i}">${l.type === 'sheet' ? `<div class="scrim" data-a="closeLayer"></div><div class="sheet"><div class="inner"><span class="grab"></span>${l.render()}</div></div>` : `<div class="page">${l.render()}</div>`}</div>`).join('');
  $$('.page,.sheet', host).forEach((e, i) => { if (scrolls[i] && !ui.layers[i]._fresh) e.scrollTop = scrolls[i]; });
  ui.layers.forEach(l => { delete l._fresh; });
  document.body.classList.toggle('locked', ui.layers.length > 0);
  $$('svg[data-anim]', host).forEach(el => { const p = Anim.mount(el, el.dataset.anim, { slow: ui.anim.slow, u: 0.05 }); p.playing = ui.anim.playing && p.playing; });
}
function openLayer(type, fn, extra) { ui.layers.push(Object.assign({ type, render: fn, _fresh: true }, extra || {})); renderLayers(); }
function closeLayer() { ui.layers.pop(); render(); }
function closeAll() { ui.layers = []; render(); }

function vNav() {
  const items = [['train', 'Training', 'dumbbell'], ['plans', 'Pläne', 'list'], ['progress', 'Fortschritt', 'chart'], ['history', 'Verlauf', 'clock'], ['body', 'Körper', 'heart']];
  return items.map(([v, l, i]) => `<button class="${ui.view === v ? 'on' : ''}" data-a="nav" data-v="${v}" aria-label="${l}"><span>${svg(i, 21, 2)}</span>${l}</button>`).join('');
}
function syncPill() {
  const s = Sync.st.status;
  if (s === 'off') return `<button class="syncpill" data-a="settings"><span class="dot" style="background:var(--muted)"></span>lokal</button>`;
  const m = { ok: ['', 'var(--mint)', 'synchron'], pending: ['', 'var(--butter)', 'sichert …'], busy: ['', 'var(--lilac)', 'sichert …'], offline: ['warn', 'var(--on)', 'offline'], error: ['err', 'var(--on)', 'Sync-Problem'] }[s] || ['', 'var(--muted)', s];
  return `<button class="syncpill ${m[0]}" data-a="settings"><span class="dot" style="background:${m[1]}"></span>${m[2]}</button>`;
}
function updateSyncPill() { $$('.syncpill').forEach(el => { el.outerHTML = syncPill(); }); }

// ---------- Start ----------
function vHome() {
  const ws = weekStats();
  const nxt = nextPlan();
  const today = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
  let head, hero = '';
  if (draft) {
    const keys = draft.order.filter(k => !draft.items[k].skipped);
    const done = keys.filter(k => itemDone(draft.items[k])).length;
    const sets = keys.reduce((a, k) => a + draft.items[k].sets.filter(s => s.done && !s.warm).length, 0);
    head = `Hi Sabi,<br>du bist noch <span class="hl mint">mittendrin</span>.`;
    hero = `<div class="card bg-mint stack" style="border-radius:26px;padding:20px;gap:14px">
      <div><div class="label" style="color:var(--on);opacity:.7">Läuft gerade · seit ${Math.max(1, Math.round((Date.now() - new Date(draft.startedAt)) / 60000))} Min.</div>
      <div class="disp" style="font-size:28px;margin-top:4px">${esc(draft.planName)}</div>
      <div style="font-weight:600">${done} von ${keys.length} Übungen · ${sets} Sätze erledigt</div></div>
      <div class="segbar">${keys.map(k => `<span style="background:${itemDone(draft.items[k]) ? 'var(--on)' : 'rgba(26,24,23,.18)'}"></span>`).join('')}</div>
      <button class="btn big dark" data-a="resume">Weiter trainieren ${svg('arrow', 20, 2.4)}</button>
      <div class="row" style="justify-content:center;gap:18px;font-size:13px;font-weight:700"><a href="#" data-a="finish">Jetzt abschließen</a><a href="#" data-a="discard" style="opacity:.7">Verwerfen</a></div></div>`;
  } else if (nxt) {
    const n = nxt.items.length;
    const ups = nxt.items.filter(it => { const ex = getEx(it.exId); return ex && coach(it, ex).type === 'up'; }).length;
    const last = lastOfPlan(nxt.id);
    head = `Hi Sabi,<br>heute ist <span class="hl">${esc(planLetter(nxt))}</span> dran.`;
    hero = `<div class="card bg-rose stack" style="border-radius:26px;padding:20px;gap:14px">
      <div class="row between" style="align-items:flex-start"><div><div class="label" style="color:var(--on);opacity:.7">Als Nächstes</div>
      <div class="disp" style="font-size:28px;margin-top:4px">${esc(nxt.name)}</div><div style="font-weight:600">${esc(nxt.subtitle || '')}</div></div>
      <div class="disp" style="background:var(--on);color:var(--rose);font-size:13px;padding:7px 11px;border-radius:12px;transform:rotate(4deg)">${n} Übungen</div></div>
      <div class="chips" style="font-size:13px;font-weight:600">${nxt.duration ? `<span class="pill" style="background:rgba(26,24,23,.1);font-weight:600">${esc(nxt.duration)}</span>` : ''}
      <span class="pill" style="background:rgba(26,24,23,.1);font-weight:600">${last ? 'zuletzt ' + daysAgo(last.date) : 'noch nie gemacht'}</span>
      ${ups ? `<span class="pill" style="background:rgba(26,24,23,.1);font-weight:600">${ups}× steigern 📈</span>` : ''}</div>
      <button class="btn big dark" data-a="start" data-id="${nxt.id}">Training starten ${svg('arrow', 20, 2.4)}</button></div>`;
  } else {
    head = `Hi Sabi ♡`;
    hero = `<div class="card stack"><div>Du hast noch keinen Plan.</div><button class="btn" data-a="nav" data-v="plans">Plan anlegen</button></div>`;
  }
  const others = plansAlive().filter(p => !nxt || p.id !== nxt.id || draft).map(p => { const l = lastOfPlan(p.id); return `<div class="card row" style="border-radius:22px">
      <div class="disp" style="width:46px;height:46px;border-radius:14px;background:${planColor(p.id)};color:var(--on);display:flex;align-items:center;justify-content:center;font-size:20px">${esc(planLetter(p))}</div>
      <div class="grow"><div style="font-weight:700;font-size:16px">${esc(p.name)}</div><div class="muted" style="font-size:13px">${esc(p.subtitle || '')}${l ? ' · ' + daysAgo(l.date) : ''}</div></div>
      ${draft ? '' : `<button class="btn sm ghost" data-a="start" data-id="${p.id}">Starten</button>`}</div>`; }).join('');
  const lastH = histAlive()[0];
  const welcome = FRESH && !histAlive().length ? `<div class="card bg-butter stack" style="gap:6px"><div class="disp" style="font-size:20px">Willkommen bei sabi.fit ♡</div><div style="font-size:14px">Deine Pläne A und B sind schon da. Sync mit GitHub kannst du in den Einstellungen einrichten.</div></div>` : '';
  return `<div class="wrap stack" style="gap:16px">
    <div class="topbar"><div class="brand">sabi<i>.</i>fit</div><div class="row" style="gap:8px">${syncPill()}<button class="icon-btn" data-a="settings" aria-label="Einstellungen">${svg('gear', 20, 2)}</button></div></div>
    <div><div class="muted" style="font-weight:500">${today}</div><h1 class="disp" style="margin:6px 0 0;font-size:34px;line-height:1.08">${head}</h1></div>
    ${welcome}${hero}
    <div class="grid2">
      <div class="tile bg-butter stack" style="gap:10px"><div class="lbl" style="font-size:12px">Diese Woche</div><div class="big">${ws.thisWeek}<small> / ${ws.goal}</small></div>
        <div class="segbar">${Array.from({ length: ws.goal }, (_, i) => `<span style="height:8px;border-radius:4px;background:${i < ws.thisWeek ? 'var(--on)' : 'rgba(26,24,23,.18)'}"></span>`).join('')}</div></div>
      <div class="tile bg-peach stack" style="gap:10px"><div class="lbl" style="font-size:12px">Serie</div><div class="big">${ws.streak} ${ws.streak ? '🔥' : ''}</div><div style="font-size:12px;font-weight:600">${ws.streak === 1 ? 'Woche' : 'Wochen'} in Folge</div></div>
    </div>
    ${others}
    ${lastH ? `<a href="#" class="row" data-a="nav" data-v="history" style="color:var(--muted);font-size:13px;text-decoration:none"><span class="pill" style="background:var(--card);color:var(--ink)">Zuletzt</span><span class="grow">${esc(lastH.planName)} · ${daysAgo(lastH.date)}${prCount(lastH) ? ' · ' + prCount(lastH) + ' Rekord' + (prCount(lastH) > 1 ? 'e' : '') + ' 🏆' : ''}</span>${svg('chev', 18)}</a>` : ''}
  </div>`;
}

// ---------- Training läuft ----------
function vWorkout() {
  const keys = draft.order.filter(k => !draft.items[k].skipped);
  const act = activeKey();
  const doneN = keys.filter(k => itemDone(draft.items[k])).length;
  const setsN = keys.reduce((a, k) => a + draft.items[k].sets.filter(s => s.done && !s.warm).length, 0);
  const mins = Math.max(1, Math.round((Date.now() - new Date(draft.startedAt)) / 60000));
  const wu = draft.warmup && (Object.values(draft.warmup.vals || {}).some(v => v) || Object.values(draft.warmup.mob || {}).some(v => v));
  let n = 0;
  const cards = draft.order.map(k => { const it = draft.items[k]; if (!it.skipped) n++; return exCard(it, it.skipped ? '–' : n, k === act); }).join('');
  return `<div class="wrap workout stack" style="gap:10px">
    <div class="row" style="height:48px">
      <button class="icon-btn" data-a="leave" aria-label="Zur Startseite">${svg('back', 20)}</button>
      <div class="grow"><div class="disp" style="font-size:20px">${esc(draft.planName)}</div><div class="muted small" style="font-weight:600">läuft seit ${mins} Min.</div></div>
      <button class="btn sm soft" data-a="warmup" style="background:var(--card)"><span class="dot" style="background:${wu ? 'var(--mint)' : 'var(--muted)'}"></span>Aufwärmen</button>
    </div>
    <div class="row" style="gap:8px;flex-wrap:wrap">
      <button class="chip ${draft.light ? 'on' : ''}" data-a="light">${draft.light ? '✓ ' : ''}Leichter Tag</button>
      <span class="muted small" style="font-weight:600">${draft.light ? 'zählt nicht für Steigerungs-Vorschläge' : ''}</span>
    </div>
    <div class="stack" style="gap:7px;padding:2px 2px 6px">
      <div class="row between small" style="font-weight:700;color:var(--muted)"><span><span style="color:var(--ink)">${doneN}</span> von ${keys.length} Übungen</span><span>${setsN} Sätze erledigt</span></div>
      <div class="segbar">${keys.map(k => `<span style="background:${itemDone(draft.items[k]) ? 'var(--mint)' : k === act ? 'var(--rose)' : 'var(--seg)'}"></span>`).join('')}</div>
    </div>
    <div class="drag-list stack" data-list="workout" style="gap:10px">${cards}</div>
    <button class="btn dashed w100" data-a="pool" data-mode="add">${svg('plus', 18, 2.4)} Übung hinzufügen</button>
    <div class="muted small" style="text-align:center;padding-top:4px">Tipp: Karte gedrückt halten und ziehen, um die Reihenfolge zu ändern.</div>
  </div>
  <div class="finishbar"><div><button class="btn big w100" data-a="finish">Training beenden</button></div></div>`;
}
function exCard(it, n, active) {
  const ex = getEx(it.exId) || { id: it.exId, name: it.exId, settings: [] };
  const t = it.target;
  if (!active) {
    const done = itemDone(it);
    let left, meta, chip = '';
    if (it.skipped) { left = `<span class="num skip">–</span>`; meta = 'heute übersprungen'; }
    else if (done) { left = `<span class="num ok">${svg('check', 16, 3)}</span>`; const ws = it.sets.filter(s => s.done && !s.warm); const top = ws.reduce((a, s) => (num(s.w) || 0) >= (num(a.w) || 0) ? s : a, ws[0]); meta = ws.length + ' Sätze · ' + setStr(top); }
    else {
      left = `<span class="num o">${n}</span>`;
      const c = coach(t, ex);
      const ls = c.last ? c.last.sets : null;
      meta = itemStarted(it) ? it.sets.filter(s => s.done).length + ' von ' + it.sets.length + ' Sätzen' : (ls ? 'Letztes Mal ' + setStr(ls.reduce((a, s) => (num(s.w) || 0) >= (num(a.w) || 0) ? s : a, ls[0])) : targetMeta(t));
      const cc = COACH_CHIP[c.type];
      chip = `<span class="pill hide-drag" style="background:${cc[0]};${c.type === 'info' ? 'color:var(--ink)' : ''}">${c.type === 'up' && c.up != null ? '+' + fmt(c.up - c.top) + ' kg' : cc[1]}</span>`;
    }
    return `<div class="ex collapsed ${done ? 'done' : ''}" data-drag="${it.key}" data-a="focus" data-k="${it.key}" style="${it.skipped ? 'opacity:.6' : ''}">${left}<div class="grow"><div class="nm">${esc(ex.name)}</div><div class="muted small hide-drag">${esc(meta)}</div></div>${chip}</div>`;
  }
  const c = coach(t, ex);
  const ref = c.ref ? c.ref.sets : [];
  const cbg = { up: 'var(--mint)', hold: 'var(--peach)', go: 'var(--lilac)', info: 'var(--butter)' }[c.type];
  const cic = { up: 'up', hold: 'pause', go: 'plus', info: 'info' }[c.type];
  const settings = (ex.settings || []).filter(s => s.value).map(s => esc(s.label) + ' ' + esc(s.value)).join(' · ');
  let wi = 0, si = 0;
  const rows = it.sets.map((s, i) => {
    const label = s.warm ? 'A' : (++si);
    const rs = s.warm ? null : ref[si - 1];
    if (s.warm) wi++;
    return `<div class="setrow ${s.done ? 'done' : ''} ${ui.flash === it.key + ':' + i ? 'flash' : ''}">
      <span class="n ${s.warm ? 'warm' : ''}">${label}</span>
      <span class="prev">${rs ? setStr(rs) : (s.warm ? 'Aufwärmen' : '–')}</span>
      <input aria-label="Gewicht in kg" inputmode="decimal" enterkeyhint="next" value="${esc(s.w)}" placeholder="kg" data-in="set" data-k="${it.key}" data-i="${i}" data-f="w">
      <input aria-label="Wiederholungen" inputmode="numeric" enterkeyhint="done" value="${esc(s.r)}" placeholder="${esc(s.ph || '')}" data-in="set" data-k="${it.key}" data-i="${i}" data-f="r">
      <button class="check ${s.done ? 'on' : ''}" data-a="check" data-k="${it.key}" data-i="${i}" aria-label="Satz abhaken">${svg('check', 22, 3)}</button></div>`;
  }).join('');
  return `<section class="ex active" data-drag="${it.key}">
    <div class="row" style="align-items:flex-start">
      <span class="num">${n}</span>
      <div class="grow"><h3>${esc(ex.name)}</h3><div class="muted hide-drag" style="font-size:13px;margin-top:3px">${esc(targetMeta(t))}</div>
        <button class="setting-chip hide-drag" data-a="tip" data-id="${ex.id}">${svg('sliders', 13, 2.4)} ${settings || 'Geräte-Einstellung notieren'}</button></div>
      <div class="stack hide-drag" style="gap:6px">
        <button class="icon-btn outline" data-a="tip" data-id="${ex.id}" aria-label="Technik-Tipps">${svg('info', 18)}</button>
        <button class="icon-btn outline" data-a="exmenu" data-k="${it.key}" aria-label="Übung anpassen">${svg('dots', 18)}</button>
      </div>
    </div>
    <div class="body stack" style="gap:12px">
      <div class="coachbox" style="background:${cbg}"><span class="ci" style="color:${cbg}">${svg(cic, 18, 2.6)}</span><div><b>${esc(c.title)}</b>${esc(c.text)}</div></div>
      <div class="sets-head"><span>Satz</span><span>${c.ref && c.last && c.ref !== c.last ? 'Referenz' : 'Letztes Mal'}</span><span>kg</span><span>Wdh.</span><span></span></div>
      ${rows}
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <button class="btn sm dashed" data-a="addset" data-k="${it.key}">+ Satz</button>
        <button class="btn sm dashed" data-a="addwarm" data-k="${it.key}">+ A-Satz</button>
        ${it.sets.length > 1 && !it.sets[it.sets.length - 1].done ? `<button class="btn sm soft" data-a="delset" data-k="${it.key}" aria-label="Letzten Satz entfernen">− Satz</button>` : ''}
        <span class="grow"></span>
        <button class="btn sm soft" data-a="pool" data-mode="replace" data-k="${it.key}">Tauschen</button>
      </div>
    </div>
  </section>`;
}

// ---------- Fortschritt ----------
function vProgress() {
  const H = histAlive();
  const ws = weekStats();
  const recs = records();
  const freq = new Map();
  H.forEach(h => h.exercises.forEach(e => { if (topWeight(e.sets) != null || workSets(e.sets).length) freq.set(e.exId, (freq.get(e.exId) || 0) + 1); }));
  const planOrder = plansAlive().flatMap(p => p.items.map(i => i.exId)); const po = id => { const i = planOrder.indexOf(id); return i < 0 ? 999 : i; };
  const exIds = [...freq.keys()].sort((a, b) => freq.get(b) - freq.get(a) || po(a) - po(b));
  if (!ui.progEx || !freq.has(ui.progEx)) ui.progEx = exIds[0] || null;
  let chart = '<div class="empty">Sobald du trainiert hast, siehst du hier deinen Verlauf.</div>', delta = '';
  if (ui.progEx) {
    const pts = [...H].reverse().map(h => { const e = h.exercises.find(x => x.exId === ui.progEx); if (!e) return null; const ws_ = workSets(e.sets);
      const v = ui.progMetric === 'weight' ? topWeight(e.sets) : ui.progMetric === 'orm' ? bestE1(e.sets) : ws_.reduce((a, s) => a + (num(s.w) || 0) * (num(s.r) || 0), 0);
      return v == null ? null : { d: h.date, v, light: h.light }; }).filter(Boolean);
    const f = v => ui.progMetric === 'volume' ? Math.round(v).toLocaleString('de-DE') : fmt(v);
    chart = lineChart(pts, { fmt: f, label: pts.length ? f(pts[pts.length - 1].v) + ' kg' : '', aria: exName(ui.progEx) + ' Verlauf' });
    if (pts.length > 1) { const dv = pts[pts.length - 1].v - pts[0].v; delta = (dv >= 0 ? '+' : '') + f(dv) + ' kg seit ' + new Date(pts[0].d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) + '.'; }
  }
  // Heatmap 12 Wochen
  const start = weekStart(new Date()); start.setDate(start.getDate() - 7 * 11);
  const byDay = new Map(); H.forEach(h => { const d = new Date(h.date); d.setHours(0, 0, 0, 0); byDay.set(d.getTime(), h.planId); });
  const today = new Date(); today.setHours(0, 0, 0, 0);
  let cells = '';
  for (let i = 0; i < 84; i++) { const d = new Date(start); d.setDate(d.getDate() + i); const pid = byDay.get(d.getTime()); cells += `<span style="${d > today ? 'background:transparent' : pid !== undefined ? 'background:' + planColor(pid) : ''}"></span>`; }
  return `<div class="wrap stack" style="gap:14px">
    <h1 class="title disp">Fortschritt</h1>
    <div class="grid2">
      <div class="tile bg-rose"><div class="big">${H.length}</div><div class="lbl">Trainings gesamt</div></div>
      <div class="tile bg-mint"><div class="big">${ws.thisWeek}<small> / ${ws.goal}</small></div><div class="lbl">diese Woche</div></div>
      <div class="tile bg-peach"><div class="big">${ws.streak} ${ws.streak ? '🔥' : ''}</div><div class="lbl">Wochen in Folge</div></div>
      <div class="tile bg-butter"><div class="big">${H.reduce((a, h) => a + prCount(h), 0)} 🏆</div><div class="lbl">Rekorde</div></div>
    </div>
    <section class="card stack" style="gap:12px">
      <div class="row between" style="align-items:baseline"><h2 class="sec">Kraftverlauf</h2><span class="muted small" style="font-weight:600">${esc(delta)}</span></div>
      <div class="chips scroll" style="margin:0 -16px;padding:0 16px">${exIds.map(id => `<button class="chip ${id === ui.progEx ? 'on' : ''}" data-a="progEx" data-id="${id}">${esc(exName(id))}</button>`).join('')}</div>
      ${chart}
      <div class="seg" style="grid-template-columns:repeat(3,minmax(0,1fr))">${[['weight', 'Gewicht'], ['orm', 'Max. (1RM)'], ['volume', 'Volumen']].map(([k, l]) => `<button class="${ui.progMetric === k ? 'on' : ''}" data-a="progMetric" data-v="${k}">${l}</button>`).join('')}</div>
      ${ui.progEx ? `<button class="btn sm soft" data-a="tip" data-id="${ui.progEx}">Alles zu ${esc(exName(ui.progEx))}</button>` : ''}
    </section>
    <section class="card stack" style="gap:12px">
      <div class="row between" style="align-items:baseline"><h2 class="sec">Letzte 12 Wochen</h2><span class="muted small" style="font-weight:600">Mo – So</span></div>
      <div class="heat">${cells}</div>
      <div class="chips small muted">${plansAlive().map(p => `<span class="row" style="gap:6px"><span class="dot" style="background:${planColor(p.id)}"></span>${esc(p.name)}</span>`).join('')}</div>
    </section>
    <section class="card"><h2 class="sec" style="margin-bottom:6px">Deine Rekorde</h2>
      ${recs.length ? recs.map(r => `<div class="list-row" data-a="tip" data-id="${r.exId}" style="cursor:pointer"><span class="grow" style="font-weight:600;font-size:14px">${esc(exName(r.exId))}</span><span class="muted small">${fmtDate(r.date, true)}</span><span class="disp" style="font-size:16px;min-width:64px;text-align:right">${fmt(r.w)} kg</span></div>`).join('') : '<div class="empty">Noch keine Rekorde.</div>'}
    </section>
  </div>`;
}

// ---------- Verlauf ----------
function vHistory() {
  const H = histAlive();
  if (!H.length) return `<div class="wrap stack"><h1 class="title disp">Verlauf</h1><div class="empty">Noch keine Trainings gespeichert.</div></div>`;
  const groups = [];
  H.forEach(h => { const m = new Date(h.date).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }); let g = groups.find(x => x.m === m); if (!g) groups.push(g = { m, items: [] }); g.items.push(h); });
  return `<div class="wrap stack" style="gap:10px"><h1 class="title disp" style="margin-bottom:8px">Verlauf</h1>
    ${groups.map(g => `<div class="label" style="padding:8px 2px 2px">${esc(g.m)}</div>${g.items.map(histCard).join('')}`).join('')}</div>`;
}
function histCard(h) {
  const d = new Date(h.date), open = ui.openHist === h.id;
  const mood = h.mood != null ? MOODS[h.mood][0] + ' ' : '';
  const meta = h.exercises.length + (h.exercises.length === 1 ? ' Übung' : ' Übungen') + (h.duration ? ' · ' + h.duration + ' min' : '') + ' · ' + Math.round(volumeOf(h)).toLocaleString('de-DE') + ' kg';
  const p = DATA.plans.find(x => x.id === h.planId);
  return `<div class="histcard"><button data-a="openHist" data-id="${h.id}">
    <span class="datetile" style="background:${planColor(h.planId)}"><b>${String(d.getDate()).padStart(2, '0')}</b><small>${d.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '')}</small></span>
    <span class="grow"><span style="display:block;font-weight:800;font-size:16px">${mood}${esc(h.planName)}</span><span class="muted small" style="display:block">${esc(meta)}</span></span>
    ${h.light ? `<span class="pill" style="background:var(--card2);color:var(--ink)">leicht</span>` : ''}
    ${prCount(h) ? `<span class="pill bg-butter">${prCount(h)} 🏆</span>` : ''}
    <span style="transform:rotate(${open ? 90 : 0}deg);color:var(--muted);display:flex">${svg('chev', 18)}</span></button>
    ${open ? `<div style="padding:0 14px 14px" class="stack">
      ${h.warmup ? `<div class="list-row small"><span class="grow" style="font-weight:700">Aufwärmen</span><span class="muted">${esc(h.warmup)}</span></div>` : ''}
      ${h.exercises.map(e => `<div class="list-row" style="font-size:13px;align-items:flex-start"><span class="grow" style="font-weight:700">${esc(e.name)}</span><span class="muted" style="text-align:right">${e.sets.map(s => (s.warm ? 'A ' : '') + setStr(s)).join(', ')}</span></div>`).join('')}
      ${(h.tags && h.tags.length) || h.effort != null ? `<div class="chips">${h.effort != null ? `<span class="pill" style="background:var(--card2);color:var(--ink)">${EFFORTS[h.effort]}</span>` : ''}${(h.tags || []).map(t => `<span class="pill" style="background:var(--card2);color:var(--ink)">${esc(t)}</span>`).join('')}</div>` : ''}
      ${h.note ? `<div class="muted" style="font-size:13px">„${esc(h.note)}“</div>` : ''}
      <div class="row" style="gap:8px"><button class="btn md soft grow" data-a="hedit" data-id="${h.id}">Bearbeiten</button><button class="btn md danger" data-a="hdel" data-id="${h.id}">Löschen</button></div></div>` : ''}</div>`;
}

// ---------- Körper ----------
const BODYF = [['weight', 'Gewicht', 'kg'], ['waist', 'Taille', 'cm'], ['belly', 'Bauch', 'cm'], ['hips', 'Hüfte', 'cm'], ['thigh', 'Oberschenkel', 'cm']];
function vBody() {
  const B = alive(DATA.body);
  const series = k => [...B].reverse().filter(b => num(b[k]) != null).map(b => ({ d: b.date + 'T12:00:00', v: num(b[k]) }));
  const w = series('weight');
  const lastW = w[w.length - 1];
  const dW = w.length > 1 ? lastW.v - w[0].v : null;
  const tile = ([k, l, u]) => { const s = series(k); const last = s[s.length - 1], prev = s[s.length - 2]; const d = last && prev ? last.v - prev.v : null;
    return `<div class="card stack" style="gap:4px;border-radius:20px;padding:14px 16px"><div class="muted small" style="font-weight:700">${l}</div><div class="disp" style="font-size:24px">${last ? fmt(last.v) : '–'} <span style="font-size:14px">${u}</span></div>
      ${d != null ? `<span class="pill" style="align-self:flex-start;background:${d < 0 ? 'var(--mint)' : d > 0 ? 'var(--peach)' : 'var(--butter)'}">${d > 0 ? '+' : d < 0 ? '−' : '± '}${fmt(Math.abs(d))} ${u}</span>` : '<span class="muted small">noch kein Vergleich</span>'}</div>`; };
  const e = ui.editBody ? B.find(b => b.id === ui.editBody) : null;
  const today = new Date(); const iso = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const spark = w.length > 1 ? (() => { const vs = w.map(p => p.v), mn = Math.min(...vs), mx = Math.max(...vs) || 1; const X = i => 6 + 336 * i / (w.length - 1), Y = v => 10 + 50 * (1 - (v - mn) / ((mx - mn) || 1));
    return `<svg role="img" aria-label="Gewichtsverlauf" viewBox="0 0 350 70" style="width:100%;height:auto"><path d="${w.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join(' ')}" fill="none" stroke="#1A1817" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${X(w.length - 1)}" cy="${Y(lastW.v)}" r="6" fill="#1A1817"/></svg>`; })() : '';
  return `<div class="wrap stack" style="gap:14px">
    <h1 class="title disp">Körper</h1>
    <section class="card bg-lilac stack" style="border-radius:26px;gap:8px;padding:18px">
      <div class="row between" style="align-items:flex-start"><div><div class="small" style="font-weight:700">Gewicht${lastW ? ' · ' + fmtDate(lastW.d, true) : ''}</div>
      <div class="disp" style="font-size:40px;line-height:1.05">${lastW ? fmt(lastW.v) : '–'} <span style="font-size:20px">kg</span></div></div>
      ${dW != null ? `<span class="pill" style="background:var(--on);color:var(--lilac)">${dW > 0 ? '+' : dW < 0 ? '−' : '± '}${fmt(Math.abs(dW))} kg seit ${fmtDate(w[0].d, true)}</span>` : ''}</div>${spark}</section>
    <div class="grid2">${BODYF.slice(1).map(tile).join('')}</div>
    <section class="card stack" id="bodyform">
      <h2 class="sec">${e ? 'Messung bearbeiten' : 'Neue Messung'}</h2>
      <div class="grid2"><label class="field">Datum<input type="date" id="b-date" value="${e ? e.date : iso}"></label>
      ${BODYF.map(([k, l, u]) => `<label class="field">${l} (${u})<input id="b-${k}" inputmode="decimal" value="${e ? esc(String(e[k] || '').replace('.', ',')) : ''}" placeholder="–"></label>`).join('')}</div>
      <button class="btn" data-a="bodySave">${e ? 'Änderung speichern' : 'Messung speichern'}</button>
      ${e ? `<button class="btn ghost" data-a="bodyCancel">Abbrechen</button>` : `<div class="muted small">Nur ausfüllen, was du heute misst. Leere Felder sind okay.</div>`}
    </section>
    <section class="card"><h2 class="sec" style="margin-bottom:6px">Bisherige Messungen</h2>
      ${B.length ? B.map(b => `<div class="list-row"><span style="font-weight:800;font-size:14px;width:56px">${fmtDate(b.date + 'T12:00:00', true)}</span><span class="grow muted" style="font-size:13px">${BODYF.filter(([k]) => b[k]).map(([k, l, u]) => l + ' ' + fmt(num(b[k])) + ' ' + u).join(' · ')}</span>
        <button class="icon-btn" style="background:var(--card2);width:40px;height:40px;flex-basis:40px;border-radius:12px" data-a="bodyEdit" data-id="${b.id}" aria-label="Bearbeiten">${svg('pen', 16)}</button>
        <button class="icon-btn" style="background:transparent;width:40px;height:40px;flex-basis:40px;border-radius:12px;color:var(--danger)" data-a="bodyDel" data-id="${b.id}" aria-label="Löschen">${svg('trash', 16)}</button></div>`).join('') : '<div class="empty">Noch keine Messungen.</div>'}
    </section></div>`;
}

// ---------- Pläne ----------
function vPlans() {
  const ps = plansAlive();
  if (!ui.planSel || !getPlan(ui.planSel)) ui.planSel = ps[0] ? ps[0].id : null;
  const p = ui.planSel ? getPlan(ui.planSel) : null;
  const poolN = alive(DATA.pool).length;
  let body = '<div class="empty">Noch kein Plan. Leg oben mit + einen an.</div>';
  if (p) {
    body = `<section class="card stack" style="gap:10px">
      <label class="field">Name<input value="${esc(p.name)}" data-in="planf" data-f="name"></label>
      <label class="field">Fokus<input value="${esc(p.subtitle || '')}" data-in="planf" data-f="subtitle" placeholder="z. B. Po, Rücken & Arme"></label>
      <div class="grid2"><label class="field">Dauer<input value="${esc(p.duration || '')}" data-in="planf" data-f="duration" placeholder="ca. 50 Min."></label>
      <label class="field">Farbe<select data-in="planf" data-f="color">${['rose', 'mint', 'peach', 'butter', 'lilac'].map(c => `<option value="${c}" ${p.color === c ? 'selected' : ''}>${{ rose: 'Rosa', mint: 'Mint', peach: 'Pfirsich', butter: 'Butter', lilac: 'Flieder' }[c]}</option>`).join('')}</select></label></div>
    </section>
    <div class="row between" style="padding:4px 2px 0;align-items:baseline"><h2 class="sec">Übungen</h2><span class="muted small" style="font-weight:600">gedrückt halten zum Sortieren</span></div>
    <div class="drag-list stack" data-list="plan" style="gap:8px">${p.items.map((it, i) => planItemCard(p, it, i)).join('')}</div>
    <button class="btn dashed w100" data-a="pool" data-mode="plan">+ Übung aus dem Pool hinzufügen</button>
    <div class="row" style="gap:8px;margin-top:6px"><button class="btn md soft grow" data-a="planDup">Plan duplizieren</button><button class="btn md danger" data-a="planDel">Plan löschen</button></div>`;
  }
  return `<div class="wrap stack" style="gap:14px">
    <h1 class="title disp">Pläne</h1>
    <div class="chips">${ps.map(x => `<button class="chip ${x.id === ui.planSel ? 'on' : ''}" style="height:44px;border-radius:14px;font-size:15px;font-weight:800" data-a="planSel" data-id="${x.id}">${esc(x.name)}</button>`).join('')}
      <button class="chip" style="height:44px;width:44px;justify-content:center;border-style:dashed;border-radius:14px" data-a="planNew" aria-label="Neuen Plan anlegen">${svg('plus', 18, 2.4)}</button></div>
    <button class="card bg-butter row" style="border:0;text-align:left;border-radius:20px" data-a="pool" data-mode="manage">
      <span class="grow"><span class="disp" style="display:block;font-size:17px">Übungspool</span><span style="display:block;font-size:13px;font-weight:600">${poolN} Übungen · neue anlegen, Tipps &amp; Geräte-Einstellungen</span></span>${svg('chev', 20, 2.4)}</button>
    ${body}</div>`;
}
function planItemCard(p, it, i) {
  const ex = getEx(it.exId) || { name: it.exId };
  const open = ui.planOpen === it.id;
  const meta = targetMeta(it).replace(/ · Pause.*/, '') + (it.altExId ? ' · Alternative: ' + exName(it.altExId) : '');
  return `<div class="ex" data-drag="${it.id}" style="border:2px solid ${open ? 'var(--rose)' : 'transparent'}">
    <button class="row w100" data-a="planOpen" data-id="${it.id}" style="border:0;background:transparent;text-align:left;padding:10px 12px">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="var(--muted)"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>
      <span class="grow"><span class="nm" style="display:block">${esc(ex.name)}</span><span class="muted small hide-drag" style="display:block">${esc(meta)}</span></span>
      <span class="hide-drag" style="color:var(--muted)">${svg('pen', 16)}</span></button>
    ${open ? `<div class="body stack" style="padding:2px 12px 14px;gap:10px">
      <div class="grid3">
        <label class="field">Sätze<input inputmode="numeric" value="${it.sets}" data-in="pitem" data-id="${it.id}" data-f="sets"></label>
        <label class="field">Wdh. von<input inputmode="numeric" value="${it.repsMin}" data-in="pitem" data-id="${it.id}" data-f="repsMin"></label>
        <label class="field">bis<input inputmode="numeric" value="${it.repsMax}" data-in="pitem" data-id="${it.id}" data-f="repsMax"></label>
        <label class="field">Pause<input value="${esc(it.rest || '')}" data-in="pitem" data-id="${it.id}" data-f="rest"></label>
        <label class="field">Zusatz<input value="${esc(it.repsNote || '')}" placeholder="je Bein" data-in="pitem" data-id="${it.id}" data-f="repsNote"></label>
        <label class="field">+ kg/Schritt<input inputmode="decimal" value="${fmtIn(it.step != null ? it.step : (getEx(it.exId) || {}).step)}" data-in="pitem" data-id="${it.id}" data-f="step"></label>
      </div>
      <label class="field">Alternative<select data-in="pitem" data-id="${it.id}" data-f="altExId"><option value="">keine</option>${alive(DATA.pool).filter(x => x.id !== it.exId).sort((a, b) => a.name.localeCompare(b.name)).map(x => `<option value="${x.id}" ${it.altExId === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
      <div class="row" style="gap:8px"><button class="btn md grow" data-a="planOpen" data-id="${it.id}">Fertig</button><button class="btn md soft" data-a="tip" data-id="${it.exId}">Technik</button><button class="btn md danger" data-a="pitemDel" data-id="${it.id}">Entfernen</button></div>
    </div>` : ''}</div>`;
}

// ================= Ebenen (Seiten & Sheets) =================
function pageHead(title, sub, backAct = 'closeLayer') {
  return `<div class="row" style="height:48px"><button class="icon-btn" data-a="${backAct}" aria-label="Zurück">${svg('back', 20)}</button><div class="grow"><div class="disp" style="font-size:22px">${esc(title)}</div>${sub ? `<div class="muted small" style="font-weight:600">${esc(sub)}</div>` : ''}</div></div>`;
}

// Übung: Technik, Animation, Einstellungen, Verlauf
function pgExercise(exId) {
  const ex = getEx(exId); if (!ex) return '<div class="wrap">Übung nicht gefunden.</div>';
  const aid = ANIM_ID(ex);
  const sess = sessionsOf(ex.id);
  const rec = sess.length ? Math.max(...sess.map(s => topWeight(s.sets) ?? -1)) : null;
  const pts = [...sess].reverse().map(s => ({ d: s.h.date, v: topWeight(s.sets) })).filter(p => p.v != null);
  const ui_ = ui.exEdit === ex.id;
  return `<div class="wrap stack" style="gap:12px">${pageHead(ex.name, (GROUPS.find(g => g[0] === ex.group) || [, ''])[1])}
    ${aid ? `<section class="card stack" style="padding:10px;gap:10px;border-radius:26px">
      <div class="anim-box"><svg data-anim="${aid}" viewBox="0 0 320 200" role="img" aria-label="Animation: ${esc(ex.name)}"></svg></div>
      <div class="row" style="gap:8px"><button class="icon-btn" style="background:var(--rose);color:var(--on)" data-a="animPlay" aria-label="${ui.anim.playing ? 'Anhalten' : 'Abspielen'}">${svg(ui.anim.playing ? 'pause' : 'play', 18, 0)}</button>
      <div class="seg grow" style="grid-template-columns:1fr 1fr"><button class="${!ui.anim.slow ? 'on' : ''}" data-a="animSpeed" data-v="0">Normal</button><button class="${ui.anim.slow ? 'on' : ''}" data-a="animSpeed" data-v="1">Langsam</button></div></div></section>` : ''}
    <section class="card bg-mint stack" style="gap:10px;border-radius:20px">
      <div class="row" style="gap:8px;font-weight:800">${svg('sliders', 16, 2.4)} Meine Geräte-Einstellung</div>
      ${(ex.settings || []).map((s, i) => `<div class="row" style="gap:8px"><input class="inp" style="background:rgba(26,24,23,.1);border:0;color:var(--on);font-size:14px" value="${esc(s.label)}" placeholder="z. B. Sitz" data-in="exset" data-id="${ex.id}" data-i="${i}" data-f="label"><input class="inp" style="background:rgba(26,24,23,.1);border:0;color:var(--on);width:90px;font-weight:800" value="${esc(s.value)}" placeholder="Wert" data-in="exset" data-id="${ex.id}" data-i="${i}" data-f="value"><button class="icon-btn" style="background:transparent;color:var(--on);width:36px;height:36px;flex-basis:36px" data-a="exsetDel" data-id="${ex.id}" data-i="${i}" aria-label="Entfernen">${svg('x', 16)}</button></div>`).join('')}
      <button class="btn sm" style="background:rgba(26,24,23,.12);align-self:flex-start" data-a="exsetAdd" data-id="${ex.id}">+ Einstellung</button>
    </section>
    <section class="card stack" style="gap:8px">
      <div class="row between"><h2 class="sec">Technik</h2><button class="btn sm soft" data-a="exEdit" data-id="${ex.id}">${ui_ ? 'Fertig' : 'Bearbeiten'}</button></div>
      ${ui_ ? `<label class="field">Name<input value="${esc(ex.name)}" data-in="exf" data-id="${ex.id}" data-f="name"></label>
        <label class="field">Muskelgruppe<select data-in="exf" data-id="${ex.id}" data-f="group">${GROUPS.map(g => `<option value="${g[0]}" ${ex.group === g[0] ? 'selected' : ''}>${g[1]}</option>`).join('')}</select></label>
        <label class="field">Technik-Tipp<textarea rows="5" data-in="exf" data-id="${ex.id}" data-f="tip">${esc(ex.tip)}</textarea></label>
        <label class="field">Belastung<input value="${esc(ex.effort)}" data-in="exf" data-id="${ex.id}" data-f="effort"></label>
        <label class="field">Steigerung pro Schritt (kg)<input inputmode="decimal" value="${fmtIn(ex.step)}" data-in="exf" data-id="${ex.id}" data-f="step"></label>`
      : `<p style="margin:0;font-size:14px;line-height:1.55">${esc(ex.tip) || '<span class="muted">Noch kein Tipp hinterlegt.</span>'}</p>${ex.effort ? `<div><span class="pill" style="background:var(--card2);color:var(--ink);font-weight:600">${esc(ex.effort)}</span></div>` : ''}`}
    </section>
    <label class="field card" style="gap:8px"><span class="label">Meine Notiz</span><textarea rows="2" data-in="exf" data-id="${ex.id}" data-f="note" placeholder="Was willst du dir merken?" style="text-transform:none">${esc(ex.note)}</textarea></label>
    <section class="card stack" style="gap:8px"><div class="row between"><h2 class="sec">Verlauf</h2>${rec != null && rec >= 0 ? `<span class="pill bg-butter">Rekord ${fmt(rec)} kg 🏆</span>` : ''}</div>
      ${pts.length > 1 ? lineChart(pts, { label: fmt(pts[pts.length - 1].v) + ' kg', aria: ex.name + ' Gewichtsverlauf' }) : ''}
      ${sess.length ? sess.slice(0, 6).map(s => `<div class="list-row" style="font-size:13px;align-items:flex-start"><span style="font-weight:700;width:56px">${fmtDate(s.h.date, true)}</span><span class="grow muted">${s.sets.map(setStr).join(', ')}${s.h.light ? ' · leichter Tag' : ''}</span></div>`).join('') : '<div class="empty">Noch nicht trainiert.</div>'}
    </section>
    ${ui.layers.length > 1 || !draft ? '' : ''}
    <button class="btn danger" data-a="exDel" data-id="${ex.id}">Übung aus dem Pool löschen</button>
  </div><div class="page-bottom"><div><button class="btn big w100" data-a="closeLayer">Fertig</button></div></div>`;
}

// Übungspool: ersetzen / hinzufügen / verwalten
function pgPool() {
  const P = ui.pool;
  const mode = P.mode;
  const cur = mode === 'replace' && draft && draft.items[P.key] ? getEx(draft.items[P.key].exId) : null;
  const titles = { replace: 'Ersetzt heute: ' + (cur ? cur.name : ''), add: 'Wird ans Ende von ' + (draft ? draft.planName : '') + ' gehängt', plan: 'Hinzufügen zu ' + ((getPlan(ui.planSel) || {}).name || ''), manage: alive(DATA.pool).length + ' Übungen' };
  const groups = (cur ? [['suggest', 'Vorschläge']] : []).concat([['all', 'Alle']]).concat(GROUPS);
  if (!P.group) P.group = cur ? 'suggest' : 'all';
  const cta = mode === 'manage' ? '' : `<div class="page-bottom"><div><button class="btn big w100" data-a="poolGo" ${P.pick ? '' : 'disabled'}>${P.pick ? (mode === 'replace' ? 'Durch „' + esc(exName(P.pick)) + '“ ersetzen' : '„' + esc(exName(P.pick)) + '“ hinzufügen') : 'Übung auswählen'}</button></div></div>`;
  return `<div class="wrap stack" style="gap:12px">${pageHead('Übungspool', titles[mode])}
    ${mode === 'replace' || mode === 'add' ? `<div class="seg" style="grid-template-columns:1fr 1fr"><button class="${mode === 'replace' ? 'on' : ''}" data-a="poolMode" data-v="replace" ${P.key ? '' : 'disabled'}>Ersetzen</button><button class="${mode === 'add' ? 'on' : ''}" data-a="poolMode" data-v="add">Hinzufügen</button></div>` : ''}
    <label class="row card" style="padding:0 14px;height:48px;border-radius:15px;color:var(--muted)">${svg('search', 18)}<input id="poolq" class="grow" style="border:0;background:transparent;outline:none;font-size:15px;color:var(--ink)" placeholder="Übung suchen …" value="${esc(P.q || '')}" data-in="poolq"></label>
    <div class="chips">${groups.map(g => `<button class="chip ${P.group === g[0] ? 'on' : ''}" data-a="poolGroup" data-v="${g[0]}">${g[1]}</button>`).join('')}</div>
    <div id="poollist" class="stack" style="gap:6px">${poolList()}</div>
    <button class="btn dashed" data-a="exNew">+ Neue Übung im Pool anlegen</button>
  </div>${cta}`;
}
function poolList() {
  const P = ui.pool;
  const cur = P.mode === 'replace' && draft && draft.items[P.key] ? getEx(draft.items[P.key].exId) : null;
  let L = alive(DATA.pool);
  const q = (P.q || '').trim().toLowerCase();
  if (q) L = L.filter(x => x.name.toLowerCase().includes(q));
  else if (P.group === 'suggest' && cur) L = L.filter(x => x.group === cur.group && x.id !== cur.id);
  else if (P.group !== 'all' && P.group !== 'suggest') L = L.filter(x => x.group === P.group);
  L.sort((a, b) => a.name.localeCompare(b.name));
  const inPlans = id => plansAlive().filter(p => p.items.some(i => i.exId === id)).map(p => planLetter(p));
  if (!L.length) return '<div class="empty">Nichts gefunden. Leg die Übung unten neu an.</div>';
  return L.map(x => {
    const s = sessionsOf(x.id)[0];
    const ip = inPlans(x.id);
    const meta = (ip.length ? 'in Plan ' + ip.join(' & ') + ' · ' : '') + (s ? 'zuletzt ' + daysAgo(s.h.date) + (topWeight(s.sets) != null ? ' · ' + setStr(s.sets.find(z => num(z.w) === topWeight(s.sets))) : '') : 'noch nie gemacht');
    const on = P.pick === x.id;
    return `<button class="row card" style="border:2px solid ${on ? 'var(--rose)' : 'transparent'};padding:10px 12px;border-radius:16px;text-align:left" data-a="poolPick" data-id="${x.id}">
      <span class="dot" style="width:10px;height:10px;border-radius:5px;background:${GROUP_COLOR[x.group] || 'var(--muted)'}"></span>
      <span class="grow"><span style="display:block;font-weight:700">${esc(x.name)}</span><span class="muted small" style="display:block">${esc(meta)}</span></span>
      ${P.mode === 'manage' ? svg('chev', 18) : `<span class="check ${on ? 'on' : ''}" style="width:30px;height:30px;border-radius:15px">${svg(on ? 'check' : 'plus', 15, 3)}</span>`}</button>`;
  }).join('');
}

// Aktionen für eine Übung im Training
function shExMenu(key) {
  const it = draft.items[key]; const ex = getEx(it.exId);
  const pi = it.planItemId ? (getPlan(draft.planId) || { items: [] }).items.find(x => x.id === it.planItemId) : null;
  const pos = draft.order.filter(k => !draft.items[k].skipped).indexOf(key) + 1;
  const A = (act, icon, bg, title, sub, danger) => `<button class="action" data-a="${act}" data-k="${key}"><span class="ai" style="background:${bg}">${svg(icon, 20)}</span><span class="grow"><b style="${danger ? 'color:var(--danger)' : ''}">${title}</b><small>${sub}</small></span></button>`;
  return `<div style="padding:0 4px"><div class="muted small" style="font-weight:700">${it.skipped ? 'übersprungen' : 'Übung ' + pos + ' von ' + draft.order.filter(k => !draft.items[k].skipped).length}</div><div class="disp" style="font-size:22px">${esc(ex.name)}</div></div>
    ${A('mReplace', 'swap', 'var(--lilac)', 'Durch andere Übung ersetzen', 'Aus deinem Übungspool wählen')}
    ${pi && pi.altExId && pi.altExId !== it.exId ? A('mAlt', 'alt', 'var(--lilac)', 'Alternative: ' + esc(exName(pi.altExId)), 'Deine hinterlegte Alternative') : ''}
    ${pi && it.exId !== pi.exId ? A('mOrig', 'alt', 'var(--lilac)', 'Zurück zu ' + esc(exName(pi.exId)), 'Hauptübung aus dem Plan') : ''}
    ${A('mLater', 'later', 'var(--butter)', 'Später machen', 'Ans Ende schieben, z. B. wenn das Gerät besetzt ist')}
    ${it.skipped ? A('mUnskip', 'plus', 'var(--peach)', 'Doch machen', 'Wieder in die Reihenfolge aufnehmen') : A('mSkip', 'skip', 'var(--peach)', 'Heute überspringen', 'Bleibt im Plan, wird heute nicht gewertet')}
    ${A('mTip', 'sliders', 'var(--mint)', 'Geräte-Einstellung & Notizen', (ex.settings || []).filter(s => s.value).map(s => s.label + ' ' + s.value).join(' · ') || 'Technik, Animation, Einstellungen')}
    ${A('mRemove', 'trash', 'var(--rose)', 'Aus dem Training entfernen', 'Schon eingetragene Sätze werden verworfen', true)}
    <button class="row card" style="background:var(--card2);border:0;text-align:left;border-radius:16px;padding:12px 14px" data-a="planToo">
      <span class="grow"><b style="display:block;font-size:14px">Auch im Plan übernehmen</b><span class="muted small">${ui.planToo ? 'Ersetzen, Verschieben und Entfernen gelten dauerhaft für ' + esc(draft.planName) : 'Aus: gilt nur für heute, dein Plan bleibt wie er ist'}</span></span>
      <span class="switch ${ui.planToo ? 'on' : ''}"></span></button>`;
}

// Aufwärmen
function pgWarmup() {
  const W = draft.warmup;
  const dev = CARDIO[W.device] || CARDIO.band;
  const last = histAlive().find(h => h.warmup);
  const R = DATA.warmup.routine;
  const doneN = R.filter(m => W.mob[m.id]).length;
  return `<div class="wrap stack" style="gap:12px">${pageHead('Aufwärmen', 'wird mit deinem Training gespeichert')}
    <section class="card stack" style="gap:12px">
      <div class="row between" style="align-items:baseline"><h2 class="sec">Cardio</h2>${last ? `<span class="muted small" style="font-weight:600">Letztes Mal: ${esc(last.warmup.split(' · ').slice(0, 2).join(' · '))}</span>` : ''}</div>
      <div class="chips">${Object.entries(CARDIO).map(([k, v]) => `<button class="chip ${W.device === k ? 'on' : ''}" data-a="wuDev" data-v="${k}">${v[0]}</button>`).join('')}</div>
      <div class="grid3">${dev[1].map(([k, l]) => `<label class="field">${l}<input inputmode="decimal" style="text-align:center;font-weight:800;font-size:17px" value="${esc((W.vals[W.device] || {})[k] || '')}" data-in="wu" data-f="${k}"></label>`).join('')}</div>
    </section>
    <section class="card stack" style="gap:6px">
      <div class="row between" style="align-items:baseline;margin-bottom:4px"><h2 class="sec">Mobilisation</h2><span class="muted small" style="font-weight:700">${doneN} von ${R.length}</span></div>
      ${R.map(m => { const on = !!W.mob[m.id]; return `<div class="row" style="gap:8px"><button class="row grow" style="border:0;border-radius:14px;background:${on ? 'var(--tint)' : 'transparent'};text-align:left;padding:9px 10px;transition:background-color .35s" data-a="wuMob" data-id="${m.id}">
        <span class="check ${on ? 'on' : ''}" style="width:30px;height:30px;border-radius:10px">${on ? svg('check', 16, 3) : ''}</span><span class="grow" style="font-weight:600">${esc(m.name)}</span><span class="muted" style="font-size:13px;font-weight:600">${esc(m.reps)}</span></button>
        ${ui.wuEdit ? `<button class="icon-btn" style="background:transparent;color:var(--danger);width:36px;height:36px;flex-basis:36px" data-a="wuDel" data-id="${m.id}" aria-label="Entfernen">${svg('trash', 16)}</button>` : ''}</div>`; }).join('')}
      <div class="row" style="gap:8px;padding-top:6px"><button class="btn sm dashed" data-a="wuAdd">+ Übung</button><button class="btn sm soft" data-a="wuEditT">${ui.wuEdit ? 'Fertig' : 'Routine bearbeiten'}</button></div>
    </section>
    <section class="card bg-butter stack" style="gap:8px;border-radius:22px">
      <div style="font-weight:800">Aufwärmsätze</div>
      <div style="font-size:13px;line-height:1.45">Vor der ersten schweren Übung 1–2 leichte Sätze. Die trägst du direkt bei der Übung mit <b>+ A-Satz</b> ein. Sie werden gespeichert, zählen aber nicht für Rekorde und Steigerung.</div>
    </section>
  </div><div class="page-bottom"><div><button class="btn big w100 ${doneN === R.length && R.length ? 'mint' : ''}" data-a="closeLayer">${doneN === R.length && R.length ? 'Aufgewärmt, los geht’s ✓' : 'Zurück zum Training'}</button></div></div>`;
}

// Abschluss
function pgDone() {
  const s = ui.summary; const h = DATA.history.find(x => x.id === s.id);
  const ws = weekStats();
  const colors = ['var(--rose)', 'var(--mint)', 'var(--peach)', 'var(--butter)', 'var(--lilac)'];
  const conf = Array.from({ length: 18 }, (_, i) => `<span style="left:${(i * 53) % 92 + 3}%;top:${(i * 37) % 90 + 10}px;width:${i % 3 ? 10 : 7}px;height:${i % 2 ? 8 : 14}px;background:${colors[i % 5]};animation-delay:${(i % 6) * 0.12}s"></span>`).join('');
  const goalMsg = ws.thisWeek >= ws.goal ? `Wochenziel erreicht: ${ws.thisWeek} von ${ws.goal}.${ws.streak > 1 ? ' Das sind jetzt ' + ws.streak + ' Wochen in Folge!' : ''}` : `Diese Woche: ${ws.thisWeek} von ${ws.goal} Trainings.`;
  return `<div class="confetti" aria-hidden="true">${conf}</div><div class="wrap stack" style="gap:18px;padding-top:calc(50px + var(--safe-t));position:relative">
    <div class="stack" style="align-items:center;text-align:center;gap:12px"><span class="sticker">Geschafft!</span><h1 class="disp" style="margin:0;font-size:36px;line-height:1.05">Stark gemacht,<br>Sabi ♡</h1><div class="muted" style="font-weight:600">${esc(h.planName)} · ${fmtDate(h.date)}</div></div>
    <div class="grid3">
      <div class="card" style="text-align:center;padding:14px 8px;border-radius:20px"><div class="disp" style="font-size:24px">${h.duration || '–'}<span style="font-size:14px"> min</span></div><div class="muted small" style="font-weight:600">Dauer</div></div>
      <div class="card" style="text-align:center;padding:14px 8px;border-radius:20px"><div class="disp" style="font-size:24px">${setCount(h)}</div><div class="muted small" style="font-weight:600">Sätze</div></div>
      <div class="card" style="text-align:center;padding:14px 8px;border-radius:20px"><div class="disp" style="font-size:24px">${volumeOf(h) >= 1000 ? fmt(volumeOf(h) / 1000) + '<span style="font-size:14px"> t</span>' : Math.round(volumeOf(h)) + '<span style="font-size:14px"> kg</span>'}</div><div class="muted small" style="font-weight:600">bewegt</div></div>
    </div>
    ${s.prs.length ? `<div class="card bg-butter stack" style="gap:10px;border-radius:24px"><div class="disp" style="font-size:18px">${s.prs.length} ${s.prs.length > 1 ? 'neue Rekorde' : 'neuer Rekord'} 🏆</div>${s.prs.map(p => `<div class="row between" style="font-size:14px;font-weight:600"><span>${esc(p.name)}</span><span style="font-weight:800;white-space:nowrap">${fmt(p.w)} kg <span style="opacity:.6;font-weight:600">(${fmt(p.prev)})</span></span></div>`).join('')}</div>` : ''}
    ${s.better.length ? `<div class="card stack" style="gap:10px;border-radius:24px"><div style="font-weight:800">Besser als letztes Mal</div>${s.better.map(b => `<div class="row" style="font-size:14px"><span class="pill bg-mint">${esc(b.text)}</span><span>${esc(b.name)}</span></div>`).join('')}</div>` : ''}
    <div class="card bg-peach row" style="border-radius:20px;font-weight:700;font-size:14px"><span style="font-size:22px">${ws.thisWeek >= ws.goal ? '🔥' : '💪'}</span><span>${goalMsg}</span></div>
    <button class="btn big" data-a="toMood">Weiter: Wie war’s?</button>
  </div>`;
}
function pgMood() {
  const h = DATA.history.find(x => x.id === ui.summary.id);
  const M = ui.mood;
  return `<div class="wrap stack" style="gap:18px;padding-top:calc(36px + var(--safe-t))">
    <div><div class="muted" style="font-weight:600;font-size:13px">${esc(h.planName)} · optional, dauert 10 Sekunden</div><h1 class="disp" style="margin:4px 0 0;font-size:34px">Wie war’s?</h1></div>
    <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px">${MOODS.map((m, i) => { const c = ['var(--peach)', 'var(--butter)', 'var(--lilac)', 'var(--mint)', 'var(--rose)'][i]; return `<button class="mood ${M.mood === i ? 'on' : ''}" style="${M.mood === i ? 'background:' + c + ';border-color:' + c : ''}" data-a="mood" data-v="${i}" aria-pressed="${M.mood === i}"><span>${m[0]}</span>${m[1]}</button>`; }).join('')}</div>
    <div class="stack" style="gap:8px"><div style="font-weight:800">Wie anstrengend?</div><div class="seg" style="grid-template-columns:repeat(4,minmax(0,1fr))">${EFFORTS.map((e, i) => `<button class="${M.effort === i ? 'on' : ''}" data-a="effort" data-v="${i}">${e}</button>`).join('')}</div></div>
    <div class="stack" style="gap:8px"><div style="font-weight:800">Was passt heute? <span class="muted" style="font-weight:600;font-size:13px">mehrere möglich</span></div><div class="chips">${TAGS.map(t => `<button class="chip ${M.tags.includes(t) ? 'on' : ''}" data-a="tag" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>
    ${M.tags.includes('Muskelkater') || M.effort === 0 || draftLightFlag(h) ? `<div class="card row" style="background:var(--card2);font-size:13px;border-radius:16px"><span style="font-size:18px">🌙</span><span>Wird als <b>leichter Tag</b> gespeichert. Die Steigerungs-Vorschläge orientieren sich dann an deinem letzten normalen Training.</span></div>` : ''}
    <label class="field" style="font-size:15px;color:var(--ink);font-weight:800">Notiz<textarea rows="3" id="moodNote" placeholder="Was willst du dir für nächstes Mal merken?">${esc(M.note)}</textarea></label>
    <div class="muted small">Später siehst du im Verlauf, wie Stimmung und Leistung zusammenhängen.</div>
  </div><div class="page-bottom"><div><button class="btn big ghost" data-a="moodSkip">Überspringen</button><button class="btn big grow" data-a="moodSave">Speichern</button></div></div>`;
}
const draftLightFlag = h => !!h.light;

// Training im Verlauf bearbeiten
function pgHistEdit() {
  const E = ui.hEdit;
  return `<div class="wrap stack" style="gap:12px">${pageHead('Training bearbeiten', E.planName)}
    <section class="card stack" style="gap:10px"><label class="field">Datum<input type="date" id="he-date" value="${E.date.slice(0, 10)}"></label>
      <button class="row" style="border:0;background:transparent;padding:4px 0;text-align:left" data-a="heLight"><span class="grow" style="font-weight:700">Leichter Tag</span><span class="switch ${E.light ? 'on' : ''}"></span></button></section>
    ${E.exercises.map((e, ei) => `<section class="card stack" style="gap:8px"><div class="row between"><b>${esc(e.name)}</b><button class="btn sm danger" data-a="heExDel" data-i="${ei}">Entfernen</button></div>
      ${e.sets.map((s, si) => `<div class="row" style="gap:8px"><span class="disp" style="width:24px;text-align:center">${s.warm ? 'A' : si + 1}</span><input class="inp" inputmode="decimal" style="text-align:center" value="${esc(String(s.w).replace('.', ','))}" placeholder="kg" data-in="he" data-e="${ei}" data-s="${si}" data-f="w"><span class="muted">×</span><input class="inp" inputmode="numeric" style="text-align:center" value="${esc(s.r)}" placeholder="Wdh." data-in="he" data-e="${ei}" data-s="${si}" data-f="r"><button class="icon-btn" style="background:transparent;color:var(--danger);width:36px;height:36px;flex-basis:36px" data-a="heSetDel" data-e="${ei}" data-s="${si}" aria-label="Satz löschen">${svg('x', 16)}</button></div>`).join('')}
      <button class="btn sm dashed" style="align-self:flex-start" data-a="heSetAdd" data-e="${ei}">+ Satz</button></section>`).join('')}
    <label class="field card">Notiz<textarea rows="2" id="he-note">${esc(E.note || '')}</textarea></label>
  </div><div class="page-bottom"><div><button class="btn big ghost" data-a="closeLayer">Abbrechen</button><button class="btn big grow" data-a="heSave">Speichern</button></div></div>`;
}

// Einstellungen
function pgSettings() {
  const c = Sync.cfg(), st = Sync.st;
  const stat = { off: ['var(--card2)', 'nicht verbunden'], ok: ['var(--mint)', c.lastSync ? 'synchron · ' + new Date(c.lastSync).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : 'synchron'], pending: ['var(--butter)', 'sichert gleich …'], busy: ['var(--lilac)', 'sichert …'], offline: ['var(--peach)', 'offline – wird später hochgeladen'], error: ['var(--rose)', st.msg || 'Fehler'] }[st.status] || ['var(--card2)', st.status];
  return `<div class="wrap stack" style="gap:14px">${pageHead('Einstellungen')}
    <section class="card stack" style="gap:12px">
      <div class="row between"><h2 class="sec">Sync mit GitHub</h2><span class="pill" style="background:${stat[0]};${st.status === 'off' ? 'color:var(--ink)' : ''}">${esc(stat[1])}</span></div>
      <label class="field">GitHub-Benutzername<input id="s-owner" value="${esc(c.owner || '')}" placeholder="sabimay" autocapitalize="off" autocorrect="off" spellcheck="false"></label>
      <label class="field">Privates Daten-Repository<input id="s-repo" value="${esc(c.repo || '')}" placeholder="sabi-fitness-daten" autocapitalize="off" autocorrect="off" spellcheck="false"></label>
      <label class="field">Zugangs-Token<input id="s-token" type="password" value="${esc(c.token || '')}" placeholder="github_pat_…" autocapitalize="off" autocorrect="off" spellcheck="false"></label>
      <div class="row" style="gap:8px"><button class="btn md grow" data-a="syncSave">${Sync.ok() ? 'Jetzt synchronisieren' : 'Verbinden'}</button>${Sync.ok() ? `<button class="btn md ghost" data-a="syncOff">Trennen</button>` : ''}</div>
      <details class="card" style="background:var(--card2);padding:12px 14px;border-radius:13px"><summary style="font-weight:700;font-size:13px;cursor:pointer">So richtest du den Sync ein</summary>
        <ol class="muted" style="margin:10px 0 0;padding-left:20px;font-size:13px;line-height:1.55">
          <li>Auf GitHub ein neues <b style="color:var(--ink)">privates</b> Repository anlegen, z. B. „sabi-fitness-daten“.</li>
          <li>Unter Settings → Developer settings → Fine-grained tokens einen Token erstellen: nur für dieses Repository, Recht „Contents: Read and write“.</li>
          <li>Benutzername, Repository und Token hier eintragen. Das machst du einmal pro Gerät.</li></ol>
        <div class="muted small" style="margin-top:8px">Der Token bleibt nur auf diesem Gerät gespeichert.</div></details>
    </section>
    <section class="card stack" style="gap:14px"><h2 class="sec">Darstellung &amp; Ziele</h2>
      <div class="seg" style="grid-template-columns:repeat(3,minmax(0,1fr))">${[['dark', 'Dunkel'], ['light', 'Hell'], ['auto', 'Automatisch']].map(([k, l]) => `<button class="${local.theme === k ? 'on' : ''}" data-a="theme" data-v="${k}">${l}</button>`).join('')}</div>
      <div class="row"><div class="grow"><div style="font-weight:700">Wochenziel</div><div class="muted small">Trainings pro Woche für deine Serie</div></div>
        <button class="icon-btn outline" style="border-radius:14px" data-a="goal" data-v="-1" aria-label="Weniger">−</button><span class="disp" style="font-size:24px;width:28px;text-align:center">${DATA.prefs.weekGoal}</span><button class="icon-btn outline" style="border-radius:14px" data-a="goal" data-v="1" aria-label="Mehr">+</button></div>
    </section>
    <section class="card stack" style="gap:12px"><h2 class="sec">Backup</h2>
      <div class="muted" style="font-size:13px">Mit Sync liegt eine Kopie samt Versionsgeschichte auf GitHub. Zusätzlich kannst du jederzeit eine Datei sichern oder ein Backup (auch aus der alten App) einspielen.</div>
      <div class="row" style="gap:8px"><button class="btn md soft grow" data-a="export">Exportieren</button><button class="btn md soft grow" data-a="import">Importieren</button></div>
      <input type="file" id="importFile" accept="application/json,.json" class="hidden">
    </section>
    <div class="muted small" style="text-align:center">sabi.fit ${APP_VERSION} · Du musst nicht perfekt sein, nur dranbleiben ♡</div>
  </div>`;
}

// ================= Aktionen =================
const A = {};
A.nav = el => { ui.view = el.dataset.v; ui.layers = []; render(); scrollTo(0, 0); };
A.closeLayer = () => closeLayer();
A.settings = () => openLayer('page', pgSettings);
A.start = el => { if (draft) { ui.view = 'workout'; render(); return; } startWorkout(el.dataset.id); };
A.resume = () => { ui.view = 'workout'; render(); scrollTo(0, 0); };
A.leave = () => { ui.view = 'train'; render(); scrollTo(0, 0); };
A.discard = async () => { if (await dialog({ title: 'Training verwerfen?', text: 'Alle Eingaben dieses Trainings gehen verloren.', ok: 'Verwerfen', danger: true })) { draft = null; saveDraft(); ui.view = 'train'; render(); } };
A.light = () => { draft.light = !draft.light; saveDraft(); render(); };
A.focus = el => { if (Date.now() - Drag.justDropped < 400) return; draft.cur = el.dataset.k; saveDraft(); render(); const c = $('.ex.active'); if (c) c.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
A.check = el => {
  const it = draft.items[el.dataset.k], s = it.sets[+el.dataset.i];
  if (!s.done) { if (!s.r && s.ph) s.r = s.ph; s.done = true; ui.flash = it.key + ':' + el.dataset.i; if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) {} }
  else { s.done = false; ui.flash = null; }
  draft.cur = it.key; saveDraft(); render(); ui.flash = null;
  if (itemDone(it)) setTimeout(() => { if (!draft || draft.cur !== it.key) return; draft.cur = null; saveDraft(); render(); const c = $('.ex.active'); if (c) c.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 750);
};
A.addset = el => { const it = draft.items[el.dataset.k]; const l = it.sets.filter(s => !s.warm).slice(-1)[0] || {}; it.sets.push({ w: l.w || '', r: '', ph: l.ph || '', done: false }); draft.cur = it.key; saveDraft(); render(); };
A.addwarm = el => { const it = draft.items[el.dataset.k]; const first = it.sets.findIndex(s => !s.warm); const w = num((it.sets[first] || {}).w); it.sets.splice(Math.max(0, it.sets.filter(s => s.warm).length), 0, { w: w ? fmtIn(Math.round(w * 0.5 * 2) / 2) : '', r: '', ph: '12', done: false, warm: true }); draft.cur = it.key; saveDraft(); render(); };
A.delset = el => { const it = draft.items[el.dataset.k]; if (it.sets.length > 1 && !it.sets[it.sets.length - 1].done) it.sets.pop(); saveDraft(); render(); };
A.exmenu = el => { ui.planToo = false; openLayer('sheet', () => shExMenu(el.dataset.k)); };
A.planToo = () => { ui.planToo = !ui.planToo; renderLayers(); };
function planOf() { return draft ? getPlan(draft.planId) : null; }
A.mReplace = el => { ui.layers.pop(); openPool('replace', el.dataset.k); };
function replaceItem(key, exId) {
  const it = draft.items[key];
  const ex = getEx(exId);
  it.exId = exId; it.sets = initSets(it.target, ex);
  if (ui.planToo && it.planItemId) { const p = planOf(); const pi = p && p.items.find(x => x.id === it.planItemId); if (pi) { pi.exId = exId; touch(p); save(); } }
  draft.cur = key; saveDraft();
}
A.mAlt = el => { const it = draft.items[el.dataset.k]; const pi = planOf().items.find(x => x.id === it.planItemId); replaceItem(it.key, pi.altExId); ui.layers.pop(); render(); toast('Alternative übernommen'); };
A.mOrig = el => { const it = draft.items[el.dataset.k]; const pi = planOf().items.find(x => x.id === it.planItemId); replaceItem(it.key, pi.exId); ui.layers.pop(); render(); };
A.mLater = el => {
  const k = el.dataset.k; draft.order = draft.order.filter(x => x !== k).concat(k); if (draft.cur === k) draft.cur = null;
  const it = draft.items[k];
  if (ui.planToo && it.planItemId) { const p = planOf(); const i = p.items.findIndex(x => x.id === it.planItemId); if (i >= 0) { p.items.push(p.items.splice(i, 1)[0]); touch(p); save(); } }
  saveDraft(); ui.layers.pop(); render(); toast('Ans Ende geschoben');
};
A.mSkip = el => { const it = draft.items[el.dataset.k]; it.skipped = true; if (draft.cur === it.key) draft.cur = null; saveDraft(); ui.layers.pop(); render(); };
A.mUnskip = el => { const it = draft.items[el.dataset.k]; it.skipped = false; draft.cur = it.key; saveDraft(); ui.layers.pop(); render(); };
A.mTip = el => { ui.layers.pop(); openExercise(draft.items[el.dataset.k].exId); };
A.mRemove = async el => {
  const k = el.dataset.k, it = draft.items[k];
  if (itemStarted(it) && !(await dialog({ title: 'Übung entfernen?', text: 'Die eingetragenen Sätze werden verworfen.', ok: 'Entfernen', danger: true }))) return;
  draft.order = draft.order.filter(x => x !== k); delete draft.items[k]; if (draft.cur === k) draft.cur = null;
  if (ui.planToo && it.planItemId) { const p = planOf(); p.items = p.items.filter(x => x.id !== it.planItemId); touch(p); save(); }
  saveDraft(); ui.layers.pop(); render();
};
A.tip = el => openExercise(el.dataset.id);
function openExercise(id) { ui.exEdit = null; openLayer('page', () => pgExercise(id)); }
A.animPlay = () => { ui.anim.playing = !ui.anim.playing; const el = $('svg[data-anim]'); const p = el && Anim.find(el); if (p) p.playing = ui.anim.playing; const b = $('[data-a=animPlay]'); if (b) b.innerHTML = svg(ui.anim.playing ? 'pause' : 'play', 18, 0); };
A.animSpeed = el => { ui.anim.slow = el.dataset.v === '1'; $$('[data-a=animSpeed]').forEach(b => b.classList.toggle('on', b.dataset.v === el.dataset.v)); const s = $('svg[data-anim]'); const p = s && Anim.find(s); if (p) p.dur = ui.anim.slow ? 6000 : 3400; };
A.exEdit = el => { ui.exEdit = ui.exEdit === el.dataset.id ? null : el.dataset.id; renderLayers(); };
A.exsetAdd = el => { const ex = getEx(el.dataset.id); ex.settings = (ex.settings || []).concat({ label: '', value: '' }); touch(ex); save(); renderLayers(); const ins = $$('.page [data-in=exset][data-f=label]'); if (ins.length) ins[ins.length - 1].focus(); };
A.exsetDel = el => { const ex = getEx(el.dataset.id); ex.settings.splice(+el.dataset.i, 1); touch(ex); save(); renderLayers(); };
A.exNew = async () => {
  const r = await dialog({ title: 'Neue Übung', fields: [{ label: 'Name', ph: 'z. B. Hackenschmidt' }], ok: 'Anlegen' });
  if (!r || !r[0].trim()) return;
  let id = slug(r[0].trim()); if (DATA.pool.some(p => p.id === id && !p.deleted)) { toast('Gibt es schon im Pool'); return; }
  const ex = { id, name: r[0].trim(), group: (ui.pool && ui.pool.group && GROUPS.some(g => g[0] === ui.pool.group)) ? ui.pool.group : 'po', tip: '', effort: '', step: 2.5, settings: [], note: '', updatedAt: nowIso() };
  DATA.pool = DATA.pool.filter(p => p.id !== id); DATA.pool.push(ex); save();
  if (ui.pool && ui.pool.mode !== 'manage') { ui.pool.pick = id; ui.pool.q = ''; renderLayers(); }
  else { ui.exEdit = id; openLayer('page', () => pgExercise(id)); }
};
A.exDel = async el => {
  const id = el.dataset.id;
  const used = plansAlive().filter(p => p.items.some(i => i.exId === id));
  if (used.length) { await dialog({ title: 'Noch in Benutzung', text: 'Die Übung steckt noch in ' + used.map(p => esc(p.name)).join(' und ') + '. Entferne sie dort zuerst.', ok: 'Okay', cancel: null }); return; }
  if (!(await dialog({ title: 'Übung löschen?', text: 'Dein Verlauf bleibt erhalten.', ok: 'Löschen', danger: true }))) return;
  const ex = getEx(id); ex.deleted = true; touch(ex); save(); closeLayer();
};

// Pool
function openPool(mode, key) { ui.pool = { mode, key: key || null, q: '', group: null, pick: null }; openLayer('page', pgPool); }
A.pool = el => openPool(el.dataset.mode, el.dataset.k);
A.poolMode = el => { ui.pool.mode = el.dataset.v; ui.pool.group = null; renderLayers(); };
A.poolGroup = el => { ui.pool.group = el.dataset.v; ui.pool.q = ''; renderLayers(); };
A.poolPick = el => { if (ui.pool.mode === 'manage') { openExercise(el.dataset.id); return; } ui.pool.pick = el.dataset.id; renderLayers(); };
A.poolGo = () => {
  const P = ui.pool; if (!P.pick) return;
  if (P.mode === 'replace') { replaceItem(P.key, P.pick); toast('Ersetzt durch ' + exName(P.pick)); }
  else if (P.mode === 'add') {
    const ex = getEx(P.pick);
    const t = { sets: 3, repsMin: 8, repsMax: 12, repsNote: '', rest: '', step: null };
    const d = newDraftItem(ex.id, t, null); draft.items[d.key] = d; draft.order.push(d.key); draft.cur = d.key; saveDraft();
    toast(ex.name + ' hinzugefügt');
  } else if (P.mode === 'plan') {
    const p = getPlan(ui.planSel);
    p.items.push({ id: p.id + '-' + uid(), exId: P.pick, sets: 3, repsMin: 8, repsMax: 12, repsNote: '', rest: '60–90 Sek.', step: null, altExId: null });
    touch(p); save(); toast(exName(P.pick) + ' hinzugefügt');
  }
  ui.layers = []; render();
  if (P.mode !== 'plan') { const c = $('.ex.active'); if (c) c.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
};

// Aufwärmen
A.warmup = () => openLayer('page', pgWarmup);
A.wuDev = el => { draft.warmup.device = el.dataset.v; saveDraft(); renderLayers(); };
A.wuMob = el => { const m = draft.warmup.mob; m[el.dataset.id] = !m[el.dataset.id]; saveDraft(); renderLayers(); };
A.wuEditT = () => { ui.wuEdit = !ui.wuEdit; renderLayers(); };
A.wuAdd = async () => { const r = await dialog({ title: 'Mobilisations-Übung', fields: [{ label: 'Name', ph: 'z. B. Ausfallschritt mit Drehung' }, { label: 'Wiederholungen', ph: '10×' }], ok: 'Hinzufügen' }); if (!r || !r[0].trim()) return; DATA.warmup.routine.push({ id: 'mob-' + uid(), name: r[0].trim(), reps: r[1].trim() }); touch(DATA.warmup); save(); renderLayers(); };
A.wuDel = el => { DATA.warmup.routine = DATA.warmup.routine.filter(m => m.id !== el.dataset.id); touch(DATA.warmup); save(); renderLayers(); };

// Beenden
A.finish = async () => {
  if (!draft) return;
  const open = draft.order.filter(k => !draft.items[k].skipped && !itemDone(draft.items[k])).map(k => exName(draft.items[k].exId));
  const any = draft.order.some(k => draft.items[k].sets.some(s => s.done && !s.warm));
  if (!any) { toast('Hake zuerst mindestens einen Satz ab'); return; }
  if (open.length && !(await dialog({ title: 'Schon fertig für heute?', text: 'Noch ' + open.length + (open.length === 1 ? ' Übung' : ' Übungen') + ' offen: ' + open.map(esc).join(', ') + '. Gespeichert wird nur, was du abgehakt hast.', ok: 'Trotzdem beenden', cancel: 'Weiter trainieren' }))) return;
  const W = draft.warmup || {};
  const dv = W.vals && W.vals[W.device];
  let wu = '';
  if (dv && Object.values(dv).some(v => v)) wu = CARDIO[W.device][0] + ' · ' + CARDIO[W.device][1].filter(([k]) => dv[k]).map(([k, l]) => dv[k] + ' ' + (k === 'min' ? 'min' : l)).join(' · ');
  const mobN = DATA.warmup.routine.filter(m => (W.mob || {})[m.id]).length;
  if (mobN) wu += (wu ? ' · ' : '') + mobN + ' Mobi-Übungen';
  const h = {
    id: 'h-' + uid(), date: nowIso(), planId: draft.planId, planName: draft.planName,
    duration: Math.max(1, Math.round((Date.now() - new Date(draft.startedAt)) / 60000)),
    exercises: draft.order.map(k => draft.items[k]).filter(it => !it.skipped).map(it => ({ exId: it.exId, name: exName(it.exId), sets: it.sets.filter(s => s.done).map(s => ({ w: String(num(s.w) ?? ''), r: String(num(s.r) ?? ''), ...(s.warm ? { warm: true } : {}) })) })).filter(e => e.sets.length),
    warmup: wu || null, mood: null, effort: null, tags: [], note: '', light: !!draft.light, prs: 0, updatedAt: nowIso()
  };
  const an = analyze(h);
  h.prs = an.prs.length;
  DATA.history.push(h); save();
  draft = null; saveDraft();
  ui.summary = { id: h.id, prs: an.prs, better: an.better };
  ui.mood = { mood: null, effort: null, tags: [], note: '' };
  ui.view = 'train'; ui.layers = [];
  render();
  openLayer('page', pgDone);
};
A.toMood = () => { ui.layers = [{ type: 'page', render: pgMood, _fresh: true }]; renderLayers(); };
A.mood = el => { ui.mood.mood = +el.dataset.v; keepNote(); renderLayers(); };
A.effort = el => { ui.mood.effort = ui.mood.effort === +el.dataset.v ? null : +el.dataset.v; keepNote(); renderLayers(); };
A.tag = el => { const t = el.dataset.v, T = ui.mood.tags; ui.mood.tags = T.includes(t) ? T.filter(x => x !== t) : T.concat(t); keepNote(); renderLayers(); };
function keepNote() { const n = $('#moodNote'); if (n) ui.mood.note = n.value; }
A.moodSave = () => {
  keepNote();
  const h = DATA.history.find(x => x.id === ui.summary.id); const M = ui.mood;
  h.mood = M.mood; h.effort = M.effort; h.tags = M.tags; h.note = M.note.trim();
  if (M.tags.includes('Muskelkater') || M.effort === 0) h.light = true;
  touch(h); save(); closeAll(); scrollTo(0, 0); toast('Gespeichert ♡');
};
A.moodSkip = () => { closeAll(); scrollTo(0, 0); };

// Verlauf
A.openHist = el => { ui.openHist = ui.openHist === el.dataset.id ? null : el.dataset.id; render(); };
A.hdel = async el => { if (!(await dialog({ title: 'Training löschen?', text: 'Das lässt sich nicht rückgängig machen.', ok: 'Löschen', danger: true }))) return; const h = DATA.history.find(x => x.id === el.dataset.id); Object.keys(h).forEach(k => { if (!['id', 'date'].includes(k)) delete h[k]; }); h.deleted = true; touch(h); save(); render(); };
A.hedit = el => { ui.hEdit = clone(DATA.history.find(x => x.id === el.dataset.id)); openLayer('page', pgHistEdit); };
A.heLight = () => { ui.hEdit.light = !ui.hEdit.light; renderLayers(); };
A.heExDel = el => { ui.hEdit.exercises.splice(+el.dataset.i, 1); renderLayers(); };
A.heSetDel = el => { const e = ui.hEdit.exercises[+el.dataset.e]; e.sets.splice(+el.dataset.s, 1); if (!e.sets.length) ui.hEdit.exercises.splice(+el.dataset.e, 1); renderLayers(); };
A.heSetAdd = el => { const e = ui.hEdit.exercises[+el.dataset.e]; const l = e.sets[e.sets.length - 1] || { w: '', r: '' }; e.sets.push({ w: l.w, r: l.r }); renderLayers(); };
A.heSave = () => {
  const E = ui.hEdit; const d = $('#he-date').value; if (d && d !== E.date.slice(0, 10)) E.date = d + E.date.slice(10);
  E.note = $('#he-note').value.trim();
  E.exercises.forEach(e => e.sets.forEach(s => { s.w = String(num(s.w) ?? ''); s.r = String(num(s.r) ?? ''); }));
  const i = DATA.history.findIndex(x => x.id === E.id); touch(E); DATA.history[i] = E; save(); closeLayer(); toast('Gespeichert');
};

// Körper
A.bodySave = () => {
  const o = { date: $('#b-date').value };
  BODYF.forEach(([k]) => { const v = num($('#b-' + k).value); o[k] = v == null ? '' : String(v); });
  if (!o.date || !BODYF.some(([k]) => o[k])) { toast('Bitte mindestens einen Wert eintragen'); return; }
  if (ui.editBody) { const b = DATA.body.find(x => x.id === ui.editBody); Object.assign(b, o); touch(b); ui.editBody = null; }
  else DATA.body.push(Object.assign({ id: 'b-' + uid() }, o, { updatedAt: nowIso() }));
  save(); render(); toast('Messung gespeichert');
};
A.bodyEdit = el => { ui.editBody = el.dataset.id; render(); $('#bodyform').scrollIntoView({ behavior: 'smooth', block: 'center' }); };
A.bodyCancel = () => { ui.editBody = null; render(); };
A.bodyDel = async el => { if (!(await dialog({ title: 'Messung löschen?', ok: 'Löschen', danger: true }))) return; const b = DATA.body.find(x => x.id === el.dataset.id); Object.keys(b).forEach(k => { if (!['id', 'date'].includes(k)) delete b[k]; }); b.deleted = true; touch(b); save(); render(); };

// Fortschritt
A.progEx = el => { ui.progEx = el.dataset.id; render(); };
A.progMetric = el => { ui.progMetric = el.dataset.v; render(); };

// Pläne
A.planSel = el => { ui.planSel = el.dataset.id; ui.planOpen = null; render(); };
A.planOpen = el => { if (Date.now() - Drag.justDropped < 400) return; ui.planOpen = ui.planOpen === el.dataset.id ? null : el.dataset.id; render(); };
A.planNew = async () => {
  const r = await dialog({ title: 'Neuer Plan', fields: [{ label: 'Name', ph: 'z. B. Training C' }], ok: 'Anlegen' }); if (!r || !r[0].trim()) return;
  const p = { id: 'plan-' + uid(), name: r[0].trim(), subtitle: '', duration: '', pos: Math.max(0, ...DATA.plans.map(x => x.pos || 0)) + 1, color: 'lilac', items: [], updatedAt: nowIso() };
  DATA.plans.push(p); save(); ui.planSel = p.id; render();
};
A.planDup = () => { const p = getPlan(ui.planSel); const c = clone(p); c.id = 'plan-' + uid(); c.name = p.name + ' (Kopie)'; c.pos = Math.max(...DATA.plans.map(x => x.pos || 0)) + 1; c.items.forEach(i => i.id = c.id + '-' + uid()); touch(c); DATA.plans.push(c); save(); ui.planSel = c.id; render(); toast('Plan dupliziert'); };
A.planDel = async () => { const p = getPlan(ui.planSel); if (!(await dialog({ title: p.name + ' löschen?', text: 'Dein Verlauf bleibt erhalten.', ok: 'Löschen', danger: true }))) return; p.deleted = true; touch(p); save(); ui.planSel = null; render(); };
A.pitemDel = el => { const p = getPlan(ui.planSel); p.items = p.items.filter(i => i.id !== el.dataset.id); touch(p); save(); render(); };

// Einstellungen
A.syncSave = () => {
  const o = $('#s-owner').value.trim(), r = $('#s-repo').value.trim(), t = $('#s-token').value.trim();
  if (!o || !r || !t) { toast('Bitte alle drei Felder ausfüllen'); return; }
  Sync.configure({ owner: o, repo: r, token: t, path: 'sabi-fitness-daten.json' });
};
A.syncOff = async () => { if (await dialog({ title: 'Sync trennen?', text: 'Deine Daten bleiben auf diesem Gerät und auf GitHub erhalten.', ok: 'Trennen' })) { Sync.disconnect(); renderLayers(); } };
A.theme = el => { local.theme = el.dataset.v; saveLocal(); render(); };
A.goal = el => { DATA.prefs.weekGoal = Math.min(7, Math.max(1, (DATA.prefs.weekGoal || 2) + +el.dataset.v)); touch(DATA.prefs); save(); renderLayers(); };
A.export = () => { const b = new Blob([JSON.stringify(DATA, null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'sabi-fitness-backup-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
A.import = () => $('#importFile').click();

// ================= Ereignisse =================
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el) return;
  if (el.tagName === 'A') e.preventDefault();
  const f = A[el.dataset.a];
  if (f) f(el, e);
});
document.addEventListener('input', e => {
  const el = e.target; const k = el.dataset && el.dataset.in; if (!k) return;
  if (k === 'set') { const it = draft.items[el.dataset.k]; it.sets[+el.dataset.i][el.dataset.f] = el.value; saveDraft(); }
  else if (k === 'wu') { const W = draft.warmup; W.vals[W.device] = Object.assign({}, W.vals[W.device], { [el.dataset.f]: el.value }); saveDraft(); }
  else if (k === 'poolq') { ui.pool.q = el.value; $('#poollist').innerHTML = poolList(); }
  else if (k === 'he') { const s = ui.hEdit.exercises[+el.dataset.e].sets[+el.dataset.s]; s[el.dataset.f] = el.value; }
  else if (k === 'planf') { const p = getPlan(ui.planSel); p[el.dataset.f] = el.value; touch(p); saveSoon(); if (el.dataset.f === 'name' || el.dataset.f === 'color') { clearTimeout(ui.rT); ui.rT = setTimeout(() => { if (document.activeElement !== el || el.tagName === 'SELECT') render(); }, 900); } }
  else if (k === 'pitem') { const p = getPlan(ui.planSel); const it = p.items.find(i => i.id === el.dataset.id); const f = el.dataset.f; it[f] = ['sets', 'repsMin', 'repsMax'].includes(f) ? (parseInt(el.value) || 0) : f === 'step' ? num(el.value) : f === 'altExId' ? (el.value || null) : el.value; touch(p); saveSoon(); }
  else if (k === 'exf') { const ex = getEx(el.dataset.id); const f = el.dataset.f; ex[f] = f === 'step' ? num(el.value) : el.value; touch(ex); saveSoon(); }
  else if (k === 'exset') { const ex = getEx(el.dataset.id); ex.settings[+el.dataset.i][el.dataset.f] = el.value; touch(ex); saveSoon(); }
});
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.dataset && (el.dataset.in === 'pitem' || el.dataset.in === 'planf' || el.dataset.in === 'exf') && el.tagName === 'SELECT') { save(); if (el.dataset.in === 'exf') renderLayers(); else render(); }
  if (el.id === 'importFile' && el.files[0]) {
    try {
      const x = JSON.parse(await el.files[0].text());
      if (!x || (!Array.isArray(x.history) && !Array.isArray(x.plans))) throw new Error();
      const n = normalize(x);
      DATA = mergeData(DATA, n); save(); resetPR(); render(); toast('Backup eingespielt: ' + alive(n.history).length + ' Trainings');
    } catch (err) { toast('Backup konnte nicht gelesen werden'); }
    el.value = '';
  }
});
// Eingabe: Enter springt zum nächsten Feld
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target.matches('.setrow input')) return;
  e.preventDefault();
  const ins = $$('.setrow input'); const i = ins.indexOf(e.target);
  if (e.target.dataset.f === 'r') { const btn = e.target.parentElement.querySelector('.check'); if (btn && !btn.classList.contains('on')) btn.click(); }
  else if (ins[i + 1]) ins[i + 1].focus();
});
Drag.onDrop = (name, keys) => {
  if (name === 'workout' && draft) { draft.order = keys; saveDraft(); render(); }
  if (name === 'plan') { const p = getPlan(ui.planSel); p.items = keys.map(k => p.items.find(i => i.id === k)); touch(p); save(); render(); }
};

// Sync-Anbindung
Sync.hooks(() => { updateSyncPill(); if (ui.layers.length && ui.layers[ui.layers.length - 1].render === pgSettings) renderLayers(); },
  merged => { DATA = merged; resetPR(); localStorage.setItem(KEY_DATA, JSON.stringify(DATA)); const a = document.activeElement; if (!a || !a.matches('input,textarea,select')) render(); });

// Start
if (draft) ui.view = 'train';
render();
if (Sync.ok()) Sync.run();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(() => {});
setInterval(() => { if (ui.view === 'workout' && draft && !document.activeElement.matches('input')) { const m = $('.wrap.workout .muted.small'); if (m) m.textContent = 'läuft seit ' + Math.max(1, Math.round((Date.now() - new Date(draft.startedAt)) / 60000)) + ' Min.'; } }, 30000);
