// База доставщиков, где Костя ждёт заказы.
(() => {
  const { T, Builder, S, K, HB, up, part, mesh, mix, ease, actor, sit, RIDER, ANYA, bikeOf, SETS, light } = Story.kit;
  const pack = (b, x, y, z, ry = 0, s = 1) => { b.add(S.box, '#e0ab12', x, y, z, .46 * s, .44 * s, .46 * s, 0, ry); b.add(S.box, '#241d3d', x, y + .44 * s, z, .47 * s, .02, .1 * s, 0, ry); b.add(S.box, '#f4efe2', x, y + .12 * s, z, .3 * s, .18 * s, .468 * s, 0, ry); };
  const room = (b, floor, wall, low, w = 16) => { b.kind = K.gravel; b.box(floor, 0, -.1, 1, w, .1, 11); b.kind = K.plaster; b.box(wall, 0, 0, -4.1, w, 4.6, .2); b.box(wall, -w / 2 + 1.6, 0, 1, .2, 4.6, 11); b.box(wall, w / 2 - 1.6, 0, 1, .2, 4.6, 11); b.kind = null; if (low) { b.box(low, 0, 0, -3.98, w, 1.15, .06); b.box('#e0ab12', 0, 1.15, -3.97, w, .07, .06); } };
  const sofa = (b, x, z, c, w = 2.1) => { b.rbox(c, x, .12, z, w, .34, .86, .1, .05); b.rbox(c, x, .3, z - .42, w, .72, .24, .1, .06); for (const s of [-1, 1]) b.rbox(c, x + s * (w / 2 + .02), .12, z, .24, .56, .9, .1, .06); for (const s of [-1, 1]) b.rbox('#d8c9a4', x + s * (w / 4), .44, z + .04, w / 2 - .14, .1, .74, .1, .04); b.rbox('#e0ab12', x - w / 2 + .32, .56, z - .2, .4, .36, .14, .1, .05); };
  const lamp = (b, L, x, z, y = 3.2) => { b.add(S.cyl, '#22242a', x, y + .28, z, .025, 2, .025); b.add(S.cone, '#2b2e35', x, y, z, .62, .34, .62); L.add(HB, '#ffe9b8', x, y + .02, z, .22, .16, .22); };
  const plant = (b, x, z) => { b.add(S.cyl, '#8d6a52', x, 0, z, .46, .5, .46); for (let i = 0; i < 10; i++) b.add(HB, i % 2 ? '#3f6b33' : '#55803c', x + Math.cos(i * 2.4) * .24, .75 + i * .08, z + Math.sin(i * 2.4) * .24, .14, .7, .2, Math.sin(i) * .6, i * 2.4, .5); };
  const done = (g, b, L) => { g.add(mesh(b.geo())); if (L?.size) g.add(new T.Mesh(L.geo(), World.matGlow)); return g; };
  const wallSign = (g, t, x, y, z, w, bg, fg) => { const s = World.sign(t, w, bg, fg); s.rotation.set(0, 0, 0); s.position.set(x, y, z); g.add(s); };

  // ---------- база ----------
  let glass = null;
  function hub() {
    const g = new T.Group(), b = new Builder(1), L = new Builder(1); room(b, '#8f8a84', '#d9d0be', '#1f5f66');
    b.kind = K.paint; b.box('#e8b93a', 0, .002, 1.75, 12.8, .006, .1); b.kind = null;
    // окно на улицу и ворота
    glass = new T.Mesh(new T.PlaneGeometry(3.1, 1.9), new T.MeshBasicMaterial({ color: '#bcd8ea', toneMapped: false })); glass.position.set(4.35, 2.35, -3.96); g.add(glass);
    for (let i = 0; i < 3; i++) b.box('#6c7380', 2.85 + i * 1.5, 1.4, -3.92, .09, 1.95, .1); for (const y of [1.36, 3.28]) b.box('#6c7380', 4.35, y, -3.92, 3.2, .1, .12); b.box('#6c7380', 4.35, 2.3, -3.92, 3.1, .06, .08);
    // стеллаж с термосумками
    for (const x of [-4.7, -3.1, -1.5]) for (const z of [-3.85, -3.3]) b.box('#4a4f59', x, 0, z, .07, 2.7, .07); for (const y of [.35, 1.15, 1.95]) { b.kind = K.wood; b.box('#a98a66', -3.1, y, -3.57, 3.3, .06, .66); b.kind = null; }
    [[-4.4, .41], [-3.8, .41], [-2.6, .41], [-1.95, .41], [-4.3, 1.21], [-3.55, 1.21], [-2.7, 1.21], [-4.35, 2.01], [-2.3, 2.01], [-1.8, 2.01]].forEach(([x, y], i) => pack(b, x, y, -3.55, i % 3 * .08 - .08)); b.rbox('#b08a5c', -2.05, 1.21, -3.55, .5, .36, .44, .02, .01); b.rbox('#b08a5c', -3.2, 2.01, -3.55, .6, .3, .44, .02, .01);
    // карта города
    b.rbox('#6a4a30', .55, 1.42, -3.94, 2.1, 1.5, .06, .02, .01); b.box('#efe7d2', .55, 1.5, -3.9, 1.94, 1.34, .02); for (const x of [-.05, .55, 1.15]) b.box('#b9b2a4', x, 1.5, -3.885, .07, 1.34, .01); for (const y of [1.78, 2.12, 2.46]) b.box('#b9b2a4', .55, y, -3.884, 1.94, .05, .01); for (const [x, y, c] of [[.25, 1.95, '#c9352c'], [.9, 2.3, '#c9352c'], [-.2, 2.6, '#16897f'], [1.3, 1.62, '#e0ab12']]) b.add(HB, c, x, y, -3.86, .09, .09, .06); b.box('#7fae7a', .8, 1.86, -3.886, .3, .2, .01); b.box('#8fbcd2', .15, 2.52, -3.886, .22, .26, .01);
    wallSign(g, 'ДОСТАВКА', .55, 3.55, -3.93, 2.6);
    // диван, растение, коврик
    b.kind = K.leaf; b.rbox('#7a4038', -2.7, 0, .25, 2.9, .015, 2.0, .1, .004); b.kind = null; sofa(b, -2.7, -.55, '#2f6b66'); plant(b, -4.6, -1.5);
    // стойка диспетчера
    b.kind = K.wood; b.rbox('#a98a66', 4.1, 1.0, -1.9, 2.3, .07, .8, .05, .02); b.kind = null; b.box('#1f5f66', 4.1, 0, -1.85, 2.2, 1.0, .6); b.box('#e0ab12', 4.1, .5, -1.54, 2.2, .1, .02); b.rbox('#1c1e23', 4.55, 1.2, -1.95, .62, .4, .05, .02, .012, .25); b.box('#1c1e23', 4.55, 1.06, -1.98, .1, .16, .06); b.add(S.cyl, '#a3382f', 3.5, 1.07, -1.75, .1, .12, .1); b.rbox('#f2efe6', 3.95, 1.07, -1.8, .3, .03, .22, .02, .005, .2);
    // высокий столик и кофемашина
    b.add(S.cyl, '#3b3e46', 1.95, 0, .35, .5, .04, .5); b.add(S.cyl, '#6d7178', 1.95, 0, .35, .07, 1.04, .07); b.kind = K.wood; b.add(S.disc, '#a98a66', 1.95, 1.02, .35, .86, .05, .86); b.kind = null;
    b.rbox('#e4e0d6', 2.0, 0, -3.55, 1.0, .92, .62, .04, .02); b.rbox('#2b2e35', 1.8, .92, -3.6, .44, .52, .42, .05, .03); b.box('#c9352c', 1.8, 1.3, -3.38, .3, .06, .02); b.add(S.cyl, '#f4f1ea', 1.8, .93, -3.36, .09, .1, .09); for (let i = 0; i < 3; i++) b.add(S.cyl, '#f4f1ea', 2.2 + i * .1, .92, -3.6, .08, .1 + i * .04, .08);
    // велосипеды у стены, коробки
    for (const [x, t, r] of [[-5.75, 'city', .25], [-5.2, 'mtb', .3]]) { const v = bikeOf(t); v.position.set(x, 0, .5); v.rotation.y = r; g.add(v); }
    b.rbox('#b08a5c', -.95, 0, -3.45, .7, .5, .6, .02, .01, .1); b.rbox('#c19a68', -.9, .5, -3.45, .5, .38, .46, .02, .01, -.15); pack(b, -.25, 0, -3.5, .15, 1.1);
    for (const x of [-3.2, .55, 4.1]) lamp(b, L, x, -.6, 3.35); b.add(S.cyl, '#eeeae0', 2.35, 3.05, -3.98, .62, .06, .62, up); b.box('#222', 2.35, 3.06, -3.9, .025, .2, .02); b.add(S.box, '#222', 2.35, 3.06, -3.9, .025, .15, .02, 0, 0, -1.9);
    return done(g, b, L);
  }
  SETS.hub = { mk: hub, sun: ['#fff0d8', 3.0, [.45, 1, .8]], sky: 'old', bg: '#cfc7b8', env: 1.1 };
  // Свет в окне по времени дня: c от 0 до 1
  const SKY = [[0, '#c4e0f2', '#fff0d8', 3], [.5, '#bcd8ea', '#fff0d8', 3], [.72, '#f3b98a', '#ffd3a0', 2.9], [.86, '#6d6aa0', '#ffc890', 2.4], [1, '#26284e', '#ffbf80', 2.2]], ca = new T.Color(), cb = new T.Color();
  function daylight(c) { let i = 0; while (i < SKY.length - 2 && SKY[i + 1][0] < c) i++; const A = SKY[i], B = SKY[i + 1], k = Math.max(0, Math.min(1, (c - A[0]) / (B[0] - A[0]))); if (glass) glass.material.color.set(A[1]).lerp(cb.set(B[1]), k); light(ca.set(A[2]).lerp(cb.set(B[2]), k), mix(A[3], B[3], k)); }

  const phoneM = () => part(b => { b.rbox('#15161a', .05, -.44, 0, .02, .17, .085, .02, .006); b.box('#9fd4ff', .064, -.43, 0, .002, .145, .07); });
  const SPOT = { wait: [0, .75, -up + .3], eat: [1.3, .55, -.75], rest: [-2.7, .28, -up], box: [0, 0, 0], sweep: [.2, .9, -up], cat: [-1.05, .75, Math.PI + .5], call: [-.3, .9, -up - .35], talk: [.75, .7, .25] };
  // st() сообщает, чем занят Костя: { act, k (0..1), clock (0..1), news, fat, top, bike }
  Story.hub = st => {
    let portrait;
    return { set: 'hub', d: 1e9, off() { portrait?.dispose(); }, make(add) {
    const s0 = st(), a = RIDER(s0.fat, { pack: 0, ...Kostya.clothes(s0) }), n = ANYA({ pack: 0 }), m = actor({ hair: '#22222a', skin: '#c98f68', top: '#e0ab12', bot: '#2c3240', smile: 1, sleeve: 1 }), p = actor({ hair: '#8a5a2c', skin: '#e0b090', top: '#1f5f66', stripe: '#c9d1cf', bot: '#39414f', fat: .1 }), v = bikeOf(s0.bike), cat = World.beast('cat', World.rng(5));
    portrait = Kostya.preview(a,s0);
    n.root.visible = s0.anya; add(a.root, n.root, m.root, p.root, v, cat); m.at(4.0, 0, -2.65, -up); n.at(1.15, 0, -1.7, -up - .5); p.at(-1.35, 0, -2.75, -up + .5); v.position.set(3.35, 0, .55); v.rotation.y = -.65; cat.scale.setScalar(.42); cat.position.set(-1.6, 0, 1.0); cat.rotation.y = .6;
    const ph = phoneM(), ph2 = phoneM(), food = part(b => { b.rbox('#f2efe6', 1.95, 1.07, .35, .34, .02, .24, .04, .005); b.add(HB, '#c98a45', 1.95, 1.13, .35, .24, .1, .16); b.add(HB, '#5f8038', 1.95, 1.115, .35, .25, .03, .17); b.add(S.cyl, '#f4f1ea', 1.72, 1.07, .5, .09, .13, .09); b.add(S.cyl, '#7a4a2c', 1.72, 1.12, .5, .095, .05, .095); }), box = part(b => pack(b, .42, .02, 0, 0, .85)), bite = part(b => b.add(HB, '#c98a45', .04, -.42, 0, .12, .1, .12)), broom = part(b => { b.kind = K.wood; b.add(S.cyl, '#b08a5c', 0, 0, 0, .035, 1.45, .035); b.kind = null; b.box('#c9a03a', 0, -.1, 0, .12, .2, .42); });
    a.arms[1].k.add(ph, bite); n.arms[1].k.add(ph2); a.chest.add(box); add(food, broom); let x = SPOT.wait[0], z = SPOT.wait[1], ry = SPOT.wait[2], cx = 0, wt = 0, sat = 0;
    return (t, k, dt = .016) => {
      const s = st(), act = s.act || 'wait'; n.root.visible = s.anya; let S0 = SPOT[act] || SPOT.wait; daylight(s.clock);
      portrait.mood(act,s,t);
      if (act == 'box') { const q = (s.k * 4) % 2, there = q < 1; S0 = there ? [-1.4, -2.2, up] : [2.6, -.9, 0]; }
      const dx = S0[0] - x, dz = S0[1] - z, D = Math.hypot(dx, dz), going = D > .06; let want = S0[2];
      if (going) { const q = Math.min(D, dt * (act == 'box' ? 2.1 : 2.4)); x += dx / D * q; z += dz / D * q; want = Math.atan2(-dz, dx); wt += dt * 8; }
      let e = want - ry; e = Math.atan2(Math.sin(e), Math.cos(e)); ry += e * Math.min(1, dt * 9); a.at(x, 0, z, ry);
      ph.visible = !going && (act == 'call' || act == 'wait' && s.news > 0); food.visible = act == 'eat'; bite.visible = act == 'eat' && !going; broom.visible = act == 'sweep' && !going; box.visible = act == 'box'; sat += ((act == 'rest' && !going ? 1 : 0) - sat) * Math.min(1, dt * 6);
      const br = Math.sin(t * 1.7) * .012;
      if (going) { a.walk(wt, .8); a.pose({ arm: act == 'box' ? [.75, .75] : [Math.sin(wt) * -.45, Math.sin(wt) * .45], elbow: act == 'box' ? [.9, .9] : [.3, .3], out: [.04, .04], head: [0, .05], lean: .05 }); }
      else if (act == 'rest') { sit(a); a.pose({ arm: [.3, .35], elbow: [.35, .3], out: [.45, .4], lean: -.16 + br, head: [Math.sin(t * .4) * .25, -.05] }); a.hip.position.y = mix(.96, .68, sat); }
      else if (act == 'eat') { const q = ease(Math.sin(t * 2.1) * 1.4 + .3); a.pose({ y: .96, leg: [0, 0], knee: [0, 0], arm: [.7, mix(.75, 1.0, q)], elbow: [.7, mix(.7, 1.9, q)], out: [0, -.1 * q], lean: .05, head: [0, .12] }); }
      else if (act == 'sweep') { const q = Math.sin(t * 3); a.pose({ y: .96, leg: [.08, -.08], knee: [0, 0], arm: [.75 + q * .12, .95 + q * .12], elbow: [.6, .35], out: [-.15, -.2], lean: .16, head: [0, .4] }); broom.position.set(x + q * .22, .1, z + .72); broom.rotation.set(-.38, 0, q * .2); }
      else if (act == 'cat') { a.pose({ y: .52, leg: [1.5, .5], knee: [-1.9, -2.0], arm: [.9 + Math.sin(t * 3) * .1, .4], elbow: [.2, .5], lean: .35, head: [0, .35] }); }
      else if (act == 'call') a.pose({ y: .96, leg: [.04, -.04], knee: [0, 0], arm: [.1, 1.0], elbow: [.3, 2.35], out: [.05, .3], lean: br, head: [Math.sin(t * .7) * .2, Math.sin(t * 2.3) * .04] });
      else if (act == 'talk') a.pose({ y: .96, leg: [.04, -.04], knee: [0, 0], arm: [.2, .7 + Math.sin(t * 2.2) * .2], elbow: [.4, .9 + Math.sin(t * 3.1) * .25], out: [.05, .1], lean: br, head: [0, Math.sin(t * 2) * .05] });
      else { const q = s.news > 0 ? 1 : 0; a.pose({ y: .96 + br * .4, leg: [.05, -.05], knee: [0, 0], arm: [.06, mix(.06, .8, q)], elbow: [.2, mix(.2, 1.25, q)], out: [.06, -.06 * q], lean: br, head: [q ? 0 : Math.sin(t * .5) * .4, q ? .32 : Math.sin(t * .9) * .03] }); }
      n.pose({ arm: [.1, .8], elbow: [.3, 1.3], out: [0, -.05], lean: Math.sin(t * 1.4) * .012, head: act == 'talk' ? [.9, .02] : [Math.sin(t * .35) > .5 ? .5 : 0, .3] }); n.root.rotation.y = act == 'talk' ? -up - .2 : -up - .5; n.tail.rotation.z = Math.sin(t * 1.4) * .05; ph2.visible = act != 'talk';
      m.pose({ arm: [.75, .75], elbow: [.8 + Math.sin(t * 9) * .04, .8 + Math.cos(t * 8) * .04], lean: .08, head: [Math.sin(t * .3) * .3, .15] }); p.pose({ arm: [.6, .6 + Math.sin(t * 1.3) * .3], elbow: [.9, .8], lean: .04, head: [Math.sin(t * .6) * .4, .1] }); cat.userData.pose(t * 2, .05);
      const por = innerWidth < innerHeight; cx += (x - cx) * Math.min(1, dt * 2.2); const X = por ? cx : cx * .35 + .15;
      return [[X * .8 + Math.sin(t * .13) * .15, por ? 2.35 : 2.15, por ? 8.4 : 7.2], [X, por ? .62 : 1.12, -.6], por ? 31 : 30];
    };
    } };
  };

})();
