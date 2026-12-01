/* sabi.fit – Sync über ein privates GitHub-Repository (Contents-API) */
'use strict';
const Sync = (() => {
  let cfg = {};
  try { cfg = JSON.parse(localStorage.getItem(KEY_SYNC) || '{}') || {}; } catch (e) { cfg = {}; }
  const st = { status: 'off', msg: '', busy: false, again: false, timer: null };
  let onChange = () => {}, onData = () => {};

  const ok = () => !!(cfg.owner && cfg.repo && cfg.token);
  const path = () => (cfg.path || 'sabi-fitness-daten.json').replace(/^\/+/, '');
  const saveCfg = () => localStorage.setItem(KEY_SYNC, JSON.stringify(cfg));
  const set = (s, msg) => { st.status = s; st.msg = msg || ''; onChange(); };
  const b64enc = s => { const b = new TextEncoder().encode(s); let bin = ''; for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(bin); };
  const b64dec = b => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g, '')), c => c.charCodeAt(0)));
  const api = (p) => 'https://api.github.com/repos/' + encodeURIComponent(cfg.owner.trim()) + '/' + encodeURIComponent(cfg.repo.trim()) + p;
  const fileUrl = () => api('/contents/' + path().split('/').map(encodeURIComponent).join('/'));
  function req(url, method, body, accept) {
    return fetch(url, {
      method: method || 'GET', cache: 'no-store',
      headers: Object.assign({ Authorization: 'Bearer ' + cfg.token.trim(), Accept: accept || 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, body ? { 'Content-Type': 'application/json' } : {}),
      body: body ? JSON.stringify(body) : undefined
    });
  }
  function errFor(r) {
    const m = { 401: 'Token ungültig oder abgelaufen', 403: 'Keine Berechtigung – Token braucht „Contents: Read and write“', 404: 'Repository nicht gefunden oder kein Zugriff', 409: 'Konflikt beim Speichern', 422: 'GitHub hat die Datei abgelehnt' };
    const e = new Error(m[r.status] || ('GitHub-Fehler ' + r.status)); e.status = r.status; return e;
  }
  async function getRemote() {
    const r = await req(fileUrl());
    if (r.status === 404) {
      const rr = await req(api(''));
      if (!rr.ok) throw errFor(rr);
      return { data: null, sha: null };
    }
    if (!r.ok) throw errFor(r);
    const j = await r.json();
    let text;
    if (j.content) text = b64dec(j.content);
    else { const r2 = await req(fileUrl(), 'GET', null, 'application/vnd.github.raw'); if (!r2.ok) throw errFor(r2); text = await r2.text(); }
    return { data: JSON.parse(text), sha: j.sha };
  }
  async function run() {
    if (!ok()) { set('off'); return; }
    if (!navigator.onLine) { set('offline'); return; }
    if (st.busy) { st.again = true; return; }
    st.busy = true; set('busy');
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const remote = await getRemote();
        const remoteN = remote.data ? normalize(remote.data) : null;
        const merged = remoteN ? mergeData(DATA, remoteN) : sortData(DATA);
        const mergedStr = JSON.stringify(merged);
        const changedLocal = mergedStr !== JSON.stringify(DATA);
        if (changedLocal) onData(merged);
        if (remoteN && JSON.stringify(remoteN) === mergedStr) break;
        const body = { message: 'Sync ' + new Date().toLocaleString('de-DE'), content: b64enc(mergedStr) };
        if (remote.sha) body.sha = remote.sha;
        const put = await req(fileUrl(), 'PUT', body);
        if (put.ok) break;
        if ((put.status === 409 || put.status === 422) && attempt < 2) continue;
        throw errFor(put);
      }
      cfg.lastSync = nowIso(); saveCfg();
      set('ok');
    } catch (e) {
      set(navigator.onLine ? 'error' : 'offline', e.message || String(e));
    } finally {
      st.busy = false;
      if (st.again) { st.again = false; run(); }
    }
  }
  function schedule(ms) { if (!ok()) return; clearTimeout(st.timer); st.timer = setTimeout(run, ms ?? 2500); if (st.status !== 'busy') set(navigator.onLine ? 'pending' : 'offline'); }
  window.addEventListener('online', () => ok() && run());
  window.addEventListener('offline', () => ok() && set('offline'));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ok()) run(); });
  return {
    cfg: () => cfg, ok, st,
    configure(c) { cfg = Object.assign({}, cfg, c); saveCfg(); set(ok() ? 'pending' : 'off'); if (ok()) run(); },
    disconnect() { cfg = {}; saveCfg(); set('off'); },
    run, schedule,
    hooks(change, data) { onChange = change; onData = data; set(ok() ? 'pending' : 'off'); }
  };
})();
