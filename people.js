// Живые люди для базы: сетка MakeHuman (CC0), скелет и позы.
const People = (() => {
  const T = THREE, D = {}, b64 = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
  const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), v3 = a => new T.Vector3(...a);
  function load(name, m) { m.buf = b64(m.bin); m.bin = null; D[name] = m; }
  // Геометрия с полнотой f от 0 до 1. Нормали считаем по исходным вершинам, чтобы швы развёртки не были видны
  function geo(m, p, f) {
    const g = new T.BufferGeometry(), b = m.buf, n = p.n, q = new Int16Array(b, p.p, n * 3), d = p.d !== undefined && f ? new Int16Array(b, p.d, n * 3) : null, pos = new Float32Array(n * 3), ix = new Uint16Array(b, p.ix, p.t), sm = new Uint16Array(b, p.sm, n);
    for (let i = 0; i < n * 3; i++) pos[i] = (q[i] + (d ? d[i] * f : 0)) / 8000;
    let k = 0; for (const s of sm) if (s > k) k = s; const N = new Float32Array(k * 3 + 3), nr = new Float32Array(n * 3);
    for (let i = 0; i < ix.length; i += 3) { const a = ix[i] * 3, c = ix[i + 1] * 3, e = ix[i + 2] * 3, ux = pos[c] - pos[a], uy = pos[c + 1] - pos[a + 1], uz = pos[c + 2] - pos[a + 2], vx = pos[e] - pos[a], vy = pos[e + 1] - pos[a + 1], vz = pos[e + 2] - pos[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const o of [a, c, e]) { const s = sm[o / 3] * 3; N[s] += x; N[s + 1] += y; N[s + 2] += z; } }
    for (let i = 0; i < n; i++) { const s = sm[i] * 3, l = Math.hypot(N[s], N[s + 1], N[s + 2]) || 1; for (let j = 0; j < 3; j++) nr[i * 3 + j] = N[s + j] / l; }
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nr, 3)); g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(b, p.uv, n * 2), 2, true)); g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(b, p.bi, n * 4), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(b, p.bw, n * 4), 4, true)); g.setIndex(new T.BufferAttribute(ix, 1)); return g;
  }
  // Человек: mats[часть] = материал, f = полнота. Стоит лицом к +x, как и фигуры в сюжете
  function make(name, mats, f = 0) {
    const m = D[name], B = {}, j = m.j.map((a, i) => m.jf ? a.map((x, k) => x + (m.jf[i][k] - x) * f) : a), root = new T.Group(), body = new T.Group(); body.rotation.y = Math.PI / 2; root.add(body);
    const bones = m.bones.map((n, i) => { const b = new T.Bone(), p = m.par[i]; b.name = n; b.position.set(j[i][0] - (p < 0 ? 0 : j[p][0]), j[i][1] - (p < 0 ? 0 : j[p][1]), j[i][2] - (p < 0 ? 0 : j[p][2])); B[n] = b; return b; });
    m.par.forEach((p, i) => (p < 0 ? body : bones[p]).add(bones[i])); body.updateMatrixWorld(true); const sk = new T.Skeleton(bones), at = n => v3(j[m.bones.indexOf(n)]), parts = {}; const inv = body.matrixWorld.clone().invert(); sk.boneInverses.forEach(b => b.multiply(body.matrixWorld)); // сетка уже в своих осях
    for (const p of m.parts) { if (!mats[p.k]) continue; const s = new T.SkinnedMesh(geo(m, p, f), mats[p.k]); s.bind(sk, new T.Matrix4()); s.frustumCulled = false; s.castShadow = p.k != 'lash' && p.k != 'brow' && p.k != 'eyes'; s.receiveShadow = true; s.matrixAutoUpdate = false; parts[p.k] = s; root.add(s); }
    // исходная поза с разведёнными руками: q0 опускает руку вниз, локоть и кисть выпрямляет
    const dn = new T.Vector3(0, -1, 0), q0 = {};
    for (const s of ['L', 'R']) { const a = at('fore' + s).sub(at('arm' + s)).normalize(), e = at('hand' + s).sub(at('fore' + s)).normalize(); q0['arm' + s] = new T.Quaternion().setFromUnitVectors(a, dn); q0['fore' + s] = new T.Quaternion().setFromUnitVectors(e, a); q0['hand' + s] = new T.Quaternion().setFromUnitVectors(at('grip' + s).sub(at('hand' + s)).normalize(), e); const t = at('foot' + s).sub(at('thigh' + s)).normalize(); q0['thigh' + s] = new T.Quaternion().setFromUnitVectors(t, new T.Vector3(t.x * .12, -1, 0).normalize()); }
    const Q = new T.Quaternion(), Q2 = new T.Quaternion(), E = new T.Euler(), hy = j[0][1], P = { y: 0, dx: 0, leg: [0, 0], knee: [0, 0], foot: [0, 0], arm: [0, 0], elbow: [0, 0], out: [0, 0], twist: [0, 0], hand: [0, 0], roll: [0, 0], grip: [0, 0], lean: 0, bend: 0, side: 0, turn: 0, head: [0, 0], shrug: 0, splay: [0, 0] };
    // рост таза считаем по ногам: опорная стопа или колено всегда на полу
    const J1 = n => j[m.bones.indexOf(n)], th = Math.hypot(...J1('shinL').map((v, i) => v - J1('thighL')[i])), sh = Math.hypot(...J1('footL').map((v, i) => v - J1('shinL')[i])), low = J1('footL')[1] + hy - J1('thighL')[1], legs = () => low + Math.max(...[0, 1].map(i => (th * Math.cos(P.leg[i]) + sh * Math.cos(P.leg[i] + P.knee[i])) * Math.cos(P.splay[i] * .35)));
    const set = (n, x, y, z) => B[n].quaternion.setFromEuler(E.set(x, y, z, 'YXZ'));
    // Поза в понятных величинах (радианы): вперёд, в сторону, сгиб. 0 левая сторона, 1 правая
    function pose(o) {
      Object.assign(P, o); B.hips.position.y = P.y ? hy * P.y : legs(); B.hips.position.z = j[0][2] + P.dx; set('hips', P.lean * .35, P.turn * .3, P.side * .4); set('spine', P.lean * .35 + P.bend * .5, P.turn * .35, -P.side * .3); set('chest', P.lean * .3 + P.bend * .5, P.turn * .35, -P.side * .3); set('neck', P.head[1] * .4 - P.lean * .2, P.head[0] * .4, 0); set('head', P.head[1] * .6 - P.lean * .15, P.head[0] * .6, 0);
      for (let i = 0; i < 2; i++) { const s = 'LR'[i], k = i ? -1 : 1;
        set('clav' + s, 0, 0, k * P.shrug); B['arm' + s].quaternion.setFromEuler(E.set(-P.arm[i], P.twist[i] * k, k * (P.out[i] + .05), 'XZY')).multiply(q0['arm' + s]);
        // ось локтя задана для опущенной руки, переводим её в исходные оси
        Q.copy(q0['arm' + s]).invert().multiply(Q2.setFromAxisAngle(X, -P.elbow[i])).multiply(Q2.setFromAxisAngle(Y, k * P.roll[i] * .5)).multiply(q0['arm' + s]); B['fore' + s].quaternion.copy(Q).multiply(q0['fore' + s]); B['hand' + s].quaternion.copy(Q.copy(q0['arm' + s]).invert().multiply(Q2.setFromAxisAngle(Z, k * P.hand[i])).multiply(Q2.setFromAxisAngle(Y, k * P.roll[i] * .5)).multiply(q0['arm' + s])).multiply(q0['hand' + s]);
        B['grip' + s].quaternion.copy(Q.copy(q0['arm' + s]).invert().multiply(Q2.setFromAxisAngle(Z, -k * P.grip[i])).multiply(q0['arm' + s]));
        B['thigh' + s].quaternion.setFromEuler(E.set(-P.leg[i] - P.lean * .35, P.splay[i] * k, k * P.splay[i] * .35, 'XYZ')).multiply(q0['thigh' + s]); set('shin' + s, -P.knee[i], 0, 0); set('foot' + s, P.foot[i] + P.leg[i] * .5 + P.knee[i] * .5, 0, 0); }
    }
    // место для вещи в ладони: ось y вдоль пальцев, x к большому пальцу, z от ладони
    const palm = i => { const s = 'LR'[i], h = at('hand' + s), gr = at('grip' + s), y = gr.clone().sub(h), l = y.length(); y.normalize(); const x = v3(m.th[i]).sub(h); x.addScaledVector(y, -x.dot(y)).normalize(); const z = x.clone().cross(y).multiplyScalar(i ? -1 : 1), o = new T.Group(); o.matrixAutoUpdate = true; o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y))); o.position.copy(y).multiplyScalar(l * .85).addScaledVector(z, .035); o.userData.side = i ? -1 : 1; B['hand' + s].add(o); return o; };
    // Рука тянется к точке t (ладонь, в осях человека: x вперёд, y вверх, z вправо). f: куда смотрят пальцы, n: куда ладонь, w: насколько
    const A = [0, 1].map(i => { const s = 'LR'[i], a = at('arm' + s), e = at('fore' + s), h = at('hand' + s), gr = at('grip' + s), y = gr.clone().sub(h), l = y.length(); y.normalize(); const x = v3(m.th[i]).sub(h); x.addScaledVector(y, -x.dot(y)).normalize(); const n = x.clone().cross(y).multiplyScalar(i ? -1 : 1); return { U: e.distanceTo(a), F: h.distanceTo(e), u: e.clone().sub(a).normalize(), v: h.clone().sub(e).normalize(), l: l * .85, B0: new T.Matrix4().makeBasis(y, n, y.clone().cross(n)).invert() }; });
    const wS = new T.Vector3(), wT = new T.Vector3(), wE = new T.Vector3(), dir = new T.Vector3(), pole = new T.Vector3(), t1 = new T.Vector3(), t2 = new T.Vector3(), t3 = new T.Vector3(), qw = new T.Quaternion(), qp = new T.Quaternion(), qb = new T.Quaternion(), qr = new T.Quaternion(), M = new T.Matrix4();
    const aim = (b, rest, to, w) => { b.parent.getWorldQuaternion(qp); qw.copy(qp).multiply(b.quaternion); t1.copy(rest).applyQuaternion(qw); Q.setFromUnitVectors(t1, to).multiply(qw); Q.premultiply(qp.invert()); b.quaternion.slerp(Q, w); b.updateMatrixWorld(true); };
    function reach(i, o, w = 1) {
      if (w < .01) return; const s = 'LR'[i], a = A[i], bA = B['arm' + s], bF = B['fore' + s], bH = B['hand' + s]; root.updateMatrixWorld(true); root.getWorldQuaternion(qr); wS.setFromMatrixPosition(bA.matrixWorld);
      const f = t2.set(...o.f).normalize(), n = t3.set(...o.n); n.addScaledVector(f, -n.dot(f)).normalize(); root.localToWorld(wT.set(...o.t).addScaledVector(f, -a.l)); dir.copy(wT).sub(wS); let D = dir.length(); dir.divideScalar(D); D = Math.min(D, a.U + a.F - .004);
      const c = Math.max(-1, Math.min(1, (a.U * a.U + D * D - a.F * a.F) / (2 * a.U * D))); pole.set(...(o.p || [-.25, -1, i ? .45 : -.45])).applyQuaternion(qr); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); wE.copy(wS).addScaledVector(dir, a.U * c).addScaledVector(pole, a.U * Math.sqrt(1 - c * c));
      aim(bA, a.u, t1.copy(wE).sub(wS).normalize().clone(), w); const el = new T.Vector3().setFromMatrixPosition(bF.matrixWorld); aim(bF, a.v, wT.sub(el).normalize().clone(), w);
      M.makeBasis(f, n, t1.copy(f).cross(n)).multiply(a.B0); qb.setFromRotationMatrix(M).premultiply(qr); /* кисть в мире */ bF.getWorldQuaternion(qp); Q.copy(qp).invert().multiply(qb); // часть поворота кисти отдаём предплечью, иначе запястье скручивается
      const k = Q.x * a.v.x + Q.y * a.v.y + Q.z * a.v.z, tw = Q2.set(a.v.x * k, a.v.y * k, a.v.z * k, Q.w).normalize(); if (tw.w < 0) tw.set(-tw.x, -tw.y, -tw.z, -tw.w); qw.identity().slerp(tw, .55 * w); bF.quaternion.multiply(qw); bF.updateMatrixWorld(true); bF.getWorldQuaternion(qp); bH.quaternion.slerp(Q.copy(qp.invert()).multiply(qb), w); bH.updateMatrixWorld(true);
    }
    pose({}); const top = Math.max(...m.parts.filter(p => p.k == 'hair').map(p => { const q = new Int16Array(m.buf, p.p, p.n * 3); let t = 0; for (let i = 1; i < q.length; i += 3) t = Math.max(t, q[i]); return t / 8000; })); return { palm, reach, top, at0: at, root, body, B, parts, sk, pose, P, hy, at(x, y, z, ry) { root.position.set(x, y, z); root.rotation.y = ry; }, free() { for (const s of Object.values(parts)) s.geometry.dispose(); sk.dispose(); } };
  }
  // Ткань перекрашивается на лету: в текстуре лежит только рисунок складок. Синее: надпись, красное: отделка
  const CUT = { m1: [.41, .8], f1: [.415, .72], m2: [.41, 1] };
  function cloth(map, nrm, cut, c) {
    const m = new T.MeshStandardMaterial({ map, normalMap: nrm, roughness: c.rough || .82 }), u = m.userData.u = { uTop: { value: new T.Color(c.top) }, uLegs: { value: new T.Color(c.legs) }, uTrim: { value: new T.Color(c.trim || c.top) }, uLogo: { value: new T.Color(c.logo || '#f4efe2') }, uCut: { value: new T.Vector2(...cut) }, uShort: { value: c.short ? 1 : 0 } };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = 'varying float vH;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvH=position.y;'); s.fragmentShader = 'varying float vH;uniform float uShort;uniform vec3 uTop,uLegs,uTrim,uLogo;uniform vec2 uCut;\n' + s.fragmentShader.replace('#include <map_fragment>', `vec4 q=texture2D(map,vMapUv);float s1=max(q.r,q.b),tr=clamp((q.r-q.g)/max(s1,.08),0.,1.),lg=smoothstep(.25,.75,(q.b-q.r)/max(q.b,.1));bool sh=1.-vMapUv.y<uCut.x||vMapUv.x>uCut.y+max(0.,vMapUv.y-.38)*.3;float w=min(s1*s1*2.,1.7);
      diffuseColor.rgb=sh?mix(mix(uTop,uTrim,tr)*mix(w,1.,lg),uLogo,lg):uLegs*w;if(uShort>.5&&!sh&&vH<.56)diffuseColor.rgb=vH>.545?uLegs*.25:vH>.2&&vH<.215?vec3(.6):vec3(.075,.08,.095)*mix(w,1.,.5);`); };
    m.customProgramCacheKey = () => 'cloth'; return m;
  }
  function feet(map, nrm, c) { const m = new T.MeshStandardMaterial({ map, normalMap: nrm, roughness: .85, color: c }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'float q=texture2D(map,vMapUv).g;diffuseColor.rgb*=mix(1.,min(q*q*2.,1.5),.55);'); }; m.customProgramCacheKey = () => 'feet'; return m; }
  // Набор материалов человека. tx(имя, это_цвет) отдаёт текстуру; o: top, legs, feet, trim, logo, skin, hair
  function mats(name, tx, o) {
    const M = q => new T.MeshStandardMaterial(q), l = tx('lash_' + (name[0] == 'f' ? 'f' : 'm'), 1), fine = map => M({ map, transparent: true, side: T.DoubleSide, depthWrite: false, roughness: .8 });
    return { skin: M({ map: tx('skin_' + name, 1), roughness: .52, color: o.skin || '#fff' }), eyes: M({ map: tx('eyes', 1), roughness: .15 }), brow: fine(tx('brow_' + name, 1)), lash: fine(l), suit: cloth(tx('suit_' + name), tx('nrm_' + name), CUT[name], o), shoes: feet(tx('shoes'), tx('nrm_shoes'), o.feet || '#d5d3cc'), hair: M({ map: tx('hair_' + name, 1), alphaTest: .42, side: T.DoubleSide, roughness: .62, color: o.hair || '#fff' }) };
  }
  // Мелкие вещи с цветом в вершинах
  function prop(name) { const m = D[name]; if (!m.g) { const b = m.buf = b64(m.bin), g = m.g = new T.BufferGeometry(); m.bin = null; g.setAttribute('position', new T.BufferAttribute(Float32Array.from(new Int16Array(b, m.p, m.n * 3), x => x / 8000), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(b, m.nr, m.n * 3), 3, true)); const c = new Uint8Array(b, m.c, m.n * 3); g.setAttribute('color', new T.BufferAttribute(Float32Array.from(c, x => Math.pow(x / 255, 2.2)), 3)); g.setIndex(new T.BufferAttribute(new Uint16Array(b, m.ix, m.t), 1)); } return m.g; }
  // Сила k от 0 до 1: плечи, руки и грудь становятся крупнее. Сдвигаем вершины вдоль нормалей
  function bulk(name, p, k) {
    const add = D[name].bones.map(n => /^arm/.test(n) ? .021 : /^fore/.test(n) ? .011 : /^clav/.test(n) ? .02 : n == 'chest' ? .014 : 0);
    for (const s of ['suit', 'skin']) { const g = p.parts[s]?.geometry; if (!g) continue; const { position: a, normal: n, skinIndex: b, skinWeight: w } = g.attributes; for (let i = 0; i < a.count; i++) { let d = 0; for (let j = 0; j < 4; j++) d += add[b.array[i * 4 + j]] * w.array[i * 4 + j] / 255; if (d) { d *= k; a.setXYZ(i, a.getX(i) + n.getX(i) * d, a.getY(i) + n.getY(i) * d, a.getZ(i) + n.getZ(i) * d); } } }
  }
  return { load, make, mats, prop, D, geo, bulk };
})();
