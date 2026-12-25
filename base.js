// Реалистичная база: комната посчитана заранее при разном свете, внутри неё ходят живые люди.
const Base = (() => {
  const { T, up, ease, mix, SETS, light } = Story.kit, RAW = {}, TX = {}, PI = Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), pick = a => a[Math.floor(Math.random() * a.length)];
  const EYE = [.15, 2.2, 7.8], PITCH = -9.5 * PI / 180, TANH = Math.tan(37.5 * PI / 180), TANV = TANH * 1220 / 2880, DEG = 180 / PI;
  let state = 0, bg = null, quad, ENV = null, G = null, last = null;

  // ---------- загрузка: файлы тянем в фоне, пока игрок в меню ----------
  const FILES = typeof LAZY == 'object' ? LAZY : {}, script = n => new Promise((ok, no) => { const s = document.createElement('script'); s.src = FILES[n] || `base-${n}.js`; s.onload = ok; s.onerror = () => no(new Error('Не загрузился файл ' + n)); document.head.append(s); });
  const add = o => { for (const k in o) if (k == 'folk') for (const n in o.folk) o.folk[n].parts ? People.load(n, o.folk[n]) : People.D[n] = o.folk[n]; else RAW[k] = o[k]; };
  async function tex(n, col, mip = 1) {
    if (TX[n]) return TX[n]; const im = new Image(); im.src = RAW[n]; await (im.decode ? im.decode() : new Promise(r => im.onload = r)); RAW[n] = null; const t = TX[n] = new T.Texture(im); if (col) t.colorSpace = T.SRGBColorSpace; if (!mip) { t.generateMipmaps = false; t.minFilter = T.LinearFilter; } else t.anisotropy = 4; t.needsUpdate = true; return t;
  }
  async function load() {
    if (state) return; state = 1;
    try {
      await Promise.all(['room', 'folk', 'wear'].map(script)); for (const k of Object.keys(RAW)) { await tex(k, /^(room[ASL]|probe|skin|hair|brow|lash|eyes)/.test(k), !/^(roomZ|probe)/.test(k)); Story.kit.ren.initTexture(TX[k]); await new Promise(r => setTimeout(r, 30)); }
      state = 2; if (last && Story.on && Story.kit.set == 'hub') Story.live(hub(last)); // база уже открыта: меняем её на готовую
    } catch (e) { state = 3; console.warn(e.message); setTimeout(() => { state = 0; }, 20000); }
  }
  const bikes = {}, bike = k => { if (bikes[k]) return TX['bike_' + k]; bikes[k] = 1; script(k).then(() => tex('bike_' + k, 1)).then(t => Story.kit.ren.initTexture(t)).catch(() => { setTimeout(() => { bikes[k] = 0; }, 15000); }); };

  // ---------- комната: дневной свет, солнце и лампы смешиваются по часам ----------
  const R0 = new T.Matrix4().makeRotationX(PITCH), R0i = R0.clone().invert(), BP = [3.35, .5, .55], BN = [-Math.sin(.65), 0, Math.cos(.65)];
  const DAY = [ // часы смены, небо, солнце, лампы, прямой свет на людей и его сила
    [0, [.9, .96, 1.06], [.8, .74, .7], .25, '#fff4e4', 1.0], [.5, [1, 1, 1], [.9, .9, .9], .2, '#fff6ea', 1.1], [.66, [.92, .82, .72], [1.0, .68, .4], .32, '#ffdcb0', 1.1],
    [.78, [.36, .32, .42], [.3, .15, .07], .58, '#ffcf96', 1.2], [.88, [.075, .08, .17], [.01, .005, 0], .74, '#ffc88c', 1.3], [1, [.025, .03, .065], [0, 0, 0], .8, '#ffc588', 1.3]
  ];
  const cA = new T.Color(), cS = new T.Color(), cL = new T.Color(), c1 = new T.Color(), c2 = new T.Color();
  function clockLight(c) { let i = 0; while (i < DAY.length - 2 && DAY[i + 1][0] < c) i++; const a = DAY[i], b = DAY[i + 1], k = clamp((c - a[0]) / (b[0] - a[0]), 0, 1); cA.setRGB(...a[1]).lerp(c1.setRGB(...b[1]), k); cS.setRGB(...a[2]).lerp(c1.setRGB(...b[2]), k); cL.setScalar(mix(a[3], b[3], k)); light(c1.set(a[4]).lerp(c2.set(b[4]), k), mix(a[5], b[5], k)); }
  const DEC = 'vec3 dec(vec3 c){return c/max(vec3(1.004)-c,vec3(.004));}';
  function backdrop() {
    const u = { tA: { value: TX.roomA }, tS: { value: TX.roomS }, tL: { value: TX.roomL }, tZ: { value: TX.roomZ }, tB: { value: null }, uB: { value: new T.Vector4(.6521, .2357, .9699, .5661) }, uK: { value: 0 }, uA: { value: cA }, uS: { value: cS }, uL: { value: cL }, uR: { value: new T.Matrix3() }, uF: { value: new T.Vector2() }, uT: { value: new T.Vector2(TANH, TANV) }, uN: { value: new T.Vector2() }, uP0: { value: new T.Vector3(...BP).sub(new T.Vector3(...EYE)).applyMatrix4(R0i) }, uBN: { value: new T.Vector3(...BN).applyMatrix4(R0i) } };
    const m = new T.ShaderMaterial({ uniforms: u, depthFunc: T.AlwaysDepth, toneMapped: false, blending: T.NoBlending,
      vertexShader: 'varying vec3 vC;uniform mat3 uR;uniform vec2 uF;void main(){vC=uR*vec3(position.xy*uF,-1.);gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec3 vC;uniform sampler2D tA,tS,tL,tZ,tB;uniform vec4 uB;uniform vec3 uA,uS,uL,uP0,uBN;uniform vec2 uT,uN;uniform float uK;${DEC}
      void main(){vec2 p=vC.xy/-vC.z/uT*.5+.5;float k=1.;if(p.y<0.){k=1./(1.-p.y*5.);p.y=-p.y;}else if(p.y>1.){k=exp((1.-p.y)*22.);p.y=2.-p.y;}p=clamp(p,.001,.999); // за краем снимка пол и потолок уходят в тень
        vec3 c=dec(texture2D(tA,p).rgb)*uA+dec(texture2D(tS,p).rgb)*uS+dec(texture2D(tL,p).rgb)*uL;float z=texture2D(tZ,p).g*255.,t=z>254.5?1e3:3.*exp(z/254.*2.120264)/-vC.z*1.004+.02;
        vec2 q=(p-uB.xy)/(uB.zw-uB.xy),w=clamp(q,.004,.996);float f=smoothstep(0.,.04,min(min(q.x,1.-q.x),min(q.y,1.-q.y)))*uK;w.y*=.25;
        vec3 b=dec(texture2D(tB,w+vec2(0.,.75)).rgb)*uA+dec(texture2D(tB,w+vec2(0.,.5)).rgb)*uS+dec(texture2D(tB,w+vec2(0.,.25)).rgb)*uL;float a=texture2D(tB,w).g*f;c=mix(c,b,f);
        if(a>.5)t=min(t,dot(uP0,uBN)/dot(vC,uBN));
        gl_FragColor=vec4(c*k,0.);gl_FragDepth=clamp(uN.y*(t-uN.x)/(t*(uN.y-uN.x)),0.,1.);}` });
    const q = new T.Mesh(new T.PlaneGeometry(2, 2), m); q.frustumCulled = false; q.renderOrder = -10; q.userData.u = u; return q;
  }
  // Свет для людей: круговой снимок комнаты, пересчитываем, когда часы заметно сдвинулись
  let probe = null;
  function envLight(c) {
    const r = Story.kit.ren; if (!probe) { const u = { tP: { value: TX.probe }, uA: { value: cA }, uS: { value: cS }, uL: { value: cL } }; probe = { u, rt: new T.WebGLRenderTarget(256, 128, { type: T.HalfFloatType, depthBuffer: false }), sc: new T.Scene(), cam: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), pm: new T.PMREMGenerator(r), at: -1 }; probe.rt.texture.mapping = T.EquirectangularReflectionMapping; const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: u, toneMapped: false, depthTest: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v;uniform sampler2D tP;uniform vec3 uA,uS,uL;${DEC}void main(){vec2 p=vec2(v.x,clamp(v.y,.01,.99)/3.);gl_FragColor=vec4(min(dec(texture2D(tP,p+vec2(0.,.66667)).rgb)*uA+dec(texture2D(tP,p+vec2(0.,.33333)).rgb)*uS+dec(texture2D(tP,p).rgb)*uL,vec3(12.)),1.);}` })); m.frustumCulled = false; probe.sc.add(m); }
    if (Math.abs(c - probe.at) < .03) return; probe.at = c; const old = r.getRenderTarget(); r.setRenderTarget(probe.rt); r.render(probe.sc, probe.cam); r.setRenderTarget(old); const e = probe.pm.fromEquirectangular(probe.rt.texture); ENV?.dispose(); ENV = e; Story.kit.sc.environment = e.texture;
  }

  // ---------- люди ----------
  const UP = new T.Vector3(0, 1, 0), DEF = { y: 0, dx: 0, leg: [0, 0], knee: [0, 0], foot: [0, 0], arm: [0, 0], elbow: [0, 0], out: [0, 0], twist: [0, 0], hand: [0, 0], roll: [0, 0], grip: [0, 0], lean: 0, bend: 0, side: 0, turn: 0, head: [0, 0], shrug: 0, splay: [0, 0] };
  const pmat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .55 }), tint = c => { const m = pmat.clone(); m.color.set(c); return m; }, txf = n => TX[n];
  const prop = (n, m = pmat) => { const o = new T.Mesh(People.prop(n), m); o.castShadow = o.receiveShadow = true; return o; };
  let blobT; const blob = () => { if (!blobT) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.45, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); blobT = new T.CanvasTexture(c); } const m = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false, opacity: .42 })); m.renderOrder = -4; return m; };
  function person(name, o, fat = 0) {
    const p = People.make(name, People.mats(name, txf, o), fat), sh = blob(); sh.scale.set(.75, 1, .85); sh.position.y = .012; p.root.add(sh); return Object.assign(p, { now: structuredClone(DEF), wt: Math.random() * 6, sp: 0, x: 0, z: 0, ry: 0, sh, seed: Math.random() * 100 });
  }
  const drop = p => { p.root.removeFromParent(); p.free(); for (const m of Object.values(p.parts)) m.material.dispose(); p.sh.material.dispose(); };
  function to(p, q, dt, k = 7) { const e = 1 - Math.exp(-dt * k), n = p.now; for (const f in DEF) { const v = q[f] ?? DEF[f]; if (v.length) for (let i = 0; i < 2; i++) n[f][i] += (v[i] - n[f][i]) * e; else if (f == 'y') n.y = v; else n[f] += (v - n[f]) * e; } if (q.y || p.low) { const a = p.low ??= 0; p.low = clamp(a + (q.y ? dt : -dt) * 2.2, 0, 1); const s = ease(p.low); if (q.y) p.yy = q.y; n.y = 0; p.pose(n); const h = p.B.hips.position; h.y = mix(h.y, p.hy * p.yy, s); } else p.pose(n);
    p.ikw ??= [0, 0]; p.iko ??= [null, null]; for (let i = 0; i < 2; i++) { const g = q.ik?.[i]; if (g) { const o = p.iko[i]; p.iko[i] = o && p.ikw[i] > .02 ? { t: lerp3(o.t, g.t, e * 1.6 > 1 ? 1 : e * 1.6), f: lerp3(o.f, g.f, e), n: lerp3(o.n, g.n, e), p: g.p } : { ...g }; } p.ikw[i] = clamp(p.ikw[i] + (g ? dt : -dt) * 3.2, 0, 1); if (p.iko[i] && p.ikw[i] > 0) p.late = 1; }
  }
  // вызываем, когда человек уже поставлен на место
  function hands(p) { if (!p.late) return; p.late = 0; const k = p.top / 1.785; for (let i = 0; i < 2; i++) if (p.iko[i] && p.ikw[i] > 0) { const o = p.iko[i]; p.reach(i, { ...o, t: [o.t[0], o.t[1] * (p.low > .5 ? 1 : k), o.t[2]] }, ease(p.ikw[i])); } }
  const flat = (leg, knee) => [0, 1].map(i => .5 * (leg[i] + knee[i])); // стопа параллельна полу
  const turn = (p, a, dt, k = 8) => { const e = a - p.ry; p.ry += Math.atan2(Math.sin(e), Math.cos(e)) * Math.min(1, dt * k); };
  // Шаг: нога выносится вперёд согнутой, руки идут навстречу
  function gait(p, dt, carry) {
    p.wt += p.sp * 4.0 * dt; const s = clamp(p.sp / 1.25, 0, 1.15), L = .4 * s, leg = [], knee = [], foot = []; for (let i = 0; i < 2; i++) { const q = p.wt + i * PI, sw = Math.max(0, Math.cos(q - .3)); leg[i] = L * Math.sin(q) + .05 * s + .16 * s * sw; knee[i] = -(.07 + .9 * s * Math.pow(sw, 1.5)); foot[i] = .5 * (leg[i] + knee[i]) - .22 * s * Math.max(0, Math.sin(q)) + .3 * s * Math.max(0, -Math.sin(q)) * (1 - sw); }
    const a = Math.sin(p.wt) * .42 * s; return { leg, knee, foot, ...(carry ? { ik: CARRY.ik } : {}), arm: [-a, a], elbow: [.28 + Math.max(0, -a) * .5, .28 + Math.max(0, a) * .5], out: [.05, .05], grip: carry ? [.4, .4] : [.25, .25], lean: carry ? -.03 : .05, turn: a * .35, side: Math.sin(p.wt) * .03 * s, head: [0, .04] };
  }
  // Идёт к точке; true, когда дошёл
  function walk(p, x, z, dt, v = 1.25) { const dx = x - p.x, dz = z - p.z, D = Math.hypot(dx, dz); if (D < .04) { p.sp = 0; return true; } p.sp += (Math.min(v, .35 + D * 2.2) - p.sp) * Math.min(1, dt * 6); const q = Math.min(D, p.sp * dt); p.x += dx / D * q; p.z += dz / D * q; turn(p, Math.atan2(-dz, dx), dt, 9); return false; }
  const idle = (t, s = 0) => { const w = Math.sin(t * .31 + s), b = Math.sin(t * 1.6 + s) * .008; return { leg: [.03 + w * .03, .03 - w * .03], knee: [-.06 - Math.max(0, w) * .12, -.06 - Math.max(0, -w) * .12], side: w * .035, lean: b, bend: b, arm: [.02, .04], elbow: [.22, .25], out: [.05, .05], grip: [.3, .3], splay: [.12, .14], head: [Math.sin(t * .37 + s * 2) * .35, Math.sin(t * .8 + s) * .04] }; };
  const plus = (a, b) => { const o = Object.assign(a, b); if (b.leg && !b.foot) o.foot = flat(o.leg, o.knee); return o; };

  // ---------- кто чем занят. Точки в комнате: x, z, куда смотреть ----------
  const SPOT = { wait: [-.05, .85, -up + .25], eat: [1.9, -.24, -up], rest: [-2.55, .2, -up], sweep: [.35, .6, -up - .3], cat: [-.7, 1.2, PI - .1], call: [-.25, .95, -up - .3], talk: [.3, -1.5, -.2], fix: [3.33, -.24, PI + .62] };
  const DOOR = [-1.23, -4.0], IN = [-1.2, -3.0], AISLE = -2.62;
  const keyOf = s => JSON.stringify([s.top, s.look?.legs, s.look?.feet, s.look?.short, Math.round(s.fat * 10), Math.round((s.str || 0) * 5)]); // когда фигуру пора пересобрать
  function kostya(s) {
    const o = s.look || {}, c = o.kit?.top == 't4' ? { rough: .45 } : {}, p = person('m1', { top: s.top, legs: o.legs || '#262a33', feet: o.feet || '#d5d3cc', short: o.short, trim: '#e0ab12', ...c }, s.fat * 1.5); p.key = keyOf(s); if (s.str) People.bulk('m1', p, s.str);
    const R = p.palm(1), L = p.palm(0); p.hold = {}; const put = (k, n, pos, rot, par = R, sc = 1) => { const m = p.hold[k] = prop(n); m.position.set(...pos); m.rotation.set(...rot); m.scale.setScalar(sc); m.visible = false; par.add(m); return m; };
    put('phone', 'phone', [.0, -.05, .012], [0, PI, 0]); put('bun', 'bun', [.02, .03, .04], [PI / 2, 0, 0]); put('wrench', 'wrench', [0, 0, .02], [0, 0, -PI / 2]); const b = p.hold.box = prop('bag'); b.visible = false; p.root.add(b); b.scale.setScalar(.82); b.rotation.y = up; b.position.set(.42, .84, 0); return p;
  }
  // Руки, которые что-то держат, заданы точками: t ладонь, f пальцы, n куда смотрит ладонь. x вперёд, y вверх, z вправо
  const H = (t, f, n, p) => ({ t, f, n, p }), lerp3 = (a, b, k) => a.map((v, i) => mix(v, b[i], k)), LOOK = H([.33, 1.2, .1], [.85, .5, -.25], [-.5, .85, -.05]);
  const stick = w => { const a = [.13, 1.3, .1], b = [.66, .22, .16 + w * .3]; return { a, b, at: k => lerp3(a, b, k) }; };
  function act(p, k, t, dt, s) { // поза на месте
    const q = idle(t, p.seed), br = Math.sin(t * 1.6) * .01;
    if (k == 'rest') return { y: .56, dx: -.02, leg: [1.42, 1.5], knee: [-1.3, -1.42], foot: [.06, .04], splay: [.22, .3], lean: -.2 + br, bend: .12, arm: [.5, .42], elbow: [.62, .5], out: [.3, .26], grip: [.35, .35], head: [Math.sin(t * .4) * .3, .02] };
    if (k == 'eat') { const b = ease(Math.sin(t * 1.9) * 1.5 + .35); return plus(q, { ik: [H([.36, 1.09, -.17], [1, -.1, .35], [0, -1, 0]), H(lerp3([.4, 1.2, .12], [.15, 1.545, .05], b), lerp3([.8, .3, -.6], [.05, .75, -.7], b), lerp3([-.3, .6, -.5], [-1, .1, -.2], b))], grip: [.25, .8], lean: mix(.1, .05, b), head: [0, mix(.24, .1, b)] }); }
    if (k == 'sweep') { const w = Math.sin(t * 2.6), S = stick(w); return plus(q, { leg: [.16, -.1], knee: [-.12, -.1], foot: [.02, -.1], ik: [H(S.at(.42), [.9, -.1, .4], [.1, -.35, 1]), H(S.at(.05), [.8, .1, -.6], [.2, -.3, -1])], grip: [1.25, 1.25], lean: .12, bend: .14, turn: w * .12, head: [-w * .12, .36] }); }
    if (k == 'cat') { const w = Math.sin(t * 2.2); return { leg: [1.5, .1], knee: [-1.65, -1.6], foot: [0, .25], splay: [.2, .1], lean: .6, bend: .28, arm: [.6, .9], elbow: [.7, .3], out: [.05, 0], ik: [H([.3, .56, -.14], [.9, -.3, .3], [0, -1, .1]), H([.68 + w * .07, .29 - w * .02, .02], [.95, -.25, -.15], [-.15, -1, 0])], grip: [.35, .3], head: [0, .22] }; }
    if (k == 'fix') { const w = Math.sin(t * 5) * (Math.sin(t * .7) > -.4 ? 1 : 0); return { leg: [1.5, .05], knee: [-1.62, -1.55], foot: [0, .25], splay: [.2, .1], lean: .3, bend: .25, arm: [.9, .85], elbow: [.6, .7], ik: [H([.46, .66, -.2], [.9, 0, .4], [.2, -.6, .8]), H([.5, .43 + w * .035, .06 + w * .03], [.95, -.1 + w * .2, -.2], [-.1, .2, -1])], grip: [1.0, 1.25], turn: w * .03, head: [.05, .3] }; }
    if (k == 'call') return plus(q, { ik: [null, H([.035, 1.595, .115], [.1, .95, -.12], [.05, .1, -1], [-.1, -1, .9])], grip: [.3, .75], head: [Math.sin(t * .6) * .22 - .06, Math.sin(t * 2.1) * .04], side: .02 });
    if (k == 'talk') return plus(q, { arm: [.18 + Math.sin(t * 1.3) * .08, .42 + Math.sin(t * 2.1) * .16], elbow: [.6 + Math.sin(t * 1.7) * .2, 1.0 + Math.sin(t * 2.7) * .28], roll: [.2, .5], head: [Math.sin(t * .5) * .08, Math.sin(t * 1.9) * .06] });
    if (k == 'box') return plus(q, { ...CARRY, head: [0, .2] });
    if (k == 'phone' || s?.news > 0) return plus(q, { ik: [null, LOOK], grip: [.3, .75], head: [-.1, .4] });
    if (k == 'type') return plus(q, { ik: [H([.37 + Math.sin(t * 7) * .008, 1.12 + Math.max(0, Math.sin(t * 9)) * .012, -.13], [.95, -.2, .3], [0, -1, 0]), H([.37, 1.12 + Math.max(0, Math.cos(t * 8)) * .012, .13], [.95, -.2, -.3], [0, -1, 0])], grip: [.35 + Math.sin(t * 11) * .1, .35 + Math.cos(t * 10) * .1], lean: .08, head: [.12, .22] });
    if (k == 'reach') { const w = ease(Math.sin(t * 1.1 + p.seed) * 1.6 + .5), h = p.goal?.k == 'coffee' ? 1.12 : 1.5; return plus(q, { ik: [H([mix(.3, .46, w), mix(1.15, h, w), -.17], [1, .1, .1], [0, -.3, 1]), H([mix(.3, .48, w), mix(1.12, h + .03, w), .17], [1, .1, -.1], [0, -.3, -1])], grip: [.5, .5], head: [0, mix(.15, 1.45 - h, w) * .6] }); }
    if (k == 'drink') { const b = ease(Math.sin(t * .9 + p.seed) * 2 - .6); return plus(q, { ik: [null, H(lerp3([.28, 1.14, .16], [.17, 1.53, .06], b), lerp3([.75, .2, -.7], [.3, .35, -.9], b), [-.7, 0, -.6])], grip: [.3, 1.0], head: [Math.sin(t * .4 + p.seed) * .3 * (1 - b), mix(.05, -.1, b)] }); }
    if (k == 'look') return plus(q, { arm: [.02, .95 + Math.sin(t * .8) * .25], elbow: [.25, .75], grip: [.3, .7], head: [Math.sin(t * .7) * .25, -.1] });
    return q;
  }
  const CARRY = { ik: [H([.4, 1.02, -.2], [1, .05, .1], [0, -.45, 1]), H([.4, 1.02, .2], [1, .05, -.1], [0, -.45, -1])], grip: [.35, .35], lean: -.04 };
  // Другие курьеры: заходят с улицы, берут сумку, пьют кофе, говорят с диспетчером и уезжают
  const WEARS = [['#1f5f66', '#262a33', '#2c2c30'], ['#e0ab12', '#2c3240', '#c9c6be'], ['#7a2f35', '#3b5a86', '#d5d3cc'], ['#2c5fa3', '#22252c', '#e4572e'], ['#4c5b3a', '#4a4038', '#3a2c20'], ['#d9d6cc', '#2b3550', '#26282e']], HAIR = ['#ffffff', '#c9a07a', '#8d8d95', '#e8c08a'], HELM = ['#e9e6dc', '#c9352c', '#23262d', '#e0ab12', '#2f7d4f'];
  const GOALS = { shelf: [[-3.45, -2.78, up, 'reach'], [-2.95, -2.78, up, 'reach']], desk: [[2.62, -1.78, .12, 'talk']], coffee: [[2.05, -3.0, up, 'reach'], [2.62, -2.8, -up - .3, 'drink']], board: [[.75, -3.1, up, 'look']], water: [[-.35, -3.0, up, 'drink']] };
  function road(p, n) { // сумка за спиной и шлем
    p.bag = prop('bag'); p.bag.scale.setScalar(.8); p.B.chest.add(p.bag); p.bag.position.copy(p.at0('chest')).negate().add(new T.Vector3(0, p.hy * 1.0, -.27)); p.helm = prop('helmet', tint('#fff')); p.B.head.add(p.helm); p.helm.scale.setScalar(n == 'm1' ? 1.18 : 1.12); p.helm.position.copy(p.at0('head')).negate().add(new T.Vector3(0, p.top - .09, n == 'm1' ? .02 : .012));
  }
  function move(p, dt, all) { // идёт по p.path и обходит других; true, когда дошёл
    const g = p.path[0]; let v = 1.2 + (p.seed % 1) * .25; const fx = Math.cos(p.ry), fz = -Math.sin(p.ry); for (const o of all) if (o != p && o.root.visible) { const dx = o.x - p.x, dz = o.z - p.z, D = Math.hypot(dx, dz); if (D < .95 && D > .01 && dx * fx + dz * fz > D * .5) { const s = dx * -fz + dz * fx > 0 ? -1 : 1; if (D < .6) v *= .35; p.x += -fz * s * dt * .45; p.z += fx * s * dt * .45; } }
    const end = walk(p, g[0], g[1], dt, v) && (p.path.shift(), !p.path.length); to(p, gait(p, dt), dt, 14); return end;
  }
  const way = p => [[p.x + (DOOR[0] - p.x) * .3, AISLE], IN, [DOOR[0], -3.6], [DOOR[0], -4.7], [-2.6, -6.4]], atDoor = p => Math.abs(p.z + 4) < 1.1 && Math.abs(p.x - DOOR[0]) < 1; // дорога на улицу
  const NOOK = [1.3, -1.5, -up - .55]; // где Аня ждёт заказ
  function friend(p, on) { // Аня приходит с улицы и уезжает на заказы
    road(p, 'f1'); p.helm.material.color.set('#f4efe2'); const gear = v => { p.bag.visible = p.helm.visible = v; }; gear(false); [p.x, p.z, p.ry] = NOOK; p.st = on ? 'on' : null; p.root.visible = on;
    return (want, t, dt, all, chat, phone) => {
      if (want && !p.st) { p.x = -1.9; p.z = -6.6; p.ry = -up * .6; p.st = 'in'; p.path = [[DOOR[0] + .05, -4.6], [DOOR[0] + .05, -3.6], IN, [.5, AISLE], [NOOK[0], NOOK[1]]]; p.root.visible = true; gear(true); }
      else if (!want && p.st == 'on') { p.st = 'out'; p.path = way(p); gear(true); }
      if (!p.st) return false; phone.visible = p.st == 'on' && !chat;
      if (p.st == 'on') { turn(p, chat ? PI + .25 : NOOK[2], dt, 5); to(p, chat ? plus(act(p, 'talk', t + 7, dt), { head: [.05, .05] }) : act(p, 'phone', t, dt), dt, 6); }
      else if (move(p, dt, all)) { if (p.st == 'in') { p.st = 'on'; p.sp = 0; gear(false); } else { p.st = null; p.root.visible = false; } }
      p.at(p.x, 0, p.z, p.ry); hands(p); return p.st != 'on' && atDoor(p);
    };
  }
  function visitors(folk) { // три человека по очереди переодеваются, чтобы не создавать новых на ходу
    let next = 1.5, used = {}; const V = ['m1', 'f1', 'm2'].map((n, i) => { const p = person(n, { top: '#fff', legs: '#fff' }, 0), h = p.palm(1); p.cup = prop('cup'); p.cup.position.set(.01, -.02, .045); p.cup.rotation.set(0, 0, -up); h.add(p.cup); road(p, n); p.root.visible = false; p.st = null; return p; });
    const free = k => { const L = GOALS[k].filter((_, i) => !used[k + i]); if (!L.length) return null; const g = pick(L), i = GOALS[k].indexOf(g); used[k + i] = 1; return { g, id: k + i, k }; };
    function come(p) {
      const w = pick(WEARS), u = p.parts.suit.material.userData.u; u.uTop.value.set(w[0]); u.uLegs.value.set(w[1]); u.uTrim.value.set(pick(['#e0ab12', '#f4efe2', '#241d3d'])); p.parts.shoes.material.color.set(w[2]); p.parts.hair.material.color.set(pick(HAIR)); p.helm.material.color.set(pick(HELM)); p.helm.visible = Math.random() < .65; p.bag.visible = Math.random() < .5; p.cup.visible = false;
      p.x = -1.9; p.z = -6.6; p.ry = -up * .6; p.root.visible = true; p.st = 'in'; p.path = [[DOOR[0] + .05, -4.6], [DOOR[0] + .05, -3.6], IN]; p.todo = pick([['shelf', 'desk'], ['shelf', 'coffee'], ['desk', 'shelf'], ['coffee', 'board'], ['shelf', 'board'], ['water', 'shelf'], ['board', 'desk']]).slice(); p.n = 0;
    }
    function step(p, t, dt, all) {
      if (p.st == 'in' || p.st == 'out' || p.st == 'to') {
        if (move(p, dt, all)) { if (p.st == 'out') { p.st = null; p.root.visible = false; } else if (p.st == 'to') { p.st = 'do'; p.t = 0; p.dur = 3.5 + Math.random() * 4; } else plan(p); } return;
      }
      if (p.st == 'do') { const [, , ry, k] = p.goal.g; p.sp = 0; p.t += dt; turn(p, ry, dt, 6); p.cup.visible = k == 'drink' && p.t > .3; to(p, act(p, k, t, dt), dt, 6); if (k == 'reach' && p.goal.k == 'shelf' && p.t > p.dur * .6 && !p.took) { p.took = 1; p.bag.visible = !p.bag.visible; } if (p.t > p.dur) { used[p.goal.id] = 0; p.took = 0; p.cup.visible = false; plan(p); } }
    }
    function plan(p) { let g = null; while (p.todo.length && !(g = free(p.todo.shift()))); if (g) { p.goal = g; p.st = 'to'; p.path = [[p.x + (g.g[0] - p.x) * .15, AISLE], [g.g[0], g.k == 'desk' ? -2.2 : AISLE], [g.g[0], g.g[1]]]; if (Math.abs(p.x - g.g[0]) < .4) p.path.shift(); } else { p.st = 'out'; p.path = way(p); } }
    return { V, tick(t, dt, all, clock) { if ((next -= dt) <= 0) { const p = V.filter(x => !x.st); if (p.length > (all.length > 5 ? 1 : 0) && clock < .985) come(pick(p)); next = 5 + Math.random() * 8; } for (const p of V) if (p.st) step(p, t, dt, all); return V.some(p => p.st && atDoor(p)); } };
  }

  // ---------- сцена ----------
  SETS.base = { mode: 10, mk() { const g = new T.Group(); g.add(quad ||= backdrop()); return g; }, sun: ['#fff6ea', 1, [-.22, 1, .42]], sky: null, bg: '#000', env: 1 };
  function hub(st) {
    last = st; const s0 = st(); if (state != 2) { load(); return Story.hubOld(st); } bike(s0.bike);
    return { set: 'base', d: 1e9, off() { quad.parent?.remove(quad); G.all.forEach(drop); G = null; Story.kit.sc.environment = null; if (probe) probe.at = -1; }, make(add) {
      const kit = Story.kit, add1 = p => { add(p.root); return p; }; let K = add1(kostya(s0)); const disp = add1(person('m2', { top: '#e0ab12', legs: '#2c3240', feet: '#26282e', logo: '#241d3d' })), anya = add1(person('f1', { top: '#c2452f', legs: '#3b5a86', feet: '#d5d3cc', trim: '#f4efe2', hair: '#d9a98a' }));
      const aph = prop('phone'); anya.palm(1).add(aph); aph.position.set(0, -.05, .012); aph.rotation.y = PI; const vis = visitors(), pal = friend(anya, s0.anya); vis.V.forEach(add1);
      const shadow = new T.Mesh(new T.PlaneGeometry(16, 14).rotateX(-PI / 2), new T.ShadowMaterial({ opacity: .34, depthWrite: false })); shadow.position.set(0, .006, 0); shadow.receiveShadow = true; shadow.renderOrder = -5;
      const door = new T.Group(), leaf = prop('door'), glass = new T.Mesh(new T.PlaneGeometry(.9, 1.8), new T.MeshStandardMaterial({ color: '#9fb6bd', transparent: true, opacity: .16, roughness: .08, side: T.DoubleSide, depthWrite: false })); glass.position.set(.51, 1.2, 0); door.add(leaf, glass); door.position.set(-1.74, .02, -4.02);
      const food = prop('food'); food.position.set(1.93, 1.045, .3); const br = prop('broom'); const hand = new T.Mesh(new T.PlaneGeometry(.022, .15).translate(0, .065, 0), new T.MeshStandardMaterial({ color: '#17181c', roughness: .6 })), hand2 = new T.Mesh(new T.PlaneGeometry(.014, .21).translate(0, .09, 0), hand.material); for (const h of [hand, hand2]) h.position.set(2.3, 2.72, -3.93); hand2.position.z = -3.925;
      add(shadow, door, food, br, hand, hand2); K.x = SPOT.wait[0]; K.z = SPOT.wait[1]; K.ry = SPOT.wait[2]; disp.x = 4.1; disp.z = -2.6; disp.ry = -up - .1;
      G = { all: [K, disp, anya, ...vis.V], vis }; let open = 0, sat = 0, yaw = 0, bk = s0.bike, fade = 0, leg = 0, cur = 'wait', zoom = 0; const u = quad.userData.u, M4 = new T.Matrix4(), va = new T.Vector3(), vb = new T.Vector3(); u.uK.value = 0;
      return (t, _, dt = .016) => {
        const s = st(), a = s.act || 'wait', kit = Story.kit; clockLight(s.clock); envLight(s.clock); shadow.material.opacity = mix(.3, .42, clamp((s.clock - .6) * 4, 0, 1));
        if (s.bike != bk) { bk = s.bike; fade = 0; } const bt = bike(bk); if (bt) { u.tB.value = bt; fade = Math.min(1, fade + dt * 3); } u.uK.value = fade;
        if (K.key != keyOf(s)) { const n = kostya(s); Object.assign(n, { x: K.x, z: K.z, ry: K.ry, now: K.now, wt: K.wt, low: K.low, yy: K.yy }); K.root.parent.add(n.root); drop(K); G.all[0] = K = n; } // переоделся в мастерской
        // Костя: сначала встаёт, потом идёт, потом занимается делом
        let S0 = SPOT[a] || SPOT.wait; const carry = a == 'box'; if (carry) { if (cur != 'box') leg = 0; S0 = leg % 2 ? [2.5, -1.62, 0] : [-2.35, -2.72, up]; }
        const seat = a == 'rest', h = K.hold; cur = a; sat = clamp(sat + (seat && Math.hypot(K.x - SPOT.rest[0], K.z - SPOT.rest[1]) < .06 ? dt : -dt) * 1.3, 0, 1); const es = ease(sat);
        let here = false; if (!(sat > .02 && !seat)) here = walk(K, S0[0], S0[1], dt, carry ? 1.5 : 1.55); if (here) turn(K, S0[2], dt, 7); const busy = here && Math.abs(Math.sin((S0[2] - K.ry) / 2)) < .2;
        if (carry && busy) { K.load = (K.load || 0) + dt; if (K.load > .55) { K.load = 0; leg++; K.has = leg % 2; } } if (!carry) K.has = 0;
        h.box.visible = carry && !!K.has; h.phone.visible = busy && (a == 'call' || a == 'wait' && s.news > 0); h.bun.visible = a == 'eat' && busy; h.wrench.visible = a == 'fix' && busy; food.visible = a == 'eat'; br.visible = a == 'sweep' && busy;
        if (sat > .02) to(K, sat > .1 && seat || es > .4 ? act(K, 'rest', t, dt, s) : idle(t), dt, 5); else if (!here) to(K, gait(K, dt, carry && K.has), dt, 14); else to(K, act(K, a, t, dt, s), dt, 7);
        K.at(K.x, 0, K.z - .74 * es, K.ry); K.sh.material.opacity = .42 * (1 - es);
        hands(K); if (br.visible) { const S = stick(Math.sin(t * 2.6)); K.root.localToWorld(va.set(...S.a)); K.root.localToWorld(vb.set(...S.b)); br.position.copy(vb); br.quaternion.setFromUnitVectors(UP, va.sub(vb).normalize()); }
        to(disp, plus(act(disp, 'type', t, dt), Math.sin(t * .23) > .55 ? { head: [-.5, .05] } : {}), dt, 5); disp.at(disp.x, 0, disp.z, disp.ry); hands(disp);
        const pass = pal(s.anya, t, dt, G.all, a == 'talk' && here, aph);
        const inDoor = vis.tick(t, dt, G.all, s.clock); for (const p of vis.V) if (p.st) { p.at(p.x, 0, p.z, p.ry); hands(p); } open += ((inDoor || pass ? 1 : 0) - open) * Math.min(1, dt * 5); door.rotation.y = -open * 1.5;
        const min = 540 + s.clock * 720; hand.rotation.z = -min / 720 * PI * 2; hand2.rotation.z = -min / 60 * PI * 2;
        // камера стоит на месте, только чуть поворачивается
        const asp = innerWidth / innerHeight, por = asp < 1, fov = por ? clamp(50 - (asp - .46) * 14, 42, 50) : Math.min(33.5, 2 * Math.atan(Math.tan(35.5 / DEG) / asp) * DEG), hx = Math.atan2(K.x - EYE[0], EYE[2] - K.z), hf = Math.atan(Math.tan(fov / 2 / DEG) * asp), lim = Math.max(0, 36.5 / DEG - hf); yaw += (clamp(hx * (por ? 1 : .22), -lim, lim) - yaw) * Math.min(1, dt * 1.8);
        const y = yaw + Math.sin(t * .13) * .006, pt = PITCH - (por ? .022 : innerHeight < 480 ? .03 : 0) + Math.sin(t * .17) * .003, look = [EYE[0] + Math.sin(y) * Math.cos(pt), EYE[1] + Math.sin(pt), EYE[2] - Math.cos(y) * Math.cos(pt)];
        const cam = kit.cam, tf = Math.tan(fov / 2 / DEG); cam.position.set(...EYE); cam.lookAt(...look); cam.updateMatrixWorld(); u.uR.value.setFromMatrix4(M4.copy(R0i).multiply(new T.Matrix4().extractRotation(cam.matrixWorld))); u.uF.value.set(tf * asp, tf); u.uN.value.set(cam.near, cam.far);
        return [EYE, look, fov, [0, .8, -1]];
      };
    } };
  }
  Story.hubOld = Story.hub; Story.hub = hub;
  return { add, load, hub, get state() { return state; }, get G() { return G; }, SPOT, act, DAY, bike };
})();
