// Петербург с высоты. Размеры подогнаны под три игровые улицы.
// Статичные детали квартала объединяются с дорогой в одну геометрию World.Builder.
const Petersburg = ({ T, S, K, flat, custom, rng, tree, park, parked, sign, STREETS, GAP, BLOCK }) => {
  const cream = '#fff1d2', stone = '#b29285', iron = '#243a42', brass = '#efb950', copper = '#42746e';
  const slate = '#485868', windowBlue = '#35556c', white = '#edece2', sides = [-1, 1], pi = Math.PI;
  const dome = flat(new T.SphereGeometry(.5, 24, 8, 0, pi * 2, 0, pi / 2));
  const cap = flat(new T.SphereGeometry(.5, 10, 4, 0, pi * 2, 0, pi / 2));
  const drum = flat(new T.CylinderGeometry(.5, .5, 1, 24).translate(0, .5, 0));
  const taper = flat(new T.CylinderGeometry(.34, .5, 1, 10).translate(0, .5, 0));
  const plane = flat(new T.PlaneGeometry(1, 1).translate(0, .5, 0));
  const round = (() => {
    const points = [[-.5, 0, 0], [.5, 0, 0]];
    for (let j = 0; j <= 8; j++) points.push([.5 * Math.cos(j * pi / 8), .67 + .33 * Math.sin(j * pi / 8), 0]);
    return custom(points.slice(2).map((p, i) => [points[0], points[i + 1], p]));
  })();
  const fronton = custom([[[-.5, 0, 0], [.5, 0, 0], [0, 1, 0]]]);
  const face = (b, color, x, y, z, w, h, shape = plane, kind = K.plain) =>
    b.add(shape, color, x, y, z, w, h, 1, 0, 0, 0, kind);
  const gold = (b, shape, x, y, z, w, h, d = w) => b.add(shape, brass, x, y, z, w, h, d, 0, 0, 0, K.gold);
  function pediment(b, x, y, z, w, h, wall) {
    b.box(cream, x, y - .06, z, w + .1, .12, .23);
    face(b, cream, x, y, z + .08, w, h, fronton);
    face(b, wall, x, y + .05, z + .09, w * .74, h * .65, fronton);
    for (const s of sides) b.add(S.box, cream, x + s * w * .25, y + h / 2, z, Math.hypot(w / 2, h), .09, .2, 0, 0, -s * Math.atan2(h, w / 2));
  }

  // Окна плоские, а карнизы, балконы и пилястры отбрасывают тени.
  function facade({ b, decor: r }, x, z, angle, width, floors, step, wall, ornate, gate, distant) {
    b.at(x, 0, z, angle);
    const count = Math.max(3, Math.floor(width / 1.17) | 1), bay = width / count, mid = count >> 1;
    const h = step * floors + .23;
    for (let i = 0; i < count; i++) {
      const u = -width / 2 + (i + .5) * bay, w = Math.min(.7, bay * .53);
      for (let j = 0; j < floors; j++) {
        const y = .36 + j * step, arch = j === 0 || (ornate && j === floors - 1);
        const shape = arch ? round : plane;
        if (gate && i === mid && j === 0) {
          face(b, cream, u, .04, .025, bay * .99, step + .18, round);
          face(b, '#443b40', u, .05, .045, bay * .82, step + .04, round);
          face(b, '#1b2632', u, .05, .053, bay * .62, step * .88, round);
          b.box('#b2a399', u, .04, .15, bay * .84, .07, .35);
          b.box(cream, u, step + .05, .08, .19, .23, .16);
          continue;
        }
        const lit = r.chance(.62), high = step * .65;
        face(b, cream, u, y - .05, .028, w + .14, high + .14, shape);
        face(b, lit ? r.pick(['#ffd784', '#ffdcb4', '#ffbc69']) : windowBlue, u, y, .045, w, high, shape, lit ? K.lit + r() * .91 : K.glass);
        if (!distant) {
          face(b, cream, u, y, .055, .045, high);
          face(b, cream, u, y + high * .6, .057, w, .046);
          if (!angle || ornate) b.box(white, u, y - .08, .062, w + .2, .08, .15);
        }
      }
      if (!distant && (i === 0 || i === count - 1 || (ornate && i % 2))) {
        const a = i === count - 1 ? width / 2 - .09 : u - bay / 2 + .09;
        b.box(cream, a, .18, .04, .135, h - .18, .14);
        b.box(cream, a, h - .24, .065, .24, .17, .18);
      }
    }
    if (gate && !distant && floors > 1) {
      // Чугунный балкон над проездом.
      const y = step + .23;
      b.box(cream, 0, y, .2, 1.4, .11, .44);
      b.box(iron, 0, y + .43, .39, 1.38, .06, .06);
      for (let i = -3; i <= 3; i++) b.box(iron, i * .21, y + .1, .39, .037, .34, .04);
    }
    b.at();
  }

  // Фальцевые крыши со слуховыми окнами, трубами и коньками.
  function roof({ b, th, decor: r }, x, z, w, d, h, far) {
    const color = r.pick(th.roofs), rh = Math.min(w, d) * .245;
    b.box(cream, x, h, z, w + .2, .17, d + .18);
    b.add(S.hip, color, x, h + .16, z, w + .3, rh, d + .23);
    b.box(th.snow ? '#f5f7fb' : color, x, h + rh + .14, z, .13, .09, d * .45);
    if (far) return;
    const off = r.pick(sides);
    for (const s of sides) {
      const u = x + s * w * .21, v = z + s * d * .175 * off;
      b.box(th.snow ? '#c1c6c7' : '#9d7261', u, h + rh * .41, v, .38, rh * .57 + .42, .51);
      b.box(th.snow ? white : '#695954', u, h + rh + .37, v, .47, .12, .6);
      b.box('#33363c', u, h + rh + .49, v, .29, .017, .37);
    }
    if (w < 2.5) return;
    const y = h + .16 + rh * .38, v = z + d * .365;
    for (const u of (w > 4 ? [-.18, .18] : [0])) {
      const a = x + w * u;
      b.box(cream, a, y, v, .72, .46, .74);
      face(b, windowBlue, a, y + .04, v + .376, .48, .36);
      b.add(S.gable, color, a, y + .45, v, .9, .29, .86);
    }
    if (d > 6) for (const s of sides) {
      const u = x + s * w * .32, tilt = -s * Math.atan2(rh, (w + .3) / 2);
      b.add(S.box, slate, u, y, z, w * .19, .1, 1.2, 0, 0, tilt);
      b.add(S.box, '#92acb7', u, y + .1, z, w * .15, .06, .98, 0, 0, tilt, K.glass);
    }
  }

  function turret(b, x, z, h, wall, snow) {
    const top = snow ? '#dce4ec' : copper;
    b.add(S.cyl, wall, x, 1.25, z, 1.62, h - .55, 1.62);
    for (let i = 0; i < 10; i++) {
      const a = i * pi / 5;
      b.add(round, windowBlue, x + .82 * Math.sin(a), h - .31, z + .82 * Math.cos(a), .28, .78, 1, 0, a, 0, K.glass);
    }
    b.add(S.cyl, cream, x, h + .5, z, 1.78, .23, 1.78);
    b.add(S.cone, top, x, h + .72, z, 1.92, 1.85, 1.92);
    gold(b, S.ball, x, h + 2.54, z, .23, .23);
    gold(b, S.cone, x, h + 2.59, z, .11, .5);
  }
  function house(c, x, z, w, d, opt = {}) {
    const { b, th, decor: r } = c, wall = opt.wall || r.pick(th.walls);
    const far = opt.far, floors = opt.floors || (r.chance(.46) ? 3 : 2);
    const step = 1.25, h = step * floors + .23;
    b.box(wall, x, 0, z, w, h, d);
    b.box(th.stoneD, x, 0, z, w + .08, .24, d + .08);
    for (let k = 1; k < floors; k++) b.box(k === 1 ? cream : white, x, k * step + .16, z, w + .1, .084, d + .1);
    facade(c, x, z + d / 2, 0, w, floors, step, wall, true, true, far);
    for (const s of sides) if (!far || s * x < 0) facade(c, x + s * w / 2, z, s * pi / 2, d, floors, step, wall, false, d > 5.2, far);
    roof(c, x, z, w, d, h, far);
    if (opt.baroque) {
      // Белые сдвоенные колонны и фигуры над карнизом парадного фасада.
      const front = z + d / 2;
      for (let j = 0; j < 5; j++) {
        const u = x + (j - 2) * w * .23;
        for (const s of sides) {
          b.add(S.cyl, white, u + s * .104, .36, front + .15, .16, h - .48, .16);
          b.box(cream, u + s * .104, h - .24, front + .15, .21, .22, .21);
        }
        b.box(cream, u, h + .14, front, .52, .43, .47);
        b.add(taper, '#424c4b', u, h + .57, front, .24, .45, .24);
        b.add(S.ball, '#434c49', u, h + 1.07, front, .18, .19, .18);
      }
      b.box(cream, x, h + .28, front, w, .11, .13);
      pediment(b, x, h + .46, front + .19, w * .44, .74, wall);
      gold(b, S.ball, x, h + .73, front + .29, .43, .38, .11);
    } else if (opt.tower) turret(b, x + Math.sign(x) * (w / 2 - .76), z + d / 2 - .74, h, wall, th.snow);
    else if (!far && !opt.board && (opt.palace || r.chance(.36))) pediment(b, x, h + .16, z + d / 2 + .06, w * .76, .68, wall);
    if (th.district === 'sunset' && !far && !opt.board && w > 3.9) {
      // Гранёный эркер и медный козырёк домов Петроградской стороны.
      const u = x - Math.sign(x) * w * .306, v = z + d / 2;
      b.add(S.cyl, wall, u, 1.19, v, 1.09, h - 1.18, 1.09);
      for (let j = 1; j < floors; j++) for (let k = -1; k <= 1; k++) {
        const a = k * .66;
        b.add(plane, windowBlue, u + .55 * Math.sin(a), j * step + .28, v + .55 * Math.cos(a), .28, .81, 1, 0, a);
      }
      b.add(S.cone, th.snow ? white : copper, u, h, v, 1.25, .79, 1.25);
    }
    if (opt.shop) {
      const s = -Math.sign(x), color = r.pick(['#7b3735', '#245b58', '#34506a']);
      for (let i = -3; i <= 3; i++) b.add(S.box, i % 2 ? color : '#e8d6ac', x + s * (w / 2 + .25), 1.32, z + i * .4, .73, .08, .4, 0, 0, -s * .28);
      c.pools.push([x + s * (w / 2 + .6), z, 2.8, 3]);
    }
    return h;
  }

  // Доминирующие силуэты. Все размеры здесь локальные, площадь масштабируется целиком.
  function portico(b, z, y, w, h, color, wall, count) {
    for (let j = 0; j < count; j++) {
      const x = w * ((j + .5) / count - .5);
      b.add(S.cyl, color, x, y, z, .24, h, .24);
      b.box(cream, x, y, z, .34, .18, .34);
      gold(b, S.cyl, x, y + h - .18, z, .33, .18);
    }
    b.box(cream, 0, y + h, z - .19, w, .29, .71);
    pediment(b, 0, y + h + .28, z + .13, w * 1.03, .57, wall);
  }
  function steps(b, z, width) {
    for (let j = 0; j < 4; j++) b.box('#b7aca0', 0, .1 * j, z - j * .16, width - .06 * j, .11, .38);
  }
  function cross(b, x, y, z, s) {
    gold(b, S.box, x, y, z, s * .075, s * .64, s * .075);
    gold(b, S.box, x, y + s * .36, z, s * .4, s * .073, s * .075);
  }
  function isaac({ b }) {
    const wall = '#b6b0a7', granite = '#8f5043';
    b.box(stone, 0, .02, 0, 4.18, .41, 4.18);
    b.box(wall, 0, .4, 0, 3.92, 2.45, 3.92);
    b.box(cream, 0, 2.64, 0, 4.15, .26, 4.15);
    b.box(slate, 0, 2.89, 0, 3.97, .2, 3.97);
    steps(b, 2.87, 3.52);
    portico(b, 2.22, .39, 3.35, 2.02, granite, wall, 6);
    face(b, '#3b3e40', 0, .38, 1.98, 1.2, 1.84, round);
    for (const s of sides) {
      for (let j = -2; j <= 2; j++) b.add(S.cyl, granite, 2.01 * s, .32, j * .54, .24, 2.32, .24);
      for (const t of sides) {
        const x = s * 1.57, z = t * 1.57;
        b.box(wall, x, 3, z, .82, .22, .82);
        b.add(S.cyl, '#424350', x, 3.22, z, .49, .6, .49);
        for (const a of sides) for (const k of sides) b.add(S.cyl, granite, x + a * .24, 3.22, z + k * .24, .12, .6, .12);
        b.add(S.cyl, cream, x, 3.78, z, .84, .12, .84);
        gold(b, cap, x, 3.9, z, .72, .7);
        cross(b, x, 4.22, z, .47);
      }
    }
    b.add(drum, wall, 0, 3, 0, 3.06, .36, 3.06);
    b.add(drum, '#454449', 0, 3.36, 0, 2.34, 1.26, 2.34);
    for (let j = 0; j < 20; j++) {
      const a = pi * j / 10;
      b.add(S.cyl, granite, Math.sin(a) * 1.32, 3.36, Math.cos(a) * 1.32, .18, 1.24, .18);
    }
    b.add(drum, cream, 0, 4.6, 0, 3.09, .18, 3.09);
    b.add(drum, '#524c4a', 0, 4.78, 0, 2.84, .17, 2.84);
    gold(b, dome, 0, 4.95, 0, 2.85, 2.62);
    gold(b, S.cyl, 0, 6.23, 0, .54, .13);
    b.add(S.cyl, iron, 0, 6.36, 0, .35, .39, .35);
    gold(b, cap, 0, 6.75, 0, .49, .56);
    cross(b, 0, 6.96, 0, .86);
  }
  function admiralty({ b, th }) {
    const wall = '#edbf62';
    b.box(wall, 0, .06, 0, 4.12, 2.46, 3.66);
    face(b, cream, 0, .08, 1.86, 1.8, 2.19, round);
    face(b, '#312f39', 0, .08, 1.88, 1.47, 2, round);
    for (const s of sides) for (let j = 0; j < 3; j++) b.add(S.cyl, white, s * (1.17 + .32 * j), 0, 1.9, .21, 2.49, .21);
    b.box(cream, 0, 2.5, 0, 4.32, .22, 3.96);
    b.box(th.snow ? white : copper, 0, 2.71, 0, 4.08, .16, 3.74);
    b.box(wall, 0, 2.85, 0, 1.96, 1.73, 1.96);
    for (const s of sides) for (let i = -2; i <= 2; i++) {
      b.add(S.cyl, cream, .49 * i, 2.85, s * 1.07, .19, 1.76, .19);
      b.add(S.cyl, cream, s * 1.06, 2.85, .49 * i, .19, 1.76, .19);
    }
    b.box(cream, 0, 4.55, 0, 2.45, .2, 2.45);
    gold(b, cap, 0, 4.74, 0, 1.84, 1.55);
    gold(b, S.cyl, 0, 5.41, 0, .65, .25);
    gold(b, S.cone, 0, 5.61, 0, .54, 2.76);
    gold(b, S.ball, 0, 8.29, 0, .2, .2);
    // Кораблик на острие шпиля.
    gold(b, S.box, 0, 8.46, 0, .77, .12, .18);
    gold(b, S.box, 0, 8.58, 0, .06, .43, .06);
    gold(b, S.box, .17, 8.64, 0, .24, .25, .085);
  }
  function rostral(b, x, z) {
    b.box(stone, x, .03, z, .92, .48, .92);
    b.add(S.cyl, iron, x, .5, z, .78, .22, .78);
    b.add(taper, '#cb4933', x, .72, z, .62, 3.54, .62);
    for (let i = 0; i < 4; i++) for (const s of sides) {
      const y = 1.08 + i * .78, u = i % 2 ? s : 0, v = i % 2 ? 0 : s;
      b.box(copper, x + .36 * u, y, z + .36 * v, u ? .66 : .31, .19, v ? .66 : .31);
      b.box(iron, x + .62 * u, y + .17, z + .62 * v, .12, .18, .12);
    }
    b.add(S.cyl, iron, x, 4.23, z, .79, .19, .79);
    b.add(S.cyl, copper, x, 4.41, z, .57, .21, .57);
    b.add(cap, '#ffb452', x, 4.61, z, .42, .38, .42, 0, 0, 0, K.lamp);
  }
  function exchange({ b, th }) {
    b.box(stone, 0, 0, -.77, 4.24, .47, 3.13);
    b.box('#f5dfb7', 0, .46, -1.02, 3.34, 2.08, 2.46);
    b.add(S.gable, th.snow ? white : slate, 0, 2.83, -.81, 4, .57, 3.15);
    for (const s of sides) for (let j = -2; j <= 2; j++) b.add(S.cyl, cream, s * 1.89, .46, -.8 + j * .54, .24, 2.18, .24);
    portico(b, .64, .46, 4, 2.11, white, '#c6bda8', 8);
    steps(b, 1.48, 2.61);
    for (const s of sides) rostral(b, s * 1.62, 2.12);
  }
  function theatre({ b, th }) {
    const wall = '#7eb7a6';
    b.box(wall, 0, 0, -.4, 4.15, 3.3, 4.45);
    b.box(cream, 0, 3.26, -.4, 4.3, .19, 4.6);
    b.add(S.hip, th.snow ? white : copper, 0, 3.45, -.4, 4.16, 1.08, 4.45);
    for (let j = -2; j <= 2; j++) {
      face(b, cream, j * .73, .29, 1.85, .7, 2.4, round);
      face(b, '#ffd686', j * .73, .34, 1.89, .53, 2.23, round, K.lit);
    }
    steps(b, 2.92, 3.5);
    portico(b, 2.17, .4, 3.82, 2.55, white, wall, 6);
    for (const s of sides) {
      b.add(S.cyl, wall, s * 1.61, 2.99, -1.88, .92, 1.16, .92);
      b.add(cap, copper, s * 1.61, 4.12, -1.88, 1.09, 1.29, 1.09);
      gold(b, S.ball, s * 1.61, 4.84, -1.88, .26, .26);
    }
  }
  function landmark(c, x, z, scale, build) {
    const { b, th } = c;
    b.at(x, 0, z, 0, scale);
    b.box(th.stone, 0, -.03, 0, 4.65, .11, 6.2);
    build(c);
    b.at();
  }

  // Канал проходит поперёк квартала под тремя дорогами. На пересечениях
  // с препятствиями сохраняется исходная высота и ширина проезжей части.
  const centre = 11.6, waterWidth = 7.8, near = centre - waterWidth / 2, far = centre + waterWidth / 2;
  const canal = (i, plan, seed) => plan.start || (!plan.noTraffic && (i === 3 || (i > 4 && (i + seed % 3) % 4 === 0)));
  function ground(b, th, width, wet) {
    if (!wet) { b.box(th.ground, 0, -.3, -BLOCK / 2, width, .3, BLOCK); return; }
    b.box(th.ground, 0, -.94, -near / 2, width, .94, near);
    b.box(th.ground, 0, -.94, -(BLOCK + far) / 2, width, .94, BLOCK - far);
    b.add(S.box, th.snow ? '#577889' : '#305965', 0, -.75, -centre, width, .1, waterWidth, 0, 0, 0, K.canal);
  }
  function lamp(c, x, z, side) {
    const { b, pools } = c;
    b.add(S.cyl, iron, x, 0, z, .29, .45, .29);
    b.add(taper, iron, x, .42, z, .15, 2.15, .15);
    gold(b, S.cyl, x, 2.55, z, .21, .11);
    b.box(iron, x, 2.67, z, .92, .075, .085);
    for (const s of sides) {
      const u = x + s * .38;
      b.add(S.box, iron, x + s * .17, 2.33, z, .054, .5, .065, 0, 0, -s * .74);
      b.add(S.box, '#ffe4a0', u, 2.73, z, .26, .4, .26, 0, pi / 4, 0, K.lamp);
      b.add(S.cone, iron, u, 3.13, z, .43, .22, .43);
    }
    pools.push([x + side * .7, z, 5]);
  }
  function rail(b, x, z, len, angle, tint, snow) {
    b.at(x, 0, z, angle);
    b.box(stone, 0, 0, 0, len, .17, .24);
    b.box(snow ? white : iron, 0, .74, 0, len, .079, .097);
    const n = Math.ceil(len / 2.2);
    for (let j = 0; j <= n; j++) {
      const u = -len / 2 + len * j / n;
      b.box(tint, u, .15, 0, .145, .68, .15);
      b.box(brass, u, .82, 0, .167, .08, .167);
      if (j === n) continue;
      const bay = len / n;
      for (let k = 1; k < 5; k++) b.box(iron, u + k * bay / 5, .15, 0, .047, .62, .047);
      for (const s of sides) b.add(S.box, tint, u + bay / 2 + s * bay / 4, .16, 0, .058, Math.hypot(.58, bay / 2), .052, 0, 0, s * Math.atan2(bay / 2, .58));
    }
    b.at();
  }
  function tower(b, x, z) {
    const grey = '#a18e83';
    b.add(S.cyl, grey, x, -.88, z, 1.28, 1.38, 1.28);
    b.box('#d0bfa7', x, .47, z, 1.03, .29, 1.03);
    for (const a of sides) for (const d of sides) b.add(taper, grey, x + a * .34, .76, z + d * .34, .24, 1.48, .24);
    b.box('#bfae9d', x, 2.24, z, 1, .17, 1);
    b.add(cap, '#797c7e', x, 2.4, z, 1.04, 1.1, 1.04);
    gold(b, S.ball, x, 3.03, z, .21, .22);
  }
  function bridge(c, x, feature, towers) {
    const { b, th } = c;
    b.box('#6a5551', x, -.26, -centre, GAP - .04, .23, waterWidth);
    const raised = feature === 'hill' || feature === 'stairs';
    for (const s of sides) {
      const u = x + s * (GAP / 2 + .025), tint = x < 0 ? '#943b32' : '#29554b';
      b.box(tint, u, -.41, -centre, .14, .45, waterWidth);
      if (!raised) rail(b, u, -centre, waterWidth, pi / 2, tint, th.snow);
      if (towers && !feature) {
        for (const t of sides) tower(b, u + s * .12, -centre + t * 1.85);
        for (let j = -4; j < 4; j++) {
          const y = k => 1.44 + .049 * k * k, dy = y(j + 1) - y(j);
          b.add(S.box, iron, u + s * .12, y(j) + dy / 2, -centre + (j + .5) * .46, .09, .09, Math.hypot(.46, dy), -Math.atan2(dy, .46));
        }
      } else if (!raised) {
        for (const v of [near, far]) {
          b.box(stone, u, 0, -v, .4, .91, .4);
          b.add(S.ball, '#ffe0a2', u, 1.1, -v, .33, .39, .33, 0, 0, 0, K.lamp);
        }
      }
    }
  }
  function boat(b, x, z, length, tint, angle) {
    b.at(x, -.72, z, angle, length / 4);
    b.add(taper, '#15344e', 0, .02, 0, 4.12, .32, 1.42);
    b.add(S.cyl, white, 0, .29, 0, 4.05, .16, 1.32);
    b.box(tint, -.12, .44, 0, 3.15, .1, 1.09);
    b.box('#345469', -.1, .53, 0, 2.97, .44, .98);
    for (let j = -3; j <= 3; j++) b.box(white, j * .46 - .1, .53, 0, .057, .43, 1.01);
    b.box(white, -.1, .97, 0, 3.13, .08, 1.09);
    for (let j = 0; j < 5; j++) b.box('#8cb2c3', j * .43 - .68, 1.05, 0, .36, .05, .8);
    b.add(S.cyl, tint, -1.32, 1.04, 0, .29, .32, .29);
    b.at();
  }
  function embankment(c, half, plan, first) {
    const { b, th, decor: r } = c;
    for (const [k, x] of STREETS.entries()) bridge(c, x, plan.feats[k]?.kind, k === 1 && first);
    for (const s of sides) {
      for (const outside of [false, true]) {
        const len = outside ? half - 12.8 : 10 - GAP;
        const x = s * (outside ? 12.8 + len / 2 : 5);
        for (const t of sides) {
          const z = -centre + t * waterWidth / 2;
          b.box(stone, x, -.95, z, len, 1, .36);
          b.box('#cfb8a5', x, -.1, z, len, .18, .52);
          if (outside && t < 0 && len > 8) {
            // Спуск от гранитной набережной к воде.
            rail(b, s * 14.45, z - .09, 3.3, 0, iron, th.snow);
            rail(b, s * (18.9 + half) / 2, z - .09, half - 18.9, 0, iron, th.snow);
            for (let j = 0; j < 6; j++) b.box(j % 2 ? '#b7a294' : '#cbb4a4', s * 17.5, -.8, z + .2 + j * .24, 2.8, .91 - j * .125, .32);
          } else rail(b, x, z + t * .09, len, 0, iron, th.snow);
        }
        if (outside) {
          if (!th.snow && (s > 0 || !first)) boat(b, s * 17.6, -centre + s * 1.25, s > 0 ? 6.14 : 4.8, s > 0 ? '#b84233' : '#385da2', s * .14);
          lamp(c, s * 15.58, -far - .39, 1);
          for (let j = 0; j < 2; j++) {
            const u = s * (16 + j * 3);
            b.add(S.cyl, stone, u, .18, -far - .12, .35, .58, .35);
            b.add(S.ball, '#b8a697', u, .94, -far - .12, .43, .43, .43);
          }
        } else if (s === -1 && !th.snow) boat(b, x, -centre - .36, 3.16, '#ae4031', .21);
      }
    }
    // Ледяная кромка зимой, светлые гребни ряби в остальное время.
    for (const s of sides) for (let j = 0; j < 15; j++) {
      const y = th.snow ? r.range(.4, 1.5) * r.pick(sides) : r.range(-3, 3);
      const v = th.snow ? Math.sign(y) * (3.77 - Math.abs(y) * .42) : y;
      const u = s * r.pick([r.range(3.57, 6.43), r.range(14, 21)]);
      b.add(S.cyl, th.snow ? '#e1ecf3' : '#8cc1ca', u, -.698, -centre + v, r.range(.24, 1.33), .015, th.snow ? r.range(.32, .76) : .064, 0, r.range(-.22, .22));
    }
  }

  // Внешний ряд допускает полноценные дворы-колодцы с лицевым корпусом и флигелями.
  function courtyard(c, x, w) {
    const { b, th, decor: r } = c, wall = r.pick(th.walls);
    house(c, x, -3.1, w, 4.84, { wall, floors: 3, palace: true });
    house(c, x, -17.25, w, 5.34, { wall, floors: 2 });
    const depth = 8.92, z = -10.05;
    for (const s of sides) {
      const u = x + s * (w / 2 - .85);
      b.box(wall, u, 0, z, 1.7, 3.48, depth);
      for (const side of sides) facade(c, u + side * .85, z, side * pi / 2, depth, 3, 1.09, wall, false, false, true);
      roof(c, u, z, 1.7, depth, 3.48, true);
    }
    b.box(th.grass, x, .01, z, w - 4.6, .07, 5.85);
    for (const s of sides) tree(b, th, r, x, z + s * 1.68, .69);
    b.box(th.stone, x, 0, z, w - 3.68, .1, .87);
  }
  function columnSquare({ b, th }) {
    b.add(S.disc, th.stoneD, 0, .08, 0, 3.54, .18, 3.54);
    b.add(S.disc, th.walk, 0, .26, 0, 3.05, .16, 3.05);
    b.box('#73544c', 0, .4, 0, 1.43, .85, 1.43);
    b.box(iron, 0, 1.25, 0, 1.59, .25, 1.59);
    b.add(taper, '#a15840', 0, 1.5, 0, .83, 4.12, .83);
    b.box(iron, 0, 5.62, 0, .96, .19, .96);
    b.add(taper, iron, 0, 5.81, 0, .44, .74, .44);
    b.add(S.ball, iron, 0, 6.62, 0, .23, .23, .23);
    for (const s of sides) b.add(S.leaf, copper, s * .22, 6.57, -.17, .18, .77, .43, 0, 0, -s * .56);
    cross(b, .33, 5.91, .21, 1.4);
  }
  function square(c, x, w, main, i) {
    const { b, th, decor: r } = c;
    b.box(th.stone, x, 0, -BLOCK / 2, w, .045, BLOCK - .9);
    const scale = main ? .92 : 1.5;
    if (main) {
      const landmarkByDistrict = { old: admiralty, sunset: theatre, island: isaac, night: exchange };
      landmark(c, x, -10.5, scale, i === 2 ? landmarkByDistrict[th.district] : i % 2 ? columnSquare : theatre);
    } else if (i % 4 === 1) {
      house(c, x, -10.5, w - .17, 9.94, { floors: 3, wall: '#65b399', baroque: true });
    } else landmark(c, x, -10.5, scale, columnSquare);
    for (const end of sides) {
      const v = -10.5 + end * 7.24;
      b.box(th.grass, x, .03, v, w - 1.04, .1, 2.45);
      for (const s of sides) tree(b, th, r, x + s * w * .23, v, .88);
    }
  }
  function waterfront(c, x, w, i, start, outer) {
    const { th, decor: r } = c;
    const isle = th.district === 'island', petro = th.district === 'sunset';
    if (c.menu && i === 3 && outer) {
      if (x < 0 && th.district === 'old') house(c, x, -3.84, w, 5.68, { floors: 3, wall: '#69b89f', baroque: true });
      else landmark(c, x, -3.72, 1.2, x < 0 ? isaac : admiralty);
    } else if (x < 0 && !outer && (start || c.menu && i === 3)) {
      if (petro) house(c, x, -3.66, w, 5.75, { floors: 4, tower: true, wall: '#cc8659' });
      else landmark(c, x, -3.69, .93, isle ? exchange : th.district === 'night' ? theatre : isaac);
    } else if (c.menu && i === 3 && !outer && x > 0 && !isle) {
      for (const s of sides) rostral(c.b, x + s * 1.17, -4.43);
      for (const s of sides) tree(c.b, th, r, x + s, -1.96, .73);
    } else if (outer && x > 0 && start && !petro) {
      landmark(c, x, -3.7, 1.09, isle ? admiralty : exchange);
    } else {
      house(c, x, -3.51, w, 5.77, { floors: outer ? 3 : 2, board: start && x > 0 && !outer, tower: petro && (!start || outer), shop: !start, wall: start && x > 0 && !outer ? '#76b4a1' : r.pick(th.walls) });
    }
    if (!start && !c.menu && !outer && x < 0 && i % 2) {
      for (const k of sides) tree(c.b, th, r, x + k * 1.14, -18.57, 1.05);
      rostral(c.b, x, -17.32);
    } else if (outer && x < 0 && !petro && !c.menu) {
      house(c, x, -18.4, w, 3.69, { floors: 2, wall: '#72bea8', baroque: true });
    } else house(c, x, -18.4, w, 3.69, { floors: 2, palace: x < 0 && !petro, tower: petro && x > 0 });
  }
  // Улица продолжается и за спиной курьера на высоком экране.
  function approach(c, half) {
    const { b, th } = c;
    b.box(th.ground, 0, -.26, 19, 2 * half, .26, 38);
    for (const x of STREETS) {
      b.box(th.walk, x, -.01, 19, GAP, .07, 38);
      b.box(th.road, x, 0, 19, 4.2, .08, 38);
      for (let z = 1.8; z < 38; z += 3.2) b.box('#f4ead6', x, .076, z, .14, .02, 1.45);
      for (const s of sides) b.box(th.curb, x + s * 2.16, 0, 19, .14, .13, 38);
    }
    for (const s of sides) {
      const x = 5 * s;
      b.box(th.grass, x, 0, 12.7, 3.8, .12, 14.5);
      b.box(th.walk, x, .12, 12.7, 1, .03, 14.5);
      for (let j = 0; j < 3; j++) for (const t of sides) tree(b, th, c.decor, x + t * 1.28, 6.28 + j * 3.55, .82);
      for (const t of sides) b.box(iron, x + t * 1.02, .18, 8.19, .48, .47, 1.72);
      lamp(c, x, 3.83, -s);
      house(c, x, 25.7, 4.18, 11, { far: true });
      house(c, s * 16.8, 10.83, 7.6, 12.32, { far: true });
    }
  }

  // На какой стороне улицы есть карниз у точки падения льда.
  const garden = (i, s) => i % 5 === (s < 0 ? 1 : 4);
  const plaza = (i, s) => s === 1 && i % 5 === 2;
  const outerHouse = i => i % 4 === 0 || i % 4 === 3;
  function eaves(i, k, plan, seed) {
    if (canal(i, plan, seed)) return 0;
    for (const side of [1, -1]) {
      const row = k * 2 - 2 + side;
      if (Math.abs(row) === 3 ? outerHouse(i) : !plaza(i, row) && !garden(i, row)) return side;
    }
    return 0;
  }
  function block(c, i, plan, half, seed) {
    const { b, th } = c, first = plan.start || i === 3;
    const key = seed * 1031 + i * 271;
    const wet = canal(i, plan, seed);
    c.decor = rng(key);
    if (plan.start) approach(c, half);
    if (wet) embankment(c, half, plan, first);
    for (const s of sides) {
      const r = c.decor = rng(key + s * 337);
      const x = s * 5, w = 10 - GAP - .22;
      const petro = th.district === 'sunset', tower = petro || r.chance(.18);
      if (wet) waterfront(c, x, w, i, plan.start, false);
      else if (plaza(i, s)) square(c, x, w, true, i);
      else if (garden(i, s)) park(c, x, -BLOCK / 2, w, BLOCK - 1);
      else {
        const n = r.pick([2, 3]), stride = 19.8 / n;
        for (let j = 0; j < n; j++) {
          const z = -.63 - stride * (j + .5);
          house(c, x, z, w, stride - .29, { floors: j === n - 1 ? 2 : r.pick([2, 3, 3, 4]), tower: tower && j === 0, shop: j === 0 && !plan.feats[s > 0 ? 1 : 0] });
        }
      }
      const outer = 7.6, a = s * (13 + outer / 2);
      if (wet) waterfront(c, a, outer, i, plan.start, true);
      else if (i % 4 === (s > 0 ? 1 : 2)) courtyard(c, a, outer);
      else if (i % 4 === (s > 0 ? 2 : 1)) square(c, a, outer, false, i);
      else {
        house(c, a, -5.7, outer, 10.1, { tower: petro, palace: !petro, floors: 3 });
        house(c, a, -15.75, outer, 9.25, { floors: 2 });
      }
      // Дальняя застройка масштабируется с шириной окна. Свой генератор
      // сохраняет планировку и трафик при повороте телефона.
      for (let edge = 20.86; edge < half; edge += 11) {
        const x = s * (edge + 1.87);
        if (!wet) {
          b.box(th.road, x, .002, -11, 3.34, .05, 22);
          parked(b, x, -5.35, r);
          if (r.chance(.64)) parked(b, x, -16.35, r);
        }
        for (const end of sides) {
          const z = -10.5 + end * (wet ? 7.42 : 5);
          house(c, s * (edge + 7.34), z, 6.9, wet ? 4.76 : 9.53, { far: true, floors: 3 });
        }
      }
    }
    if (plan.start) {
      const board = sign('ПРОДУКТЫ', 3.55, '#15524b', '#ffedb9');
      board.position.set(5, 3.26, -.43); c.grp.add(board);
      for (let i = 0; i < 7; i++) b.add(S.box, i % 2 ? '#f0d093' : '#226859', 2.66, 1.34, -2 - i * .55, .74, .1, .55, 0, 0, .28);
      for (let i = 0; i < 4; i++) {
        const z = -2.31 - i * .91;
        b.box('#b47e50', 2.54, .08, z, .54, .42, .81);
        b.box(['#dd5145', '#efa339', '#85aa40', '#efc34d'][i], 2.54, .5, z, .46, .13, .73);
      }
    }
  }
  return { canal, eaves, ground, block, lamp };
};
