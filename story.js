// Объёмная живая сцена: люди с суставами, свет и камера. На ней работает база доставщиков.
const Story = (() => {
  const T = World.T, { Builder, S, K, loft, mesh } = World, up = Math.PI / 2;
  let ren, sky, sc, cam, sun, cur = null;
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
    const legs = [-1, 1].map(s => { const a = limb(fem ? .085 : .09 + .04 * g, fem ? .058 : .066 + .02 * g, .45, o.legs || bot, { f: shoe }); a.j.position.set(0, -.02, s * (.1 + .03 * g)); hip.add(a.j); return a; });
    return { root, head, tail, chest, hip, arms, legs,
      pose(p) { const z = (g, v) => v !== undefined && (g.rotation.z = v); legs.forEach((l, i) => { z(l.j, p.leg?.[i]); z(l.k, p.knee?.[i]); }); arms.forEach((a, i) => { z(a.j, p.arm?.[i]); z(a.k, p.elbow?.[i]); if (p.out) a.j.rotation.x = -(i ? 1 : -1) * p.out[i]; }); if (p.lean !== undefined) chest.rotation.z = -p.lean; if (p.head) { head.rotation.y = p.head[0]; head.rotation.z = -p.head[1]; } if (p.y !== undefined) hip.position.y = p.y; return this; },
      walk(t, k = 1) { const s = Math.sin(t); return this.pose({ leg: [s * .5 * k, -s * .5 * k], knee: [-Math.max(0, Math.cos(t)) * .75 * k, -Math.max(0, -Math.cos(t)) * .75 * k], y: .96 + Math.abs(Math.cos(t)) * .025 }); },
      at(x, y, z, ry) { root.position.set(x, y, z); root.rotation.y = ry; return this; } };
  }
  const HERO = { hair: '#4a3122' };
  const RIDER = (f, x) => actor({ ...HERO, fat: f, top: '#1f5f66', bot: '#262a33', stripe: '#c9d1cf', pack: 1, shoe: '#d5d3cc', ...x });
  const ANYA = x => actor({ fem: 1, skin: '#e3b08c', hair: '#7a3f1f', eye: '#2f5a4a', top: '#d3472f', stripe: '#e9e4d8', bot: '#1d2028', shoe: '#e8e6e0', pack: 1, smile: 1, ...x });

  function bikeOf(type) { const c = World.courier(), q = World.BIKE_COL[type] || '#7d5a40'; c.userData.paint(q, type); const b = c.children[0]; b.scale.setScalar(type == 'old' ? .66 : .74); c.remove(b); const g = new T.Group(); g.add(b); g.userData.kick = type == 'old'; g.userData.spin = d => { b.children[0].rotation.x -= d; b.children[1].rotation.x -= d; }; return g; }

  const sit = a => a.pose({ y: .66, leg: [1.45, 1.5], knee: [-1.4, -1.45], arm: [.75, .75], elbow: [.85, .85], lean: .08, head: [0, .12] });
  const SETS = {}; // места добавляет places.js

  function init(o) {
    ({ ren, sky } = o); sc = new T.Scene(); cam = new T.PerspectiveCamera(34, 1, .3, 60); sun = new T.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005; sun.shadow.normalBias = .02; const c = sun.shadow.camera; c.left = c.bottom = -9; c.right = c.top = 9; c.near = 1; c.far = 60; sc.add(sun, sun.target);
  }
  const kit = { T, Builder, S, K, HB, up, part, mesh, mix, ease, actor, sit, RIDER, ANYA, bikeOf, SETS, light: (c, i) => { sun.color.set(c); if (i) sun.intensity = i; }, get sc() { return sc; }, get ren() { return ren; }, get cam() { return cam; }, get set() { return cur?.id; } };
  return {
    kit, init, get on() { return !!cur; },
    live(shot) { // shot.make(add) готовит актёров и возвращает кадр: f(t, k, dt) → [камера, взгляд, угол обзора]
      if (cur) this.stop(); const D = SETS[shot.set]; cur = { t: 0, tmp: [], id: shot.set, mode: D.mode || 9, off: shot.off, set: D.mk(), dir: D.sun[2] }; sc.add(cur.set);
      sun.color.set(D.sun[0]); sun.intensity = D.sun[1]; sc.environment = D.sky ? sky(D.sky) : null; World.matWorld.envMapIntensity = D.env; sc.background = new T.Color(D.bg); World.uWet.value = 0;
      cur.f = shot.make((...o) => { for (const x of o) { sc.add(x); cur.tmp.push(x); } });
    },
    stop() { if (!cur) return; cur.off?.(); for (const o of [cur.set, ...cur.tmp]) { sc.remove(o); o.traverse(m => m.geometry && m.geometry != World.poolGeo && m.geometry.dispose()); } cur = null; },
    tick(dt) {
      cur.t += dt; const [p, l, fov, own] = cur.f(cur.t, 0, dt), a = innerWidth / innerHeight; cam.aspect = a; cam.fov = own ? fov : a < 1 ? Math.min(66, fov * 1.65) : fov * 1.2; cam.position.set(...p); cam.lookAt(...l); if (a < 1 && !own) cam.rotateX(-.06); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      const q = own || l; sun.target.position.set(...q); sun.position.set(q[0] + cur.dir[0] * 25, q[1] + cur.dir[1] * 25, q[2] + cur.dir[2] * 25);
    },
    render() { if (cur) Style.render(ren, sc, cam, cur.mode, Math.tan(cam.fov * Math.PI / 360) * 2); }
  };
})();
