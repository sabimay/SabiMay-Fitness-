/* sabi.fit – Daten, Übungspool, Pläne, Logik */
'use strict';
const EPOCH = '2000-01-01T00:00:00.000Z';
const KEY_DATA = 'sabiFit.data', KEY_DRAFT = 'sabiFit.draft', KEY_SYNC = 'sabiFit.sync', KEY_LOCAL = 'sabiFit.local', KEY_LEGACY = 'sabiFitness';
const APP_VERSION = '2.0';

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const nowIso = () => new Date().toISOString();
const slug = s => 'ex-' + String(s).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const num = v => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? null : n; };
const fmt = (n, d = 1) => n == null ? '–' : (Math.round(n * Math.pow(10, d)) / Math.pow(10, d)).toLocaleString('de-DE');
const fmtIn = n => n == null ? '' : String(Math.round(n * 100) / 100).replace('.', ',');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const alive = arr => arr.filter(x => !x.deleted);

const GROUPS = [['po', 'Po & Beine'], ['back', 'Rücken'], ['chest', 'Brust'], ['shoulder', 'Schultern'], ['arms', 'Arme'], ['core', 'Bauch'], ['cardio', 'Cardio']];
const GROUP_COLOR = { po: 'var(--rose)', back: 'var(--lilac)', chest: 'var(--peach)', shoulder: 'var(--butter)', arms: 'var(--mint)', core: 'var(--ink)', cardio: 'var(--muted)' };

// ---------- Übungspool (Standard) ----------
const POOL_DEFAULT = [
  ['Hip Thrust', 'po', 'Oberer Rücken liegt stabil am Polster. Füße etwa hüftbreit, am oberen Punkt Schienbeine ungefähr senkrecht. Kinn leicht Richtung Brust, Bauch anspannen und nicht ins Hohlkreuz drücken. Nur so weit strecken, wie du die Spannung im Gesäß halten kannst.', 'Moderat, etwa 2–3 Wiederholungen im Tank.', 2.5],
  ['Beinpresse', 'po', 'Füße etwa schulterbreit und etwas höher auf der Platte, sofern es sich angenehm anfühlt. Knie folgen den Fußspitzen. Fersen bleiben auf der Platte und das Becken bleibt am Polster. Bewegungsumfang nur so groß, wie der Rücken stabil bleibt.', 'Moderat, 2–3 Wiederholungen im Tank.', 2.5],
  ['Bulgarian Split Squats', 'po', 'Hinteren Fuß auf eine stabile Erhöhung legen. Vorderen Fuß so positionieren, dass du kontrolliert absenken kannst. Oberkörper leicht nach vorn, Knie folgt der Fußrichtung. Beide Seiten gleichmäßig und ohne Wackeln ausführen.', 'Moderat, 2–3 Wiederholungen im Tank.', 1],
  ['Squat-Maschine', 'po', 'Geführte Kniebeuge-Variante. Rücken am Polster halten, Knie folgen den Fußspitzen und nur schmerzfrei tief gehen.', 'Moderat, 2–3 Wiederholungen im Tank.', 2.5],
  ['Kabel-Kickbacks', 'po', 'Mit einer Hand stabilisieren, Oberkörper leicht nach vorn. Becken bleibt gerade, Bauch anspannen. Bein kontrolliert nach hinten führen, ohne den unteren Rücken ins Hohlkreuz zu bringen. Kleine saubere Bewegung reicht.', 'Moderat bis fordernd, 1–2 Wiederholungen im Tank.', 1],
  ['Abduktorenmaschine', 'po', 'Aufrecht und stabil sitzen. Beine kontrolliert nach außen führen, kurz halten und langsam zurück. Kein Schwung und die Gewichte nicht zusammenknallen lassen.', 'Moderat bis fordernd, 1–2 Wiederholungen im Tank.', 2.5],
  ['Adduktorenmaschine', 'po', 'Aufrecht sitzen, Beine kontrolliert zusammenführen, kurz halten und langsam öffnen. Nur so weit öffnen, wie es sich angenehm anfühlt.', 'Moderat, 2–3 Wiederholungen im Tank.', 2.5],
  ['Beinbeuger sitzend', 'po', 'Polster passend einstellen. Hüfte bleibt am Sitz, Bewegung kontrolliert ausführen und die Rückseite der Oberschenkel bewusst arbeiten lassen. Nicht ruckartig strecken.', 'Moderat bis fordernd, 1–2 Wiederholungen im Tank.', 2.5],
  ['Beinstrecker', 'po', 'Drehpunkt der Maschine auf Höhe des Knies einstellen. Beine kontrolliert strecken, oben kurz anspannen und langsam beugen. Rücken bleibt am Polster.', 'Moderat, 2–3 Wiederholungen im Tank.', 2.5],
  ['Rumänisches Kreuzheben', 'po', 'Hanteln nah am Körper. Knie leicht gebeugt, Hüfte nach hinten schieben, Rücken bleibt lang und neutral. Nur so tief, wie der Rücken gerade bleibt, dann Hüfte nach vorn schieben.', 'Moderat, 2–3 Wiederholungen im Tank.', 2],
  ['Glute-Bridge-Maschine', 'po', 'Rücken am Polster, Füße hüftbreit. Hüfte nach oben drücken, oben den Po fest anspannen, ohne ins Hohlkreuz zu gehen. Kontrolliert ablassen.', 'Moderat, 2–3 Wiederholungen im Tank.', 2.5],
  ['Latzug', 'back', 'Brust leicht anheben, Schultern nicht hochziehen. Stange Richtung obere Brust ziehen, Ellbogen nach unten führen. Nicht stark nach hinten lehnen oder mit Schwung arbeiten.', 'Moderat bis fordernd, etwa 2 Wiederholungen im Tank.', 2.5],
  ['Brustgestütztes Rudern', 'back', 'Brust bleibt am Polster. Schultern weg von den Ohren, Ellbogen nach hinten führen. Kurz Spannung im Rücken halten und kontrolliert strecken. Dass du auch den Bizeps spürst, ist normal.', 'Moderat bis fordernd, etwa 2 Wiederholungen im Tank.', 2.5],
  ['Kabelrudern sitzend', 'back', 'Aufrecht sitzen, Brust raus. Griff zum Bauch ziehen, Ellbogen nah am Körper, Schulterblätter zusammen. Langsam strecken, ohne mit dem Oberkörper nach vorn zu kippen.', 'Moderat bis fordernd, etwa 2 Wiederholungen im Tank.', 2.5],
  ['Kurzhantel-Rudern', 'back', 'Eine Hand und ein Knie auf der Bank, Rücken gerade. Hantel Richtung Hüfte ziehen, Ellbogen nah am Körper. Kontrolliert ablassen.', 'Moderat, 2 Wiederholungen im Tank.', 1],
  ['Reverse Fly', 'back', 'Brust am Polster, Arme leicht gebeugt. Arme seitlich nach hinten öffnen, ohne die Schultern hochzuziehen. Kontrolliert zurückführen.', 'Leicht bis moderat, 1–2 Wiederholungen im Tank.', 1],
  ['Rückenstrecker', 'back', 'Hüfte auf Höhe des Polsters. Oberkörper kontrolliert senken und bis zur geraden Linie aufrichten, nicht ins Hohlkreuz überstrecken.', 'Leicht bis moderat.', 0],
  ['Brustpresse', 'chest', 'Griffe etwa auf Brusthöhe. Rücken und Schulterblätter bleiben am Polster. Ellbogen nicht extrem weit abspreizen. Kontrolliert drücken und langsam zurückführen.', 'Leicht bis moderat, 2–3 Wiederholungen im Tank.', 2.5],
  ['Butterfly', 'chest', 'Rücken am Polster, Arme leicht gebeugt. Arme vor der Brust zusammenführen, kurz drücken und langsam öffnen, nur so weit, wie es in der Schulter angenehm bleibt.', 'Moderat, 2 Wiederholungen im Tank.', 2.5],
  ['Liegestütze', 'chest', 'Hände etwas breiter als schulterbreit, Körper bildet eine Linie. Brust kontrolliert Richtung Boden, dann hochdrücken. Erleichtert auf den Knien oder an einer Bank.', 'Moderat.', 0],
  ['Seitheben', 'shoulder', 'Schultern tief halten, Arme seitlich anheben und kontrolliert absenken. Nicht mit dem Oberkörper schwingen. Bewegung nur bis zu einer angenehmen Höhe.', 'Leicht bis moderat, 1–2 Wiederholungen im Tank.', 1],
  ['Schulterdrücken Maschine', 'shoulder', 'Griffe etwa auf Schulterhöhe, Rücken am Polster. Nach oben drücken, ohne die Arme ganz durchzustrecken, langsam zurück.', 'Moderat, 2 Wiederholungen im Tank.', 2.5],
  ['Face Pulls', 'shoulder', 'Seil auf Gesichtshöhe. Zum Gesicht ziehen und die Hände dabei nach außen führen, Ellbogen hoch. Kurz halten, langsam zurück.', 'Leicht bis moderat.', 1],
  ['Bizepsmaschine', 'arms', 'Oberarme am Polster lassen. Handgelenke neutral halten und ohne Schwung beugen. Langsam absenken. Wenn du die Zielwiederholungen nicht sauber schaffst, Gewicht reduzieren.', 'Moderat, 1–2 Wiederholungen im Tank.', 2.5],
  ['Kurzhantelcurls', 'arms', 'Aufrecht stehen oder sitzen. Ellbogen nah am Körper, ohne Schwung curlen. Beide Arme gleichzeitig oder abwechselnd, kontrolliert absenken.', 'Moderat, 1–2 Wiederholungen im Tank.', 1],
  ['Trizepsmaschine', 'arms', 'Sitz und Griff so einstellen, dass die Ellenbogen bequem geführt werden. Kontrolliert drücken und zurückführen.', 'Moderat, 1–2 Wiederholungen im Tank.', 2.5],
  ['Überkopf-Trizepsstrecken', 'arms', 'Oberarme möglichst ruhig neben dem Kopf halten. Ellenbogen beugen und kontrolliert strecken. Bauch anspannen, nicht ins Hohlkreuz ausweichen. Nur schmerzfreie Bewegungsweite nutzen.', 'Moderat, 1–2 Wiederholungen im Tank.', 1],
  ['Trizeps am Kabel', 'arms', 'Aufrecht stehen, Ellbogen am Körper. Griff nach unten drücken bis die Arme gestreckt sind, langsam zurück, ohne dass die Ellbogen nach vorn wandern.', 'Moderat, 1–2 Wiederholungen im Tank.', 1],
  ['Bauchmaschine', 'core', 'Becken und Rücken stabil anlehnen. Bauch aktiv anspannen und den Oberkörper kontrolliert einrollen. Nicht mit Armen ziehen oder Schwung holen. Bei Rückenschmerz abbrechen und eine schmerzfreie Alternative wählen.', 'Moderat, 2–3 Wiederholungen im Tank.', 2.5],
  ['Plank', 'core', 'Unterarme unter den Schultern, Körper bildet eine Linie. Po und Bauch anspannen, ruhig weiteratmen. Als Wiederholungen trägst du die Sekunden ein.', 'Moderat.', 0],
  ['Cable Crunch', 'core', 'Kniend vor dem Kabelturm, Seil neben dem Kopf. Oberkörper einrollen, Hüfte bleibt ruhig. Langsam zurück.', 'Moderat, 2 Wiederholungen im Tank.', 2.5],
  ['Laufband', 'cardio', 'Locker bis zügig gehen oder laufen. Steigung macht es effektiver ohne zu rennen.', '', 0],
  ['Fahrrad', 'cardio', 'Sattelhöhe so, dass das Bein unten fast gestreckt ist. Gleichmäßig treten.', '', 0],
  ['Crosstrainer', 'cardio', 'Aufrecht stehen, Arme mitarbeiten lassen, gleichmäßiges Tempo.', '', 0],
  ['Rudergerät', 'cardio', 'Erst Beine, dann Oberkörper, dann Arme. Zurück in umgekehrter Reihenfolge.', '', 0]
].map(([name, group, tip, effort, step]) => ({ id: slug(name), name, group, tip, effort, step, settings: [], note: '', updatedAt: EPOCH }));
const ANIM_ID = ex => { const s = ex.id.replace(/^ex-/, ''); return Anim.has(s) ? s : null; };

// ---------- Standard-Pläne ----------
function planItem(planId, i, name, sets, repsMin, repsMax, rest, opts = {}) {
  return { id: planId + '-' + i, exId: slug(name), sets, repsMin, repsMax, repsNote: opts.note || '', rest, step: null, altExId: opts.alt ? slug(opts.alt) : null };
}
const PLANS_DEFAULT = [
  { id: 'plan-a', name: 'Training A', subtitle: 'Po, Beine & Oberkörper', duration: 'ca. 50–60 Min.', pos: 1, color: 'mint', updatedAt: EPOCH, items: [
    planItem('plan-a', 1, 'Hip Thrust', 3, 8, 12, '2–3 Min.'),
    planItem('plan-a', 2, 'Beinpresse', 2, 10, 12, '2–3 Min.'),
    planItem('plan-a', 3, 'Latzug', 3, 8, 12, '90–120 Sek.'),
    planItem('plan-a', 4, 'Brustpresse', 2, 10, 12, '90–120 Sek.'),
    planItem('plan-a', 5, 'Abduktorenmaschine', 2, 12, 20, '60–90 Sek.'),
    planItem('plan-a', 6, 'Seitheben', 2, 12, 15, '60–90 Sek.'),
    planItem('plan-a', 7, 'Bauchmaschine', 2, 12, 15, '60–90 Sek.')
  ] },
  { id: 'plan-b', name: 'Training B', subtitle: 'Po, Rücken & Arme', duration: 'ca. 50–60 Min.', pos: 2, color: 'rose', updatedAt: EPOCH, items: [
    planItem('plan-b', 1, 'Kabel-Kickbacks', 2, 12, 15, '60–90 Sek.', { note: 'je Bein' }),
    planItem('plan-b', 2, 'Bulgarian Split Squats', 2, 8, 10, '90–120 Sek.', { note: 'je Bein', alt: 'Squat-Maschine' }),
    planItem('plan-b', 3, 'Brustgestütztes Rudern', 3, 8, 12, '90–120 Sek.'),
    planItem('plan-b', 4, 'Reverse Fly', 2, 12, 15, '60–90 Sek.'),
    planItem('plan-b', 5, 'Beinbeuger sitzend', 2, 10, 15, '90–120 Sek.'),
    planItem('plan-b', 6, 'Überkopf-Trizepsstrecken', 2, 10, 15, '60–90 Sek.', { alt: 'Trizepsmaschine' }),
    planItem('plan-b', 7, 'Bizepsmaschine', 2, 8, 12, '60–90 Sek.', { alt: 'Kurzhantelcurls' }),
    planItem('plan-b', 8, 'Bauchmaschine', 2, 12, 15, '60–90 Sek.')
  ] }
];
const WARMUP_DEFAULT = { routine: [['Hüftkreisen', '10× je Seite'], ['Schulterkreisen', '10×'], ['Katze-Kuh', '8×'], ['Glute Bridges', '15×'], ['Band Pull-Aparts', '15×']].map((m, i) => ({ id: 'mob-' + (i + 1), name: m[0], reps: m[1] })), updatedAt: EPOCH };
const MOODS = [['😫', 'Zäh'], ['😕', 'Naja'], ['🙂', 'Okay'], ['😊', 'Gut'], ['🤩', 'Mega']];
const EFFORTS = ['Locker', 'Moderat', 'Fordernd', 'Sehr hart'];
const TAGS = ['Voller Energie', 'Gut geschlafen', 'Müde', 'Gestresst', 'Muskelkater', 'Verspannt', 'Zyklus', 'Wenig gegessen', 'Gym war voll', 'Neues ausprobiert', 'Etwas zwickt'];
const CARDIO = { band: ['Laufband', [['min', 'Minuten'], ['kmh', 'km/h'], ['incl', 'Steigung %']]], bike: ['Fahrrad', [['min', 'Minuten'], ['lvl', 'Stufe'], ['rpm', 'U/min']]], cross: ['Crosstrainer', [['min', 'Minuten'], ['lvl', 'Stufe'], ['km', 'km']]], row: ['Rudergerät', [['min', 'Minuten'], ['lvl', 'Stufe'], ['m', 'Meter']]], step: ['Stepper', [['min', 'Minuten'], ['lvl', 'Stufe'], ['fl', 'Etagen']]] };

// ---------- Normalisieren / Übernahme alter Daten ----------
function normSet(s) { return { w: s.w == null ? '' : String(s.w), r: s.r == null ? '' : String(s.r), ...(s.warm ? { warm: true } : {}) }; }
function normHist(h, i) {
  const id = h.id || ('h-' + (h.date || i));
  if (h.deleted) return { id, deleted: true, date: h.date || EPOCH, updatedAt: h.updatedAt || EPOCH };
  const planId = h.planId || (h.day ? 'plan-' + String(h.day).toLowerCase() : '');
  return {
    id, date: h.date || nowIso(), planId, planName: h.planName || (h.day ? 'Training ' + h.day : 'Training'),
    duration: h.duration ?? null,
    exercises: (h.exercises || []).map(e => ({ exId: e.exId || slug(e.name), name: String(e.name || ''), sets: (e.sets || []).filter(s => s.done !== false).map(normSet) })).filter(e => e.sets.length),
    warmup: h.warmup || null, mood: h.mood ?? null, effort: h.effort ?? null, tags: h.tags || [], note: h.note || '', light: !!h.light, prs: h.prs || 0,
    updatedAt: h.updatedAt || h.date || EPOCH
  };
}
function normBody(b, i) {
  const id = b.id || ('b-' + b.date + '-' + i);
  if (b.deleted) return { id, deleted: true, date: b.date || '', updatedAt: b.updatedAt || EPOCH };
  const o = { id, date: b.date };
  ['weight', 'waist', 'belly', 'hips', 'thigh'].forEach(k => o[k] = b[k] == null ? '' : String(b[k]));
  o.updatedAt = b.updatedAt || (b.date ? b.date + 'T12:00:00.000Z' : EPOCH);
  return o;
}
function normalize(d) {
  d = (d && typeof d === 'object') ? d : {};
  const out = { version: 2 };
  out.pool = Array.isArray(d.pool) ? d.pool.map(e => Object.assign({ settings: [], note: '', tip: '', effort: '', step: 2.5, group: 'po' }, e)) : clone(POOL_DEFAULT);
  // fehlende Standard-Übungen ergänzen (nur wenn nicht gelöscht)
  POOL_DEFAULT.forEach(p => { if (!out.pool.some(x => x.id === p.id)) out.pool.push(clone(p)); });
  out.plans = Array.isArray(d.plans) ? d.plans.map(p => p.deleted ? p : Object.assign({ subtitle: '', duration: '', pos: 9, color: 'lilac', items: [] }, p)) : clone(PLANS_DEFAULT);
  out.history = (Array.isArray(d.history) ? d.history : []).map(normHist);
  out.body = (Array.isArray(d.body) ? d.body : []).map(normBody);
  out.warmup = d.warmup && Array.isArray(d.warmup.routine) ? d.warmup : clone(WARMUP_DEFAULT);
  out.prefs = Object.assign({ weekGoal: 2, updatedAt: EPOCH }, d.prefs || {});
  // unbekannte Übungen aus dem Verlauf in den Pool aufnehmen
  out.history.forEach(h => (h.exercises || []).forEach(e => {
    if (!out.pool.some(p => p.id === e.exId)) out.pool.push({ id: e.exId, name: e.name, group: 'po', tip: '', effort: '', step: 2.5, settings: [], note: '', updatedAt: EPOCH });
  }));
  return sortData(out);
}
function sortData(d) {
  d.plans.sort((a, b) => (a.pos ?? 9) - (b.pos ?? 9) || (a.id < b.id ? -1 : 1));
  d.history.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (a.id < b.id ? -1 : 1)));
  d.body.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (a.id < b.id ? -1 : 1)));
  d.pool.sort((a, b) => (a.id < b.id ? -1 : 1));
  return d;
}
// Zusammenführen zweier Stände: pro Eintrag gewinnt der neuere
function mergeData(a, b) {
  const m = { version: 2 };
  ['pool', 'plans', 'history', 'body'].forEach(k => {
    const map = new Map();
    (a[k] || []).forEach(x => map.set(x.id, x));
    (b[k] || []).forEach(x => { const y = map.get(x.id); if (!y || (x.updatedAt || '') > (y.updatedAt || '')) map.set(x.id, x); });
    m[k] = [...map.values()];
  });
  m.warmup = (b.warmup?.updatedAt || '') > (a.warmup?.updatedAt || '') ? b.warmup : a.warmup;
  m.prefs = (b.prefs?.updatedAt || '') > (a.prefs?.updatedAt || '') ? b.prefs : a.prefs;
  return sortData(m);
}

// ---------- Abfragen ----------
let DATA = null;
const getEx = id => DATA.pool.find(p => p.id === id && !p.deleted) || DATA.pool.find(p => p.id === id) || null;
const exName = id => (getEx(id) || {}).name || id;
const getPlan = id => DATA.plans.find(p => p.id === id && !p.deleted) || null;
const plansAlive = () => alive(DATA.plans);
const histAlive = () => alive(DATA.history);
const workSets = sets => sets.filter(s => !s.warm && num(s.r) != null);
const volumeOf = h => (h.exercises || []).reduce((sum, e) => sum + workSets(e.sets).reduce((a, s) => a + (num(s.w) || 0) * (num(s.r) || 0), 0), 0);
const setCount = h => (h.exercises || []).reduce((a, e) => a + workSets(e.sets).length, 0);
const e1rm = (w, r) => (w && r) ? w * (1 + Math.min(r, 15) / 30) : null;
const topWeight = sets => { const ws = workSets(sets).map(s => num(s.w)).filter(x => x != null); return ws.length ? Math.max(...ws) : null; };
const bestE1 = sets => { const v = workSets(sets).map(s => e1rm(num(s.w), num(s.r))).filter(Boolean); return v.length ? Math.max(...v) : null; };

// alle Einheiten einer Übung (neueste zuerst)
function sessionsOf(exId, excludeId) {
  const out = [];
  histAlive().forEach(h => {
    if (h.id === excludeId) return;
    const e = (h.exercises || []).find(x => x.exId === exId);
    if (e && workSets(e.sets).length) out.push({ h, e, sets: workSets(e.sets) });
  });
  return out;
}
// Referenz für Vorschläge: letzte Einheit, die kein leichter Tag war
function reference(exId) {
  const all = sessionsOf(exId);
  if (!all.length) return { last: null, ref: null };
  const last = all[0];
  const ref = all.find(s => !s.h.light) || last;
  return { last, ref };
}

// Steigerungs-Logik (doppelte Progression am schwersten Satz)
function coach(item, ex) {
  const { last, ref } = reference(ex.id);
  const min = item.repsMin || 1, max = item.repsMax || item.repsMin || 1;
  const step = item.step != null ? item.step : (ex.step != null ? ex.step : 2.5);
  if (!ref) return { type: 'info', title: 'Erstes Mal', text: 'Gewicht so wählen, dass ' + min + ' saubere Wiederholungen gut gehen.', ref: null, last, up: null };
  const sets = ref.sets;
  const top = topWeight(sets);
  const topSets = top == null ? sets : sets.filter(s => num(s.w) === top);
  const reps = topSets.map(s => num(s.r) || 0);
  const lightNote = (last && last !== ref) ? 'Letztes Mal war ein leichter Tag (' + (topWeight(last.sets) != null ? fmt(topWeight(last.sets)) + ' kg' : 'weniger') + '). Davor am ' + fmtDate(ref.h.date, true) + ': ' : 'Zuletzt ';
  const desc = (top != null ? topSets.length + ' × ' + Math.max(...reps) + ' mit ' + fmt(top) + ' kg' : topSets.length + ' × ' + Math.max(...reps));
  if (reps.every(r => r >= max)) {
    if (top != null && step > 0) return { type: 'up', title: 'Zeit zu steigern!', text: lightNote + desc + ' geschafft. Heute ' + fmt(top + step) + ' kg.', ref, last, up: top + step, top };
    return { type: 'up', title: 'Obere Grenze erreicht', text: lightNote + desc + '. Etwas mehr Gewicht oder langsameres Tempo probieren.', ref, last, up: null, top };
  }
  if (reps.some(r => r < min)) return { type: 'hold', title: 'Gewicht halten', text: lightNote + desc + '. Heute sauber ' + min + '+ Wiederholungen anpeilen.', ref, last, up: null, top };
  return { type: 'go', title: 'Mehr Wiederholungen', text: lightNote + desc + '. Gleiches Gewicht, Ziel bis ' + max + ' Wiederholungen.', ref, last, up: null, top };
}
const COACH_CHIP = { up: ['var(--mint)', 'steigern'], hold: ['var(--peach)', 'halten'], go: ['var(--lilac)', 'mehr Wdh.'], info: ['var(--card2)', 'neu'] };

// Vorbefüllte Sätze für eine Übung im Training
function initSets(item, ex) {
  const c = coach(item, ex);
  const n = Math.max(1, item.sets || 1);
  const ref = c.ref ? c.ref.sets : [];
  const out = [];
  for (let i = 0; i < n; i++) {
    const rs = ref[i] || ref[ref.length - 1];
    let w = rs ? num(rs.w) : null;
    if (c.type === 'up' && c.up != null && w != null && w === c.top) w = c.up;
    const ph = c.type === 'up' ? String(item.repsMin || '') : (rs && rs.r ? String(rs.r) : String(item.repsMin || ''));
    out.push({ w: fmtIn(w), r: '', ph, done: false });
  }
  return out;
}

// ---------- Zeit & Statistik ----------
function fmtDate(iso, short) { const d = new Date(iso); return short ? d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }).replace(/\.?$/, '.') : d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }); }
function weekStart(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
function daysAgo(iso) {
  const a = new Date(); a.setHours(0, 0, 0, 0); const b = new Date(iso); b.setHours(0, 0, 0, 0);
  const d = Math.round((a - b) / 864e5);
  return d <= 0 ? 'heute' : d === 1 ? 'gestern' : d < 14 ? 'vor ' + d + ' Tagen' : 'vor ' + Math.round(d / 7) + ' Wochen';
}
function weekStats() {
  const goal = DATA.prefs.weekGoal || 2;
  const counts = new Map();
  histAlive().forEach(h => { const k = weekStart(h.date).getTime(); counts.set(k, (counts.get(k) || 0) + 1); });
  const cur = weekStart(new Date());
  const thisWeek = counts.get(cur.getTime()) || 0;
  let streak = 0; const w = new Date(cur);
  if (thisWeek < goal) w.setDate(w.getDate() - 7);
  while ((counts.get(w.getTime()) || 0) >= goal) { streak++; w.setDate(w.getDate() - 7); }
  return { goal, thisWeek, streak };
}
function nextPlan() {
  const ps = plansAlive(); if (!ps.length) return null;
  let best = null, bestDate = null;
  ps.forEach(p => { const h = histAlive().find(x => x.planId === p.id); const d = h ? h.date : ''; if (best === null || d < bestDate) { best = p; bestDate = d; } });
  return best;
}
function lastOfPlan(pid) { return histAlive().find(h => h.planId === pid) || null; }
// Rekorde: höchstes Gewicht je Übung (ohne Aufwärmsätze)
function records() {
  const map = new Map();
  [...histAlive()].reverse().forEach(h => (h.exercises || []).forEach(e => {
    const t = topWeight(e.sets); if (t == null) return;
    const r = map.get(e.exId);
    if (!r || t > r.w) map.set(e.exId, { exId: e.exId, w: t, date: h.date });
  }));
  return [...map.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
}
// Rekorde & Verbesserungen eines neuen Trainings gegenüber allem davor
function analyze(h) {
  const prs = [], better = [];
  (h.exercises || []).forEach(e => {
    const prev = sessionsOf(e.exId, h.id).filter(s => s.h.date < h.date);
    if (!prev.length) return;
    const t = topWeight(e.sets), pt = Math.max(...prev.map(s => topWeight(s.sets) ?? -1));
    if (t != null && pt >= 0 && t > pt) { prs.push({ name: e.name, w: t, prev: pt }); return; }
    const last = prev[0];
    const lt = topWeight(last.sets);
    if (t != null && lt != null && t === lt) {
      const rNow = workSets(e.sets).filter(s => num(s.w) === t).reduce((a, s) => a + (num(s.r) || 0), 0);
      const rLast = last.sets.filter(s => num(s.w) === lt).reduce((a, s) => a + (num(s.r) || 0), 0);
      if (rNow > rLast) better.push({ name: e.name, text: '+' + (rNow - rLast) + ' Wdh.' });
    } else if (t != null && lt != null && t > lt) better.push({ name: e.name, text: '+' + fmt(t - lt) + ' kg' });
  });
  return { prs, better };
}

// Rekorde je Training (zwischengespeichert)
let _prCache = null;
function prCount(h) {
  if (!_prCache) { _prCache = new Map(); histAlive().forEach(x => _prCache.set(x.id, analyze(x).prs.length)); }
  return _prCache.get(h.id) || 0;
}
const resetPR = () => { _prCache = null; };
