/* sabi.fit – Übungs-Animationen (Strichfigur mit einfacher Gelenk-Berechnung) */
'use strict';
const Anim = (() => {
  const L = { torso: 72, head: 24, thigh: 64, shin: 62, foot: 20, upper: 44, fore: 40 };
  const C = { body: '#F4A9BB', body2: '#C98395', arm: '#E08AA0', prop: '#4A4542', prop2: '#3A3633', butter: '#EFDC8E', mint: '#9FDCC1', lilac: '#C5B7F0', peach: '#F7C49B', on: '#1A1817' };
  const rad = d => d * Math.PI / 180;
  const lerp = (a, b, t) => a + (b - a) * t;
  const lerpP = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  const from = (p, ang, len) => [p[0] + len * Math.cos(rad(ang)), p[1] + len * Math.sin(rad(ang))];
  const ease = x => x * x * (3 - 2 * x);

  // Zwei-Segment-IK: Gelenk zwischen a und Ziel b, sign wählt die Seite
  function ik(a, b, l1, l2, sign) {
    let dx = b[0] - a[0], dy = b[1] - a[1];
    let d = Math.hypot(dx, dy) || 0.001;
    const max = l1 + l2 - 0.5, min = Math.abs(l1 - l2) + 0.5;
    const dc = Math.min(max, Math.max(min, d));
    const ux = dx / d, uy = dy / d;
    const aa = (l1 * l1 - l2 * l2 + dc * dc) / (2 * dc);
    const h = Math.sqrt(Math.max(0, l1 * l1 - aa * aa));
    const px = uy, py = -ux;
    const j = [a[0] + aa * ux + sign * h * px, a[1] + aa * uy + sign * h * py];
    const end = [a[0] + dc * ux, a[1] + dc * uy];
    return [j, end];
  }

  // Seitenansicht: Pose → Gelenkpunkte
  function sideJoints(p) {
    const J = {};
    J.hip = p.hip;
    J.sh = from(p.hip, p.torso, L.torso);
    J.head = from(J.sh, p.neck, L.head);
    if (p.ank) { const r = ik(J.hip, p.ank, L.thigh, L.shin, p.knee); J.knee = r[0]; J.ank = r[1]; J.toe = from(J.ank, p.foot ?? 0, L.foot); }
    if (p.ank2) { const r = ik(J.hip, p.ank2, L.thigh, L.shin, p.knee2 ?? p.knee); J.knee2 = r[0]; J.ank2 = r[1]; J.toe2 = from(J.ank2, p.foot2 ?? 0, L.foot); }
    const handT = p.handRel ? [J.sh[0] + p.handRel[0], J.sh[1] + p.handRel[1]] : p.hand;
    if (handT) { const r = ik(J.sh, handT, L.upper, L.fore, p.elbow); J.el = r[0]; J.hand = r[1]; }
    return J;
  }
  function mixSide(a, b, t) {
    const o = { hip: lerpP(a.hip, b.hip, t), torso: lerp(a.torso, b.torso, t), neck: lerp(a.neck, b.neck, t), knee: a.knee, knee2: a.knee2, elbow: a.elbow };
    if (a.ank) { o.ank = lerpP(a.ank, b.ank, t); o.foot = lerp(a.foot ?? 0, b.foot ?? 0, t); }
    if (a.ank2) { o.ank2 = lerpP(a.ank2, b.ank2, t); o.foot2 = lerp(a.foot2 ?? 0, b.foot2 ?? 0, t); }
    if (a.handRel) o.handRel = lerpP(a.handRel, b.handRel, t);
    else if (a.hand) o.hand = lerpP(a.hand, b.hand, t);
    return o;
  }
  // Frontansicht: Punkte der linken Seite werden an x=160 gespiegelt
  function mixFront(a, b, t) { const o = {}; for (const k in a) o[k] = lerpP(a[k], b[k] || a[k], t); return o; }
  const mir = p => [320 - p[0], p[1]];

  const seg = (a, b, w, c) => `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  const dot = (p, r, c) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r}" fill="${c}"/>`;

  // Bewegliche Teile (Hantel, Griff, Polster …), an Gelenke gehängt
  const ATT = {
    plate: (p) => `<circle cx="${p[0]}" cy="${p[1] - 16}" r="19" fill="none" stroke="${C.butter}" stroke-width="7"/>${dot([p[0], p[1] - 16], 4, C.butter)}`,
    dumbbell: (p) => `<rect x="${p[0] - 13}" y="${p[1] - 5}" width="26" height="10" rx="4" fill="${C.butter}"/>`,
    handle: (p) => dot(p, 6, C.butter),
    roller: (p) => dot(p, 10, C.peach),
    kneepad: (p, s) => `<rect x="${p[0] + (s < 0 ? -18 : 6)}" y="${p[1] - 12}" width="12" height="26" rx="5" fill="${C.peach}"/>`
  };

  function drawSide(def, J) {
    let s = '';
    const leg2 = J.knee2 ? seg(J.hip, J.knee2, 13, C.body2) + seg(J.knee2, J.ank2, 11, C.body2) + seg(J.ank2, J.toe2, 9, C.body2) : '';
    s += leg2;
    if (def.backArm && J.el) s += seg(J.sh, J.el, 8, C.body2) + seg(J.el, J.hand, 7, C.body2);
    s += seg(J.hip, J.sh, 15, C.body) + dot(J.head, 12, C.body);
    if (J.knee) s += seg(J.hip, J.knee, 15, C.body) + seg(J.knee, J.ank, 12, C.body) + seg(J.ank, J.toe, 9, C.body);
    if (J.el) s += seg(J.sh, J.el, 9, C.arm) + seg(J.el, J.hand, 8, C.arm);
    return s;
  }
  function drawFront(def, P) {
    let s = '';
    const pelvis = [160, P.hip[1]], neck = [160, P.sh[1] - 4];
    const side = (f) => {
      const q = k => f ? mir(P[k]) : P[k];
      let o = '';
      if (P.knee) o += seg(q('hip'), q('knee'), 13, C.body) + seg(q('knee'), q('ank'), 11, C.body);
      if (P.el) o += seg(q('sh'), q('el'), 9, C.arm) + seg(q('el'), q('hand'), 8, C.arm);
      return o;
    };
    s += seg(pelvis, neck, 26, C.body) + seg(P.sh, mir(P.sh), 12, C.body) + seg(P.hip, mir(P.hip), 12, C.body);
    s += side(false) + side(true) + dot(P.head || [160, P.sh[1] - 24], 13, C.body);
    return s;
  }

  // ---------- Übungen ----------
  const bench = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${C.prop2}"/>`;
  const pad = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="${c || C.prop}"/>`;
  const rail = (a, b, w) => seg(a, b, w || 6, C.prop2);

  const D = {};
  D['hip-thrust'] = {
    cues: ['Hüfte hoch', 'Po fest anspannen', 'langsam ab'],
    props: bench(18, 114, 70, 62) + pad(26, 104, 62, 14),
    a: { hip: [148, 152], torso: 220, neck: 225, ank: [232, 166], knee: 1, foot: 0, hand: [150, 138], elbow: -1 },
    b: { hip: [165, 108], torso: 180, neck: 200, ank: [232, 166], knee: 1, foot: 0, hand: [166, 94], elbow: -1 },
    att: [['hip', 'plate']],
    line: [['sh', 'knee']]
  };
  D['glute-bridge-maschine'] = Object.assign({}, D['hip-thrust']);
  D['beinpresse'] = {
    cues: ['wegdrücken', 'Knie nicht ganz durchstrecken', 'kontrolliert zurück'],
    props: rail([150, 168], [300, 40], 5) + seg([40, 86], [104, 150], 16, C.prop) + pad(96, 150, 60, 12) + rail([120, 162], [120, 176], 8),
    a: { hip: [112, 140], torso: 215, neck: 235, ank: [172, 88], knee: 1, foot: -125, hand: [128, 150], elbow: -1 },
    b: { hip: [112, 140], torso: 215, neck: 235, ank: [204, 62], knee: 1, foot: -125, hand: [128, 150], elbow: -1 },
    att: [],
    plateAt: 'ank'
  };
  D['latzug'] = {
    view: { s: 0.72, tx: 50, ty: 60 },
    cues: ['zur Brust ziehen', 'Schulterblätter runter', 'langsam nach oben'],
    props: pad(110, 120, 80, 14) + pad(178, 96, 40, 12, C.prop) + rail([160, 134], [160, 176], 8),
    a: { hip: [150, 116], torso: -100, neck: -95, ank: [214, 176], knee: 1, foot: 0, hand: [152, -38], elbow: -1 },
    b: { hip: [150, 116], torso: -104, neck: -98, ank: [214, 176], knee: 1, foot: 0, hand: [162, 52], elbow: -1 },
    att: [['hand', 'handle']],
    cable: ['hand', [158, -70]]
  };
  D['brustpresse'] = {
    cues: ['nach vorn drücken', 'nicht ganz durchstrecken', 'langsam zurück'],
    props: pad(96, 30, 14, 92) + pad(96, 116, 64, 12) + rail([128, 128], [128, 176], 8),
    a: { hip: [124, 114], torso: -88, neck: -85, ank: [184, 176], knee: 1, foot: 0, hand: [152, 58], elbow: -1 },
    b: { hip: [124, 114], torso: -88, neck: -85, ank: [184, 176], knee: 1, foot: 0, hand: [204, 54], elbow: -1 },
    att: [['hand', 'handle']]
  };
  D['bauchmaschine'] = {
    cues: ['Oberkörper einrollen', 'Bauch fest', 'kontrolliert zurück'],
    props: pad(84, 120, 76, 12) + rail([120, 132], [120, 176], 8) + pad(196, 150, 14, 22),
    a: { hip: [128, 118], torso: -95, neck: -92, ank: [190, 170], knee: 1, foot: 0, handRel: [18, 6], elbow: -1 },
    b: { hip: [128, 118], torso: -58, neck: -20, ank: [190, 170], knee: 1, foot: 0, handRel: [18, 6], elbow: -1 },
    att: [['hand', 'handle']]
  };
  D['kabel-kickbacks'] = {
    view: { s: 0.86, tx: 24, ty: 26 },
    cues: ['Bein nach hinten', 'Po anspannen', 'langsam zurück'],
    props: pad(282, 0, 18, 176, C.prop2),
    a: { hip: [168, 58], torso: -30, neck: -36, ank2: [176, 176], knee2: 1, foot2: 0, ank: [160, 168], knee: 1, foot: 10, hand: [278, 48], elbow: -1 },
    b: { hip: [168, 58], torso: -30, neck: -36, ank2: [176, 176], knee2: 1, foot2: 0, ank: [56, 92], knee: 1, foot: 70, hand: [278, 48], elbow: -1 },
    att: [['hand', 'handle']],
    cable: ['ank', [284, 168]]
  };
  D['bulgarian-split-squats'] = {
    view: { s: 0.8, tx: 30, ty: 34 },
    cues: ['langsam runter', 'unten kurz halten', 'hochdrücken'],
    props: bench(36, 130, 62, 46),
    a: { hip: [148, 74], torso: -84, neck: -84, ank: [204, 176], knee: 1, foot: 0, ank2: [80, 122], knee2: 1, foot2: 160, handRel: [6, 82], elbow: -1 },
    b: { hip: [142, 128], torso: -74, neck: -78, ank: [204, 176], knee: 1, foot: 0, ank2: [80, 122], knee2: 1, foot2: 160, handRel: [6, 82], elbow: -1 },
    att: [['hand', 'dumbbell']],
    tempo: [0.38, 0.14, 0.38, 0.1]
  };
  D['squat-maschine'] = {
    view: { s: 0.8, tx: 30, ty: 34 },
    cues: ['langsam runter', 'Knie folgen den Füßen', 'hochdrücken'],
    props: rail([118, 10], [118, 176], 6) + rail([236, 10], [236, 176], 6) + pad(160, 172, 76, 6),
    a: { hip: [164, 72], torso: -86, neck: -86, ank: [200, 172], knee: 1, foot: 0, handRel: [10, -6], elbow: -1 },
    b: { hip: [140, 124], torso: -62, neck: -70, ank: [200, 172], knee: 1, foot: 0, handRel: [10, -6], elbow: -1 },
    att: [['sh', 'handle']],
    tempo: [0.38, 0.14, 0.38, 0.1]
  };
  D['brustgestuetztes-rudern'] = {
    view: { s: 0.8, tx: 30, ty: 34 },
    cues: ['Ellbogen nach hinten', 'Schulterblätter zusammen', 'langsam strecken'],
    props: `<g transform="rotate(-40 150 54)">${pad(118, 47, 64, 14)}</g>` + rail([150, 64], [150, 176], 7) + pad(96, 170, 80, 6),
    a: { hip: [112, 66], torso: -40, neck: -30, ank: [126, 172], knee: 1, foot: 0, hand: [176, 100], elbow: -1 },
    b: { hip: [112, 66], torso: -40, neck: -30, ank: [126, 172], knee: 1, foot: 0, hand: [146, 60], elbow: -1 },
    att: [['hand', 'handle']]
  };
  D['kabelrudern-sitzend'] = {
    cues: ['zum Bauch ziehen', 'Brust raus', 'langsam strecken'],
    props: pad(90, 128, 70, 12) + pad(250, 120, 16, 56, C.prop2),
    a: { hip: [124, 124], torso: -80, neck: -80, ank: [244, 150], knee: 1, foot: -70, hand: [210, 96], elbow: -1 },
    b: { hip: [124, 124], torso: -92, neck: -90, ank: [244, 150], knee: 1, foot: -70, hand: [150, 104], elbow: -1 },
    att: [['hand', 'handle']],
    cable: ['hand', [258, 132]]
  };
  D['beinbeuger-sitzend'] = {
    cues: ['Fersen nach unten ziehen', 'kurz halten', 'langsam zurück'],
    props: pad(70, 30, 14, 82) + pad(70, 112, 84, 12) + pad(162, 92, 40, 10) + rail([112, 124], [112, 176], 8),
    a: { hip: [120, 108], torso: -92, neck: -88, ank: [246, 113], knee: 1, foot: -80, hand: [140, 110], elbow: -1 },
    b: { hip: [120, 108], torso: -92, neck: -88, ank: [173, 169], knee: 1, foot: 10, hand: [140, 110], elbow: -1 },
    att: [['ank', 'roller']]
  };
  D['beinstrecker'] = {
    cues: ['Beine strecken', 'oben anspannen', 'langsam beugen'],
    props: pad(70, 30, 14, 82) + pad(70, 112, 84, 12) + rail([112, 124], [112, 176], 8),
    a: { hip: [120, 108], torso: -92, neck: -88, ank: [173, 169], knee: 1, foot: 10, hand: [140, 110], elbow: -1 },
    b: { hip: [120, 108], torso: -92, neck: -88, ank: [245, 100], knee: 1, foot: -80, hand: [140, 110], elbow: -1 },
    att: [['ank', 'roller']]
  };
  D['ueberkopf-trizepsstrecken'] = {
    view: { s: 0.78, tx: 40, ty: 46 },
    cues: ['nach oben strecken', 'Ellbogen bleiben eng', 'langsam beugen'],
    props: bench(100, 118, 80, 58),
    a: { hip: [150, 116], torso: -90, neck: -84, ank: [204, 176], knee: 1, foot: 0, hand: [130, 24], elbow: -1 },
    b: { hip: [150, 116], torso: -90, neck: -84, ank: [204, 176], knee: 1, foot: 0, hand: [158, -38], elbow: -1 },
    att: [['hand', 'dumbbell']]
  };
  D['trizepsmaschine'] = {
    cues: ['nach unten drücken', 'Arme strecken', 'langsam hoch'],
    props: pad(98, 120, 64, 12) + rail([130, 132], [130, 176], 8),
    a: { hip: [130, 116], torso: -90, neck: -86, ank: [190, 176], knee: 1, foot: 0, hand: [154, 66], elbow: -1 },
    b: { hip: [130, 116], torso: -90, neck: -86, ank: [190, 176], knee: 1, foot: 0, hand: [148, 118], elbow: -1 },
    att: [['hand', 'handle']]
  };
  D['trizeps-am-kabel'] = {
    cues: ['nach unten drücken', 'Ellbogen am Körper', 'langsam hoch'],
    props: pad(250, 0, 16, 176, C.prop2),
    a: { hip: [150, 52], torso: -84, neck: -84, ank: [154, 176], knee: 1, foot: 0, hand: [178, 2], elbow: -1 },
    b: { hip: [150, 52], torso: -84, neck: -84, ank: [154, 176], knee: 1, foot: 0, hand: [174, 58], elbow: -1 },
    view: { s: 0.8, tx: 30, ty: 58 },
    att: [['hand', 'handle']],
    cable: ['hand', [252, -40]]
  };
  D['bizepsmaschine'] = {
    cues: ['Hände zur Schulter', 'kurz halten', 'langsam ablassen'],
    props: `<g transform="rotate(30 170 90)">${pad(140, 90, 60, 12)}</g>` + pad(92, 128, 60, 12) + rail([122, 140], [122, 176], 8),
    a: { hip: [126, 126], torso: -86, neck: -82, ank: [186, 176], knee: 1, foot: 0, hand: [188, 118], elbow: -1 },
    b: { hip: [126, 126], torso: -86, neck: -82, ank: [186, 176], knee: 1, foot: 0, hand: [160, 44], elbow: -1 },
    att: [['hand', 'handle']]
  };
  D['kurzhantelcurls'] = {
    cues: ['zur Schulter curlen', 'oben anspannen', 'langsam ablassen'],
    props: bench(104, 118, 76, 58),
    a: { hip: [148, 116], torso: -90, neck: -86, ank: [204, 176], knee: 1, foot: 0, hand: [154, 124], elbow: -1 },
    b: { hip: [148, 116], torso: -90, neck: -86, ank: [204, 176], knee: 1, foot: 0, hand: [178, 58], elbow: -1 },
    att: [['hand', 'dumbbell']]
  };
  D['rumaenisches-kreuzheben'] = {
    cues: ['Hüfte nach hinten', 'Rücken lang', 'Hüfte nach vorn'],
    a: { hip: [150, 52], torso: -88, neck: -86, ank: [160, 176], knee: 1, foot: 0, handRel: [4, 82], elbow: -1 },
    b: { hip: [132, 60], torso: -12, neck: -8, ank: [160, 176], knee: 1, foot: 0, handRel: [6, 82], elbow: -1 },
    view: { s: 0.74, tx: 44, ty: 46 },
    att: [['hand', 'dumbbell']],
    tempo: [0.38, 0.14, 0.38, 0.1]
  };

  // Frontansicht
  D['abduktorenmaschine'] = {
    front: true,
    cues: ['Knie nach außen', 'kurz halten', 'langsam zurück'],
    props: pad(110, 118, 100, 14) + rail([160, 132], [160, 176], 8),
    a: { sh: [138, 56], head: [160, 30], el: [130, 92], hand: [122, 122], hip: [148, 116], knee: [150, 140], ank: [152, 176] },
    b: { sh: [138, 56], head: [160, 30], el: [130, 92], hand: [122, 122], hip: [148, 116], knee: [122, 138], ank: [134, 176] },
    attF: [['knee', 'kneepad']]
  };
  D['adduktorenmaschine'] = Object.assign({}, D['abduktorenmaschine'], {
    cues: ['Knie zusammen', 'kurz halten', 'langsam öffnen'],
    a: D['abduktorenmaschine'].b, b: D['abduktorenmaschine'].a,
    attF: [['knee', 'kneepadIn']]
  });
  D['seitheben'] = {
    front: true,
    cues: ['seitlich anheben', 'bis Schulterhöhe', 'langsam senken'],
    a: { sh: [138, 50], head: [160, 24], el: [132, 82], hand: [132, 112], hip: [148, 112], knee: [146, 144], ank: [146, 176] },
    b: { sh: [138, 50], head: [160, 24], el: [100, 54], hand: [64, 58], hip: [148, 112], knee: [146, 144], ank: [146, 176] },
    attF: [['hand', 'dumbbell']]
  };
  D['reverse-fly'] = {
    front: true,
    cues: ['Arme seitlich öffnen', 'Schulterblätter zusammen', 'langsam zurück'],
    props: pad(132, 50, 56, 80, C.prop),
    a: { sh: [138, 50], head: [160, 26], el: [140, 84], hand: [150, 112], hip: [148, 120], knee: [146, 150], ank: [146, 176] },
    b: { sh: [138, 50], head: [160, 26], el: [104, 64], hand: [74, 72], hip: [148, 120], knee: [146, 150], ank: [146, 176] },
    attF: [['hand', 'handle']],
  };
  D['butterfly'] = Object.assign({}, D['reverse-fly'], {
    cues: ['Arme vor der Brust schließen', 'kurz drücken', 'langsam öffnen'],
    props: '',
    a: D['reverse-fly'].b, b: Object.assign({}, D['reverse-fly'].b, { el: [118, 58], hand: [146, 66] })
  });

  function phase(def, u) {
    const tp = def.tempo || [0.33, 0.2, 0.4, 0.07];
    const t1 = tp[0], t2 = t1 + tp[1], t3 = t2 + tp[2];
    if (u < t1) return { t: ease(u / t1), cue: 0 };
    if (u < t2) return { t: 1, cue: 1 };
    if (u < t3) return { t: 1 - ease((u - t2) / tp[2]), cue: 2 };
    return { t: 0, cue: -1 };
  }

  function frame(id, u) {
    const def = D[id];
    if (!def) return '';
    const ph = phase(def, u);
    let body = '', extra = '';
    if (def.front) {
      const P = mixFront(def.a, def.b, ph.t);
      body = drawFront(def, P);
      (def.attF || []).forEach(([j, kind]) => {
        if (kind === 'kneepad') { extra += ATT.kneepad(P[j], -1) + ATT.kneepad(mir(P[j]), 1); }
        else if (kind === 'kneepadIn') { extra += ATT.kneepad(P[j], 1) + ATT.kneepad(mir(P[j]), -1); }
        else extra += ATT[kind](P[j]) + ATT[kind](mir(P[j]));
      });
    } else {
      const J = sideJoints(mixSide(def.a, def.b, ph.t));
      body = drawSide(def, J);
      if (def.cable) { const to = def.cable[1]; extra += seg(J[def.cable[0]], to, 2.5, '#8C847D'); }
      (def.att || []).forEach(([j, kind]) => { extra += ATT[kind](J[j]); });
      if (def.plateAt) { const a = J[def.plateAt]; extra += `<g transform="rotate(50 ${a[0].toFixed(1)} ${a[1].toFixed(1)})"><rect x="${(a[0] - 34).toFixed(1)}" y="${(a[1] + 6).toFixed(1)}" width="68" height="9" rx="4" fill="${C.butter}"/></g>`; }
      if (def.line && ph.cue === 1) def.line.forEach(([x, y]) => { extra += `<line x1="${J[x][0]}" y1="${J[x][1] + 14}" x2="${J[y][0]}" y2="${J[y][1] + 14}" stroke="${C.mint}" stroke-width="2.5" stroke-dasharray="5 6"/>`; });
    }
    const v = def.view || { s: 1, tx: 0, ty: 0 };
    const props = def.props || '';
    const inner = (def.propsOver ? body + props : props + body) + extra;
    let cue = '';
    if (ph.cue >= 0 && def.cues[ph.cue]) {
      const col = [C.mint, C.mint, C.lilac][ph.cue];
      const txt = def.cues[ph.cue];
      const w = Math.max(80, txt.length * 6.6 + 20);
      cue = `<rect x="${(312 - w).toFixed(0)}" y="8" width="${w.toFixed(0)}" height="24" rx="8" fill="${col}"/><text x="${(312 - w / 2).toFixed(0)}" y="24.5" text-anchor="middle" font-size="12" font-weight="700" fill="${C.on}" font-family="Figtree, system-ui, sans-serif">${txt}</text>`;
    }
    return `<line x1="6" y1="${(176 * v.s + v.ty).toFixed(1)}" x2="314" y2="${(176 * v.s + v.ty).toFixed(1)}" stroke="#3A3633" stroke-width="3" stroke-linecap="round"/>` +
      `<g transform="translate(${v.tx} ${v.ty}) scale(${v.s})">${inner}</g>` + cue;
  }

  // Abspieler: hängt sich an ein <svg data-anim="id">
  const players = new Set();
  let raf = null;
  function tick(now) {
    players.forEach(p => {
      if (!p.el.isConnected) { players.delete(p); return; }
      if (p.playing) { p.u = (p.u + (now - (p.last || now)) / p.dur) % 1; }
      p.last = now;
      p.el.innerHTML = frame(p.id, p.u);
    });
    raf = players.size ? requestAnimationFrame(tick) : null;
  }
  function mount(el, id, opts) {
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const p = { el, id, u: opts && opts.u != null ? opts.u : 0.4, dur: (opts && opts.slow) ? 6000 : 3400, playing: !reduce, last: 0 };
    players.add(p);
    if (!raf) raf = requestAnimationFrame(tick);
    return p;
  }
  function find(el) { for (const p of players) if (p.el === el) return p; return null; }
  return { has: id => !!D[id], frame, mount, find, ids: () => Object.keys(D) };
})();
