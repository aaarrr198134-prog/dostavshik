// Сюжет: герои, декорации и сцены. Снимается той же графикой, что и игра.
const Story = (() => {
  const T = World.T, { Builder, S, K, loft, mesh } = World, up = Math.PI / 2;
  let ren, sky, sc, cam, sun, rain, cur = null, sets = {};
  const HB = World.flat(new T.SphereGeometry(.5, 26, 18)), ARC = World.flat(new T.TorusGeometry(.042, .0075, 8, 18, Math.PI * .62).rotateZ(Math.PI * .19)), part = fn => { const b = new Builder(1); fn(b); return mesh(b.geo()); };
  const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;

  // Человек с суставами, смотрит в +x. f: полнота от 0 до 1.
  function actor(o) {
    const f = o.fat || 0, fem = o.fem ? 1 : 0, root = new T.Group(), hip = new T.Group(), chest = new T.Group(), head = new T.Group(); root.add(hip); hip.position.y = .98; hip.add(chest);
    const sk = o.skin || '#dda882', top = o.top, bot = o.bot || '#2c3240', g = f * 1;
    const sec = fem ? [[-.08, .19, -.12, .16], [.06, .2, -.13, .17], [.22, .145, -.11, .11], [.4, .165, -.14, .12], [.55, .19, -.185, .12], [.68, .2, -.12, .12], [.77, .09, -.07, .08]]
      : [[-.1, .19 + .1 * g, -.14 - .1 * g, .15 + .06 * g], [.06, .2 + .14 * g, -.15 - .23 * g, .15 + .06 * g], [.24, .195 + .14 * g, -.15 - .25 * g, .14 + .05 * g], [.42, .215 + .08 * g, -.16 - .14 * g, .14 + .03 * g], [.58, .24 + .03 * g, -.17 - .05 * g, .14], [.71, .225, -.12, .12], [.79, .1, -.07, .09]];
    const at = h => { let i = 0; while (i < sec.length - 2 && sec[i + 1][0] < h) i++; const A = sec[i], B = sec[i + 1], t = (h - A[0]) / (B[0] - A[0]); return [1, 2, 3].map(k => A[k] + (B[k] - A[k]) * t); };
    const fr = (h, z = 0) => { const [w, a, b] = at(h), m = -(a + b) / 2, d = (b - a) / 2; return m + d * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(z) / w, 2.35)), 1 / 2.35); };
    const ribbon = (b, c, z, w, h0, h1, off = .008) => { const n = 9; for (let i = 0; i < n; i++) { const a = h0 + (h1 - h0) * i / n, d = h0 + (h1 - h0) * (i + 1) / n, x0 = fr(a, z), x1 = fr(d, z); b.add(S.box, c, x0 + off, a, z, .014, Math.hypot(x1 - x0, d - a) * 1.06, w, 0, 0, -Math.atan2(x1 - x0, d - a)); } };
    const L = loft(sec, 2.35, 28), torso = part(b => {
      b.add(L, top, 0, 0, 0, 1, 1, 1, 0, 0, up); b.add(HB, sk, .0, .84, 0, .17 + .06 * g, .24, .17 + .05 * g);
      b.add(HB, bot, .0, -.03, 0, .24 + .16 * g, .25, .35 + .19 * g);
      if (o.shirt) { for (let i = 0; i < 6; i++) b.add(HB, '#f4f2ec', fr(.06 + i * .11) + .004, .05 + i * .11, 0, .014, .024, .024); for (const q of [-1, 1]) b.add(S.box, '#f2f0ea', .075, .735, q * .055, .09, .05, .09, q * .5, 0, -.5); }
      if (o.tie) { ribbon(b, o.tie, 0, .07, .16, .74, .014); b.add(HB, o.tie, fr(.74) + .01, .745, 0, .05, .06, .06); }
      if (o.suit) { ribbon(b, '#eceae4', 0, .13, .3, .75, .003); ribbon(b, '#7a1f24', 0, .05, .3, .75, .016); for (const q of [-1, 1]) b.add(S.box, '#eceae4', .07, .74, q * .05, .08, .05, .08, q * .5, 0, -.5); }
      if (o.stripe) { const h0 = .43, h1 = .485, e = .006, q = h => { const [w, a, c] = at(h); return [h, w + e, a - e, c + e]; }; b.add(loft([q(h0), q(h1)], 2.35, 28), o.stripe, 0, 0, 0, 1, 1, 1, 0, 0, up); }
      if (o.pack) { b.rbox('#e0ab12', -.34, .1, 0, .42, .66, .58, .06, .03); b.box('#241d3d', -.34, .765, 0, .43, .015, .05); b.box('#fff', -.556, .3, 0, .01, .2, .34); for (const q of [-1, 1]) ribbon(b, '#241d3d', q * .12, .05, .3, .7, .008); }
    }); chest.add(torso);
    const face = part(b => {
      const j = fem ? -.012 : 0, w = .04 * g; b.add(loft([[-.062, .03 + w * .6, -.085, -.02], [-.045, .062 + j + w, -.118 - .012 * g, .03], [-.01, .1 + j + w, -.146 - .012 * g, .075], [.05, .124 + j + w, -.156 - .012 * g, .125], [.11, .14 + j / 2 + w * .8, -.157 - .008 * g, .155], [.18, .15 + w * .3, -.158, .17], [.25, .15, -.158, .172], [.31, .134, -.138, .158], [.355, .095, -.095, .115], [.375, .035, -.03, .045]], 2.15, 32), sk, 0, 0, 0, 1, 1, 1, 0, 0, up);
      if (g > .3) b.add(HB, sk, .03, -.045, 0, .2, .1, .21);
      b.add(HB, sk, .163, .135, 0, fem ? .035 : .05, .075, fem ? .034 : .044); b.add(HB, sk, .176, .108, 0, fem ? .035 : .045, .036, fem ? .04 : .054); for (const s of [-1, 1]) { b.add(HB, sk, -.01, .14, s * .16 * (1 + .1 * g), .07, .1, .04); b.add(HB, '#f6f3ee', .131, .18, s * .063, .05, fem ? .052 : .044, .062); b.add(HB, o.eye || '#3c2a1e', .1525, .18, s * .061, .012, .034, .032); b.add(HB, '#0c0a0c', .1565, .18, s * .061, .007, .018, .017); b.add(HB, sk, .134, .2 - (o.sad ? .004 : 0), s * .063, .052, .03, .07); if (fem) b.add(HB, '#2a1a14', .15, .197, s * .066, .022, .008, .062, s * .15); }
      const hc = o.hair || '#4a3122'; for (const s of [-1, 1]) b.add(HB, hc, .148, .228, s * .065, .02, fem ? .01 : .015, .07, s * (o.sad ? .3 : -.1), 0, 0);
      const lip = fem ? '#b0524c' : '#9a5f4e', my = fem ? .036 : .034; // рот дугой: улыбка, ровно или грусть
      if (o.smile || o.sad) b.add(ARC, lip, .153 + .01 * g, my + (o.smile ? .03 : -.03), 0, 1, 1, 1, 0, up, 0 + (o.smile ? Math.PI : 0)); else b.add(HB, lip, .153 + .01 * g, my, 0, .016, .012, .075); if (fem) b.add(HB, lip, .153, my - .004, 0, .016, .016, .04);
      if (o.stubble) b.add(HB, '#c08f70', .062, .012, 0, .19 + .03 * g, .11, .215 + .07 * g);
      if (o.helmet) { b.kind = K.car; b.add(HB, o.helmet, -.015, .305, 0, .42, .25, .36); b.kind = null; for (const z of [-.08, 0, .08]) b.add(HB, '#17181c', -.015, .372, z, .33, .13, .024); if (fem) b.add(HB, hc, -.13, .13, 0, .17, .3, .27); }
      else if (o.bald) { b.add(HB, hc, -.075, .14, 0, .24, .17, .335); } else { b.add(HB, hc, -.035, .285, 0, .36, .24, .325); b.add(HB, hc, -.09, .18, 0, .21, .3, .322); b.add(HB, hc, .075, .335, .03, .19, .1, .25, 0, .1, -.25); }
      if (o.glasses) for (const s of [-1, 1]) b.add(S.ring, '#1a1a1e', .164, .18, s * .063, .095, .085, .12, 0, up); if (o.glasses) b.box('#1a1a1e', .165, .18, 0, .008, .008, .04);
    }); head.add(face); head.position.y = .86; chest.add(head);
    let tail = null; if (fem) { tail = new T.Group(); tail.position.set(-.17, .2, 0); tail.add(part(b => { const hc = o.hair; b.add(HB, '#2bb3a8', -.02, 0, 0, .07, .08, .08); for (let i = 0; i < 6; i++) b.add(HB, hc, -.06 - i * .045, -.05 - i * .085, 0, .13 - i * .012, .15, .11 - i * .012); })); head.add(tail); }
    const limb = (r1, r2, len, c, end) => { const j = new T.Group(), k = new T.Group(); j.add(part(b => { b.add(HB, c, 0, 0, 0, r1 * 2.1, r1 * 2.1, r1 * 2.1); b.add(S.cap, c, 0, -len - r1 * .3, 0, r1 * 1.95, len + r1 * .8, r1 * 1.95); }), k); k.position.y = -len; k.add(part(b => { b.add(S.cap, end.c || c, 0, -len - r2 * .3, 0, r2 * 2, len + r2 * .9, r2 * 2); end.f(b, len, r2); })); return { j, k }; };
    const hand = (b, l) => { b.add(HB, sk, .01, -l - .06, 0, .085, .14, .06); b.add(HB, sk, .04, -l - .03, .02, .035, .08, .035); }, shoe = (b, l) => { b.rbox(o.shoe || '#22222a', .055, -l - .07, 0, .29, .1, .115, .045, .025); b.box('#d8d5cc', .055, -l - .085, 0, .29, .025, .12); };
    const arms = [-1, 1].map(s => { const a = limb(fem ? .048 : .06 + .022 * g, fem ? .04 : .048 + .012 * g, .31, top, { f: hand, c: o.sleeve ? sk : top }); a.j.position.set(0, .67, s * (fem ? .2 : .232 + .035 * g)); chest.add(a.j); return a; });
    const legs = [-1, 1].map(s => { const a = limb(fem ? .085 : .09 + .04 * g, fem ? .058 : .066 + .02 * g, .45, bot, { f: shoe }); a.j.position.set(0, -.02, s * (.1 + .03 * g)); hip.add(a.j); return a; });
    return { root, head, tail, chest, hip, arms, legs,
      pose(p) { const z = (g, v) => v !== undefined && (g.rotation.z = v); legs.forEach((l, i) => { z(l.j, p.leg?.[i]); z(l.k, p.knee?.[i]); }); arms.forEach((a, i) => { z(a.j, p.arm?.[i]); z(a.k, p.elbow?.[i]); if (p.out) a.j.rotation.x = -(i ? 1 : -1) * p.out[i]; }); if (p.lean !== undefined) chest.rotation.z = -p.lean; if (p.head) { head.rotation.y = p.head[0]; head.rotation.z = -p.head[1]; } if (p.y !== undefined) hip.position.y = p.y; return this; },
      walk(t, k = 1) { const s = Math.sin(t); return this.pose({ leg: [s * .5 * k, -s * .5 * k], knee: [-Math.max(0, Math.cos(t)) * .75 * k, -Math.max(0, -Math.cos(t)) * .75 * k], y: .96 + Math.abs(Math.cos(t)) * .025 }); },
      at(x, y, z, ry) { root.position.set(x, y, z); root.rotation.y = ry; return this; } };
  }
  const HERO = { hair: '#4a3122', stubble: 1 }, KOSTYA = (f, x) => actor({ ...HERO, fat: f, top: '#b9c7d6', bot: '#3a3f4b', shirt: 1, tie: '#7a2c2f', shoe: '#2a211c', ...x });
  const RIDER = (f, x) => actor({ ...HERO, stubble: 0, fat: f, top: '#1f5f66', bot: '#262a33', stripe: '#c9d1cf', pack: 1, shoe: '#d5d3cc', ...x });
  const ANYA = x => actor({ fem: 1, skin: '#e3b08c', hair: '#7a3f1f', eye: '#2f5a4a', top: '#d3472f', stripe: '#e9e4d8', bot: '#1d2028', shoe: '#e8e6e0', pack: 1, smile: 1, ...x });
  const BOSS = x => actor({ fat: .25, skin: '#e0b090', hair: '#8c8a88', bald: 1, glasses: 1, top: '#2f3542', bot: '#2a2f3a', suit: 1, ...x });

  let myRide = () => 'old';
  function bikeOf(type) { const c = World.courier(), q = World.BIKE_COL[type] || '#7d5a40'; c.userData.paint(q, type); const b = c.children[0]; b.scale.setScalar(type == 'old' ? .66 : .74); c.remove(b); const g = new T.Group(); g.add(b); g.userData.kick = type == 'old'; g.userData.spin = d => { b.children[0].rotation.x -= d; b.children[1].rotation.x -= d; }; return g; }
  function rideOn(a, bike, ph) { if (bike.userData.kick) { const p = ph * .75, s = Math.max(0, Math.sin(p)), c = Math.cos(p); a.root.position.set(0, .24, -.27); a.root.rotation.y = up; a.pose({ leg: [.02 + s * .12, c * .6], knee: [-.06 - s * .2, -.12 - Math.max(0, -Math.sin(p)) * .7], arm: [.56, .56], elbow: [.3, .3], out: [-.14, -.14], lean: .1 + s * .08, head: [0, -.08], y: .95 - s * .05 }); bike.userData.spin(.3); return; } a.root.position.set(0, .05, .31); a.root.rotation.y = up; const s = Math.sin(ph), c = Math.cos(ph); a.pose({ lean: .62, arm: [1.32, 1.32], elbow: [.12, .12], out: [.02, .02], leg: [.95 + s * .4, .95 - s * .4], knee: [-1.15 - c * .4, -1.15 + c * .4], head: [0, -.5] }); bike.userData.spin(.12); }
  function scooter() { const g = new T.Group(); g.add(part(b => { b.kind = K.car; b.rbox('#20232a', 0, .16, 0, .95, .07, .24, .1, .02); b.add(S.box, '#e8e6e0', .5, .15, 0, .06, 1.02, .06, 0, 0, .1); b.add(S.cap, '#20232a', .39, 1.13, -.28, .05, .56, .05, up); b.box('#fff6cf', .45, .95, 0, .06, .09, .1); b.box('#c42a22', -.5, .2, 0, .03, .05, .12); b.box('#2bb3a8', 0, .205, 0, .7, .012, .16); b.kind = null; for (const x of [-.45, .55]) { b.add(S.cyl, '#141418', x, .13, -.04, .26, .08, .26, up); b.add(S.cyl, '#9a9da3', x, .13, -.045, .14, .09, .14, up); } })); return g; }
  const onScooter = a => { a.root.position.set(-.04, .22, 0); a.pose({ leg: [-.16, .2], knee: [-.1, -.16], arm: [.82, .82], elbow: [.55, .55], out: [-.02, -.02], lean: .08, y: .95 }); };

  // ---------- декорации ----------
  function office() {
    const g = new T.Group(), b = new Builder(1), L = new Builder(1);
    b.kind = K.gravel; b.box('#6d7480', 0, -.1, 0, 22, .1, 18); b.kind = K.plaster; b.box('#c9c6bd', -5, 0, 0, .2, 4, 18); b.box('#b9bcbf', 0, 0, -6, 22, .9, .2); b.box('#b9bcbf', 0, 3.3, -6, 22, .7, .2); b.kind = null;
    for (let x = -9; x <= 9; x += 2.25) b.box('#e2e0da', x, .9, -6, .14, 2.4, .16); b.kind = K.glass; b.box('#9fb4c4', 0, .9, -6.06, 22, 2.4, .02); b.kind = null;
    for (let y = 0; y < 9; y++) for (const x of [-7.9, -5.6, -1.1, 1.1, 5.7]) b.add(S.box, '#d9d6cc', x, 1.75 + y * .17, -5.86, 2.05, .012, .13, .5);
    const desk = (x, z, me) => {
      b.kind = K.wood; b.rbox('#a98a66', x, .74, z, .95, .06, 1.9, .05, .02); b.kind = null; for (const q of [-.85, .85]) b.box('#4a4e57', x, 0, z + q, .8, .74, .05); b.box('#7f8894', x + .5, .6, z, .05, .75, 1.95);
      b.rbox('#1c1e23', x + .24, 1.0, z + .1, .05, .42, .72, .02, .012); b.box('#1c1e23', x + .26, .8, z + .1, .05, .22, .08); b.box('#1c1e23', x + .24, .8, z + .1, .2, .015, .26); L.box(me ? '#cfe2f2' : '#b7cfe2', x + .208, 1.03, z + .1, .01, .36, .66); for (let i = 0; i < 6; i++) L.box(['#5f87a8', '#7aa06a', '#b0695a'][i % 3], x + .2, 1.08 + i * .045, z - .1 + i % 2 * .1, .01, .018, .2 + i % 3 * .1);
      b.rbox('#dfe0de', x - .12, .8, z + .1, .17, .02, .5, .02, .006); for (let i = 0; i < 4; i++) for (let k = 0; k < 11; k++) b.box('#f6f6f3', x - .18 + i * .037, .82, z - .11 + k * .042, .03, .008, .034); b.add(HB, '#2c2e34', x - .12, .82, z + .48, .1, .05, .065);
      for (let i = 0; i < 5; i++) b.box(i % 2 ? '#f2f0ea' : '#e4e1d6', x + .05, .8 + i * .03, z - .65, .3, .028, .22, i * .13 - .2);
      b.add(S.cyl, me ? '#a3382f' : '#4a6a86', x - .25, .8, z - .38, .1, .12, .1); b.add(S.cyl, '#3a2417', x - .25, .905, z - .38, .085, .012, .085);
      // кресло
      b.rbox('#2d3038', x - .85, .48, z, .56, .1, .56, .12, .04); b.rbox('#2d3038', x - 1.13, .62, z, .1, .72, .5, .05, .03); b.add(S.cyl, '#6d7178', x - .85, .1, z, .07, .4, .07); for (let i = 0; i < 5; i++) b.add(S.box, '#3a3d44', x - .85 + Math.cos(i * 1.257) * .15, .06, z + Math.sin(i * 1.257) * .15, .34, .04, .05, 0, -i * 1.257);
    };
    desk(.85, 0, 1); for (const [x, z] of [[-2.6, -3.2], [.9, -3.2], [4.3, -3.2], [4.4, 0], [-2.7, 3.4]]) desk(x, z);
    // перекус
    b.rbox('#e9b7a6', .62, .8, .78, .34, .05, .3, .03, .01); for (let i = 0; i < 4; i++) { b.add(S.ring, ['#d9628a', '#6b3a22', '#e3c08a', '#d9628a'][i], .54 + i % 2 * .16, .87, .71 + (i >> 1) * .14, .14, .14, .3, up); } b.add(HB, '#c98a45', .52, .86, -.72, .19, .13, .19); b.add(HB, '#5a2f1c', .52, .85, -.72, .2, .06, .2); b.rbox('#c9352c', .78, .8, .52, .1, .2, .1, .02, .01);
    // растение, часы, дверь
    b.add(S.cyl, '#8d6a52', -4.3, 0, -4.9, .5, .55, .5); for (let i = 0; i < 9; i++) b.add(HB, i % 2 ? '#3f6b33' : '#55803c', -4.3 + Math.cos(i * 2.4) * .25, .8 + i * .08, -4.9 + Math.sin(i * 2.4) * .25, .14, .7, .2, Math.sin(i) * .6, i * 2.4, .5);
    b.add(S.cyl, '#eeeae0', -4.88, 2.6, -1.4, .7, .05, .7, 0, 0, -up); b.box('#222', -4.84, 2.6, -1.4, .02, .24, .025); b.add(S.box, '#222', -4.84, 2.6, -1.4, .02, .17, .025, up); b.box('#7b5a41', -4.88, 0, 3, .06, 2.5, 1.2); b.add(HB, '#c9b27a', -4.82, 1.1, 3.45, .07, .07, .07);
    g.add(mesh(b.geo()), new T.Mesh(L.geo(), World.matGlow));
    for (const [x, z, c, h] of [[-3.45, -3.2, '#7d8a72', '#2b2320'], [.05, -3.2, '#a08f86', '#6a4526'], [3.45, -3.2, '#6d7f93', '#22222a'], [3.55, 0, '#8a6f78', '#4a3122']]) { const a = actor({ top: c, hair: h, fat: .15 }).at(x, 0, z, 0); sit(a); g.add(a.root); }
    return g;
  }
  const sit = a => a.pose({ y: .66, leg: [1.45, 1.5], knee: [-1.4, -1.45], arm: [.75, .75], elbow: [.85, .85], lean: .08, head: [0, .12] });
  function street(theme, sign) {
    const g = new T.Group(), no = { feats: [null, null, null], noTraffic: 1 };
    for (const i of [0, 1, 2, 3]) { const c = World.chunk(i, { ...no, feats: [null, null, null] }, theme, 14, 1, 4242); g.add(c.grp); }
    if (sign) { const s = World.sign(sign, 3); s.rotation.set(0, -up, 0); s.position.set(2.72, 2.75, -37); g.add(s); const b = new Builder(1); b.box('#2b2320', 2.76, 2.35, -37, .05, .82, 3.1); b.rbox('#a98a66', 2.45, 0, -38.6, .5, .9, .9, .05, .03); for (let i = 0; i < 3; i++) b.rbox('#e0ab12', 2.45, i ? .1 + i * .42 : .9, -38.6 - (i ? 1 : 0), .5, .42, .55, .05, .02); g.add(mesh(b.geo())); }
    return g;
  }
  const SETS = { office: { mk: office, sun: ['#ffeed8', 3.1, [.55, 1, .75]], sky: 'old', bg: '#dfe6ea', env: 1.15 }, rain: { mk: () => street('old'), sun: ['#c9d4e2', 1.7, [-.25, 1, .8]], sky: 'sunset', bg: '#98a4b1', env: .85, wet: 1, fog: [9, 58] }, day: { mk: () => street('sunset', 'ДОСТАВКА'), sun: ['#ffe3bd', 4.4, [-.22, .8, .95]], sky: 'old', bg: '#b4d2ea', env: 1.05, fog: [25, 95] }, eve: { mk: () => street('old'), sun: ['#ffb070', 5, [-.25, .55, .95]], sky: 'sunset', bg: '#f3c49a', env: 1.05, fog: [18, 80] } };

  // ---------- сцены ----------
  // make(add) готовит актёров и возвращает кадр: f(t, k, dt) → [камера, взгляд, угол обзора]
  const box = () => part(b => { b.kind = K.wood; b.rbox('#b08a5c', 0, 0, 0, .42, .3, .56, .02, .01); b.kind = null; b.add(S.cyl, '#b06a48', .02, .26, .12, .14, .14, .14); for (let i = 0; i < 9; i++) b.add(HB, i % 2 ? '#4f7a3a' : '#628f47', .02 + Math.cos(i * 2.4) * .06, .47 + i * .012, .12 + Math.sin(i * 2.4) * .06, .05, .2, .08, Math.sin(i * 2.4) * .6, i * 2.4, -Math.cos(i * 2.4) * .6); b.add(S.cyl, '#a3382f', .02, .3, -.12, .1, .12, .1); b.box('#e4e1d6', -.05, .28, -.02, .02, .2, .28); });
  const carry = (a, b) => { a.pose({ arm: [.55, .55], elbow: [1.05, 1.05], out: [-.05, -.05] }); b.position.set(.5 + .12, .1, 0); a.chest.add(b); };
  const CH = [
    { id: 'intro', name: 'Начало', when: 'Как всё началось', open: () => true, shots: [
      { set: 'office', d: 6.5, text: 'Костя много лет просидел в офисе. Отчёты, созвоны, снова отчёты.', make(add) { const a = KOSTYA(1); add(a.root); a.at(-.02, 0, 0, 0); sit(a); return (t, k) => { a.arms[0].k.rotation.z = .85 + Math.sin(t * 13) * .05; a.arms[1].k.rotation.z = .85 + Math.cos(t * 11) * .05; a.head.rotation.z = -.14 + Math.sin(t * .8) * .03; return [[mix(5.6, 3.9, ease(k)), mix(3.5, 2.5, ease(k)), mix(4.6, 3.3, ease(k))], [.1, 1.05, -.3], 36]; }; } },
      { set: 'office', d: 6, text: 'Спорт остался в прошлом, а пончики были всегда рядом. Рубашка сходилась всё хуже.', make(add) { const a = KOSTYA(1), d = part(b => b.add(S.ring, '#d9628a', 0, 0, 0, .16, .16, .4)); add(a.root); a.at(-.02, 0, 0, 0); sit(a); d.position.set(.03, -.42, .02); a.arms[1].k.add(d); return (t, k) => { const e = ease((Math.sin(t * 1.5 - 1) + .4) * 1.2); a.pose({ arm: [.72, mix(.8, 1.05, e)], elbow: [.8, mix(.95, 1.95, e)], out: [0, -.1 * e], head: [.12 * e, .1 - .05 * e], lean: .02 }); return [[mix(2.35, 2.0, k), 1.75, mix(2.0, 1.7, k)], [.1, 1.32, .05], 30]; }; } },
      { set: 'office', d: 6, w: 1.5, text: '«Костя, мы тебя сокращаем». Вещи поместились в одну коробку.', make(add) { const a = KOSTYA(1, { sad: 1 }), c = BOSS(), b = box(); add(a.root, c.root); a.at(-1.9, 0, 1.75, .35); c.at(-.35, 0, 1.25, Math.PI + .25); carry(a, b); return (t, k) => { a.pose({ head: [-.12, .32], lean: .07 }); c.pose({ arm: [.15, 1.2 + Math.sin(t * 2.2) * .12], elbow: [.3, .5], head: [0, .02] }); return [[mix(-.6, -.9, k), 1.95, mix(5.2, 4.6, k)], [-1.1, 1.35, 1.5], 32]; }; } },
      { set: 'rain', d: 7, text: 'Домой он шёл пешком. На полпути начался дождь.', make(add) { const a = KOSTYA(1, { sad: 1 }), b = box(); add(a.root); carry(a, b); return (t, k) => { const z = -44 + t * .75; a.at(1.05, .08, z, -up).walk(t * 4.6, .75); a.pose({ head: [0, .38], lean: .1, arm: [.55, .55], elbow: [1.05, 1.05] }); return [[mix(-.5, .1, k), 1.75, z + 4.5], [.95, 1.3, z], 34]; }; } },
      { set: 'rain', d: 7, w: 1.6, text: 'И тут мимо на электросамокате пролетела она. Быстрая, лёгкая, с сумкой доставки за спиной.', make(add) { const a = KOSTYA(1, { sad: 1 }), b = box(), n = ANYA(), s = scooter(), r = new T.Group(); add(a.root, r); carry(a, b); r.add(s, n.root); onScooter(n); a.at(1.75, .08, -41, Math.PI + .35); return (t, k) => { const z = -51 + t * 2.05 + Math.max(0, t - 4.2) * 2.4; r.position.set(-.35, .08, z); r.rotation.y = -up; r.rotation.x = Math.sin(t * 1.3) * .02; n.tail.rotation.z = -.75 + Math.sin(t * 9) * .12; n.head.rotation.y = ease((t - 2.4) / 1.2) * .55 * (1 - ease((t - 5) / 1)); a.pose({ head: [Math.atan2(-(z + 41), 2.1) * -.55, .05], lean: .02 }); return [[.75, 1.55, -36.6], [mix(.5, .3, k), 1.35, -41.5], 36]; }; } },
      { set: 'rain', d: 5, text: 'Впервые за долгое время Косте захотелось всё изменить.', make(add) { const a = KOSTYA(1), b = box(); add(a.root); carry(a, b); a.at(1.1, .08, -41, -up - .25); return (t, k) => { a.pose({ head: [.1, mix(.25, -.08, ease(k * 1.8))], lean: .03 }); return [[mix(.35, .55, k), 1.95, mix(-38.5, -39, k)], [1.0, 1.72, -41], 30]; }; } },
      { set: 'day', d: 6.5, w: 1.45, text: 'На следующий день он пришёл устраиваться курьером. Денег хватило только на старый самокат, даже без мотора.', make(add) { const a = KOSTYA(1, { top: '#8a8f86', shirt: 0, tie: 0, sleeve: 1, bot: '#3d4350' }), m = actor({ hair: '#22222a', skin: '#c98f68', top: '#e0ab12', bot: '#2c3240', smile: 1, sleeve: 1 }), v = bikeOf('old'); add(a.root, m.root, v); a.at(-.75, .08, -37.3, -.15); m.at(1.5, .08, -37.5, Math.PI + .1); v.position.set(.35, .08, -36.3); v.rotation.set(0, up - .15, 0); return (t, k) => { a.pose({ head: [-.5 * ease(t / 2), .22], arm: [.1, .2], elbow: [.2, .3] }); m.pose({ arm: [.1, .95 + Math.sin(t * 2.4) * .08], elbow: [.2, .35], out: [0, .25], head: [.1, .1] }); return [[mix(-1.6, -.9, k), mix(2.1, 1.9, k), mix(-30.9, -31.7, k)], [.55, 1.42, -37], 37]; }; } },
      { set: 'day', d: 6.5, text: 'Колёса дребезжали, нога уставала, живот мешал. Но карьера началась, а на велосипед он ещё накопит!', make(add) { const a = RIDER(1, { smile: 1, helmet: '#e4e4e0' }), v = bikeOf('old'), r = new T.Group(); add(r); r.add(v, a.root); return (t, k) => { const z = -52 + t * 1.9; r.position.set(Math.sin(t * 1.9) * .25, .08, z); r.rotation.set(0, Math.PI + Math.cos(t * 1.9) * .16, Math.sin(t * 3.8) * .05, 'YXZ'); rideOn(a, v, t * 5); return [[mix(-1.7, -1.3, k), 1.5, z + mix(4.4, 3.6, k)], [0, 1.2, z], 36]; }; } }
    ] },
    { id: 'new', name: 'Новенький', when: 'После 3 заказов', open: s => s.done >= 3, shots: [
      { set: 'day', d: 6, w: 1.25, text: 'На перекрёстке рядом остановился знакомый электросамокат. «Новенький? Я Аня».', make: meet(.75, 0) }, { set: 'day', d: 6, w: 1.4, text: '«Держи темп, не спорь с собаками и береги колёса. Увидимся на маршруте!»', make: meet(.75, 1) }] },
    { id: 'boss', name: 'Бывший начальник', when: 'Когда заработаешь 2 000 ₽', open: s => s.total >= 2000, shots: [
      { set: 'office', d: 6.5, w: 1.4, text: 'Очередной заказ привёл Костю в знакомый офис. Обед заказал бывший начальник.', make(add) { const a = RIDER(.45, { smile: 1 }), c = BOSS(), b = part(b => { b.rbox('#c9a06a', 0, -.2, 0, .3, .42, .24, .02, .01); b.add(HB, '#4f7a3a', 0, .24, .02, .16, .14, .14); }); add(a.root, c.root); a.at(-1.95, 0, 1.75, .2); c.at(-.55, 0, 1.4, Math.PI + .2); b.position.set(.05, -.42, 0); a.arms[1].k.add(b); return (t, k) => { a.pose({ arm: [.1, .85], elbow: [.2, .75], head: [0, -.02], lean: 0 }); c.pose({ arm: [.7, .75], elbow: [.7, .7], head: [0, .05] }); return [[mix(-.4, -.8, k), 1.95, mix(5.4, 4.8, k)], [-1.2, 1.3, 1.5], 32]; }; } },
      { set: 'office', d: 6, w: 1.4, text: '«Костя, ты? Отлично выглядишь». Возвращаться он не стал. Чаевые взял.', make(add) { const a = RIDER(.45, { smile: 1 }), c = BOSS(); add(a.root, c.root); a.at(-1.95, 0, 1.75, .2); c.at(-.55, 0, 1.4, Math.PI + .2); return (t, k) => { a.pose({ arm: [.25 + ease(t / 1.5) * 1.25, .1], elbow: [1.2 + Math.sin(t * 7) * .22 * ease(t - 1), .2], out: [.45, 0], head: [-.3, -.04] }); c.pose({ arm: [.1, .3], elbow: [.2, 1.6], head: [0, .05] }); return [[mix(.15, 0, k), 1.85, mix(4.2, 3.9, k)], [-1.45, 1.45, 1.6], 28]; }; } }] },
    { id: 'race', name: 'Наперегонки', when: 'Когда заработаешь 5 000 ₽', open: s => s.total >= 5000, shots: [
      { set: 'eve', d: 7, text: '«Догоняй!» Ещё весной он задыхался на первом подъёме, а теперь они ехали колесо в колесо.', make: duo(.2) }] },
    { id: 'legend', name: 'Легенда города', when: 'Когда заработаешь 12 000 ₽', open: s => s.total >= 12000, shots: [
      { set: 'eve', d: 6.5, text: 'Теперь новички спрашивали дорогу у него. В зеркале Костя видел человека, которым хотел стать под тем дождём.', make: (add) => { const a = RIDER(0, { smile: 1 }), v = bikeOf('road'); add(a.root, v); a.at(.2, .08, -40, -up - .2); v.position.set(-.75, .08, -40.3); v.rotation.y = Math.PI + .25; return (t, k) => { a.pose({ arm: [.2, .1], elbow: [.35, .2], out: [.55, .05], head: [.05, -.03] }); return [[mix(1.4, .9, k), 1.6, mix(-35.6, -36.3, k)], [-.1, 1.2, -40], 32]; }; } },
      { set: 'eve', d: 7, text: '«Последний заказ на сегодня, и гулять?» Аня улыбнулась. Город ждал их обоих.', make: duo(0) }] }
  ];
  function meet(f, two) { return add => { const a = RIDER(f, { helmet: '#e4e4e0' }), v = bikeOf(myRide()), n = ANYA(), s = scooter(), r = new T.Group(); add(a.root, v, r); r.add(s, n.root); onScooter(n); a.at(.9, .08, -40, Math.PI + .3); v.position.set(1.55, .08, -39.6); v.rotation.y = Math.PI + .1; r.rotation.y = -.35; return (t, k) => { const x = two ? -1.35 : mix(-3.6, -1.35, ease(t / 2)); r.position.set(x, .08, -40.4 + (two ? 0 : 0)); n.tail.rotation.z = -.1 + Math.sin(t * 2) * .06; if (two) n.pose({ arm: [.82, 1.1 + Math.sin(t * 2.6) * .15], elbow: [.55, 1.0], head: [0, .02] }); a.pose({ arm: [.1, .15], elbow: [.25, .3], head: [0, .02 + (two ? Math.abs(Math.sin(t * 2.4)) * .08 : 0)] }); return two ? [[mix(.7, .45, k), 1.75, -36.9], [-.75, 1.45, -40.3], 34] : [[mix(-.6, -.2, k), 1.85, -34.8], [-.25, 1.2, -40.2], 34]; }; }; }
  function duo(f) { return add => { const a = RIDER(f, { smile: 1, helmet: '#e4e4e0' }), v = bikeOf('road'), n = ANYA(), s = scooter(), p = new T.Group(), r = new T.Group(); add(p, r); p.add(v, a.root); r.add(s, n.root); onScooter(n); return (t, k) => { const z = -60 + t * 3.4; p.position.set(-.8, .08, z + Math.sin(t * .9) * .5); p.rotation.set(0, Math.PI, Math.sin(t * 2) * .02, 'YXZ'); rideOn(a, v, t * 8); a.head.rotation.y = Math.max(0, Math.sin(t * .8)) * .5; r.position.set(.75, .08, z - Math.sin(t * .9) * .4); r.rotation.y = -up; n.tail.rotation.z = -.8 + Math.sin(t * 9) * .12; n.head.rotation.y = -Math.max(0, Math.sin(t * .8 - .6)) * .5; return [[mix(-1.5, .9, k), mix(1.35, 1.75, k), z + 5.2], [0, 1.2, z], 34]; }; }; }

  function init(o) {
    ({ ren, sky } = o); myRide = o.ride || myRide; sc = new T.Scene(); cam = new T.PerspectiveCamera(34, 1, .3, 160); sun = new T.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005; sun.shadow.normalBias = .02; const c = sun.shadow.camera; c.left = c.bottom = -9; c.right = c.top = 9; c.near = 1; c.far = 60; sc.add(sun, sun.target);
    const n = 420, p = new Float32Array(n * 6); for (let i = 0; i < n; i++) { const x = Math.random() * 14 - 7, y = Math.random() * 7, z = Math.random() * 16 - 8; p.set([x, y, z, x + .02, y + .42, z], i * 6); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); rain = new T.LineSegments(g, new T.LineBasicMaterial({ color: '#dbe6f0', transparent: true, opacity: .38 })); rain.frustumCulled = false; sc.add(rain);
  }
  function enter() { // готовит текущую сцену
    const h = cur.ch.shots[cur.i], D = SETS[h.set]; cur.tmp?.forEach(o => { sc.remove(o); o.traverse(m => m.geometry && m.userData.own && m.geometry.dispose()); }); cur.tmp = [];
    for (const k in sets) sets[k].visible = false; if (!sets[h.set]) sc.add(sets[h.set] = D.mk()); sets[h.set].visible = true;
    sun.color.set(D.sun[0]); sun.intensity = D.sun[1]; sc.environment = sky(D.sky); World.matWorld.envMapIntensity = D.env; sc.background = new T.Color(D.bg); sc.fog = D.fog ? new T.Fog(D.bg, ...D.fog) : null; World.uWet.value = D.wet ? 1 : 0; rain.visible = !!D.wet; Sound.rain(!!D.wet); cur.dir = D.sun[2];
    cur.t = 0; cur.f = h.make((...o) => { for (const x of o) { sc.add(x); cur.tmp.push(x); } }); cur.text(h.text, cur.i, cur.ch.shots.length);
  }
  return {
    init, CH, get on() { return !!cur; },
    play(id, text, done) { cur = { ch: CH.find(c => c.id == id), i: 0, text, done }; enter(); },
    next() { if (!cur) return; if (++cur.i >= cur.ch.shots.length) this.stop(); else enter(); },
    stop() { if (!cur) return; const d = cur.done; cur.tmp?.forEach(o => sc.remove(o)); for (const k in sets) { sc.remove(sets[k]); sets[k].traverse(m => m.geometry && m.geometry != World.poolGeo && m.geometry.dispose()); } sets = {}; cur = null; Sound.rain(false); d(); },
    tick(dt, auto = true) {
      const h = cur.ch.shots[cur.i]; cur.t += dt; const [p, l, fov] = cur.f(cur.t, Math.min(1, cur.t / h.d), dt), a = innerWidth / innerHeight; cam.aspect = a; cam.fov = a < 1 ? Math.min(66, fov * 1.65) : fov * 1.2; if (a < 1 && h.w) for (let i = 0; i < 3; i++) p[i] = l[i] + (p[i] - l[i]) * h.w; cam.position.set(...p); cam.lookAt(...l); if (a < 1) cam.rotateX(-.06); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      sun.target.position.set(...l); sun.position.set(l[0] + cur.dir[0] * 25, l[1] + cur.dir[1] * 25, l[2] + cur.dir[2] * 25);
      if (rain.visible) { rain.position.set(l[0], 0, l[2] + 1.5); const A = rain.geometry.attributes.position.array; for (let i = 0; i < A.length; i += 6) { let y = A[i + 1] - dt * 9; if (y < 0) y += 7; A[i + 1] = y; A[i + 4] = y + .42; } rain.geometry.attributes.position.needsUpdate = true; }
      if (auto && cur.t > h.d) this.next();
    },
    render(post) { if (cur) Style.render(ren, sc, cam, post ? 9 : 0, Math.tan(cam.fov * Math.PI / 360) * 2); }
  };
})();
