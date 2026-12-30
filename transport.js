// Уличный транспорт Ленинграда конца 1980-х. Нос в +X, высота по Y.
// Модели вписаны в игровые габариты. Геометрия каждой расцветки общая для всех машин.
const LeningradTransport = ({ T, S, K, flat, custom, LANES, STREETS, ROAD, cached, mesh }) => {
  const sides = [-1, 1], pi = Math.PI;
  const tyre = '#191c21', black = '#212831', glass = '#293f52', chrome = '#c9d1ce';
  const milk = '#fff1cb', white = '#ede9d9', red = '#b53527', blue = '#256096';
  const head = '#fff4bd', tail = '#b81f14', amber = '#fc8b14';
  const cylinder = flat(new T.CylinderGeometry(.5, .5, 1, 10).translate(0, .5, 0));
  const circle = flat(new T.CircleGeometry(.5, 12));
  const panel = flat(new T.PlaneGeometry(1,1));
  // Тонкие накладки вместо объёмных деталей на бортах.
  function side(b, s, color, x, y, z, w, h, kind = K.car) {
    b.add(panel, color, x, y, s*z, w, h, 1, 0, s < 0 ? pi : 0, 0, kind);
  }
  function end(b, s, color, x, y, z, w, h, kind = K.car, plate = panel) {
    b.add(plate, color, x*s, y, z, w, h, 1, 0, s*pi/2, 0, kind);
  }
  function round(b, s, x, y, z, d, color) {
    end(b, s, chrome, x, y, z, d+.055, d+.055, K.car, circle);
    end(b, s, color, x+.008, y, z, d, d, K.lamp, circle);
  }
  function rod(b, color, x, y, toX, toY, z, d, width=d) {
    const dx = toX-x, dy = toY-y;
    b.add(S.box, color, (x+toX)/2, (y+toY-d)/2, z, Math.hypot(dx,dy), d, width, 0, 0, Math.atan2(dy,dx));
  }
  function wheels(b, xs, outer, d, hub = chrome) {
    for (const x of xs) for (const s of sides) {
      b.add(cylinder, tyre, x, d/2, s*(outer-.21), d, .21, d, s*pi/2);
      b.add(circle, hub, x, d/2, s*(outer+.005), d*.61, d*.61, 1, 0, s<0 ? pi : 0);
      b.add(circle, '#636b6a', x, d/2, s*(outer+.01), d*.28, d*.28, 1, 0, s<0 ? pi : 0);
    }
  }

  // Верх остекления уже пояса кузова. Плоские стёкла, стойки и скат лобового
  // стекла видны с высоты даже при минимальном качестве графики.
  function cabin(x0, x1, top0, top1, y, top, half, inset) {
    const p = [[x0,y,half],[x1,y,half],[top1,top,half-inset],[top0,top,half-inset]];
    const [a,b,c,d] = p, [e,f,g,h] = p.map(([x,y,z])=>[x,y,-z]);
    return custom([[a,b,c],[a,c,d],[f,e,h],[f,h,g],[b,f,g],[b,g,c],[e,a,d],[e,d,h]]);
  }
  const volga = {glass:cabin(-1.22,.93,-.7,.45,.83,1.35,.831,.11), back:-1.22, front:.93, aft:-.7, bow:.45, top:1.35, w:.831};
  const lada = {glass:cabin(-1.32,1.04,-.9,.55,.83,1.43,.816,.09), back:-1.32, front:1.04, aft:-.9, bow:.55, top:1.43, w:.816};
  const estate = {glass:cabin(-1.86,1.04,-1.69,.55,.83,1.46,.816,.09), back:-1.86, front:1.04, aft:-1.69, bow:.55, top:1.46, w:.816};
  const carPaint = [
    ['vaz2106','#b83726'], ['vaz2106','#84bac4'], ['vaz2106','#f3d9a1'], ['vaz2106','#ba681f'],
    ['vaz2104','#38668d'], ['vaz2104','#73885a'], ['gaz24','#252b35'], ['gaz24','#96a39d'],
    ['uaz469','#596444'], ['vaz2121','#ed732a']
  ];
  const taxiPaint = [['gaz24-taxi','#f6bc36']];
  // Две короткие полноприводные машины. У «Нивы» наклонный задний люк,
  // у УАЗа — съёмный брезентовый верх с боковыми окошками и запаска сзади.
  const jeepGlass = cabin(-1.6,.89,-1.59,.66,1.04,1.71,.834,.053);
  const nivaGlass = cabin(-1.77,.94,-1.39,.51,.94,1.52,.83,.10);
  function offRoad(b, army, paint, parked) {
    b.kind = K.car;
    const w = .854, rear = army ? 1.63 : 1.8, front = army ? 1.87 : 1.8;
    const top = army ? 1.71 : 1.52, belt = army ? 1.04 : .94;
    const canvas = '#96875e', trim = army ? black : chrome, axle = army ? 1.23 : 1.14;
    wheels(b, [-axle,axle], .916, army ? .79 : .71, army ? '#686b48' : chrome);
    b.rbox(paint,(front-rear)/2,.35,0,front+rear,belt-.35,w*2,.085,.043);
    b.add(army ? jeepGlass : nivaGlass, glass,0,0,0,1,1,1,0,0,0,K.glass);
    b.rbox(army ? canvas : paint, -.45,top-.032,0,army ? 2.4 : 2.03,army ? .212 : .132,
      army ? 1.69 : 1.55,.09,.04);
    // Капот, ободки фар, облицовка радиатора.
    b.rbox(paint,1.36,belt-.026,0,.98,army ? .123 : .065,army ? 1.05 : 1.52,.078,.024);
    end(b,1,black,front+.005,.729,0,1.604,.385);
    if (army) {
      for (let j=-4;j<=4;j++) end(b,1,paint,front+.015,.73,j*.105,.052,.373);
      b.add(cylinder,tyre,-1.62,1.04,0,.817,.318,.817,0,0,pi/2);
      end(b,-1,paint,1.948,1.04,0,.474,.474,K.car,circle);
      end(b,-1,black,1.956,1.04,0,.186,.186,K.car,circle);
      for (const x of [-1.25,-.53,.39]) b.box('#817554',x,1.906,0,.052,.026,1.537);
    } else {
      for (let j=-2;j<=2;j++) end(b,1,'#515961',front+.016,.711+j*.057,0,.91,.018);
      end(b,1,chrome,front+.018,.72,0,.087,.113);
      for (const z of [-.54,-.27,0,.27,.54]) b.box('#cd531e',-.43,1.618,z,1.64,.018,.021);
      for (let j=0;j<5;j++) b.box(black,1.04+.04*j,1.007,0,.019,.009,.87);
      end(b,-1,black,1.809,.857,0,.46,.05);
    }
    for (const s of sides) {
      // Стойки и двери, подножка и отдельные крылья над колёсами.
      const z = s*.839;
      // Наклон в двух плоскостях сохраняет контакт со стеклом до самой крыши.
      const dz = army ? .053 : .1, h = top - belt;
      for (const [a,t,width] of [[army ? .89 : .94,army ? .66 : .51,.083],
        [army ? -1.60 : -1.77,army ? -1.59 : -1.39,.145]]) {
        b.add(S.box, a < 0 && army ? canvas : paint, a,belt,z,width,Math.hypot(t-a,h,dz),.075,
          -s*Math.atan2(dz,h),0,-Math.atan2(t-a,Math.hypot(h,dz)));
      }
      b.add(S.box,army ? canvas : black,army ? -.042 : -.247,belt,z,.097,Math.hypot(h,dz),.052,-s*Math.atan2(dz,h));
      if (army) {
        b.box(canvas,-.82,1.03,z,.145,.70,.051);
        b.box(canvas,-1.085,1.04,z,1.08,.208,.056);
        b.box(canvas,-1.184,1.62,z,.83,.104,.056);
        b.box(canvas,-1.596,1.04,s*.666,.05,.69,.309);
        b.box(canvas,-1.619,1.048,0,.041,.19,1.531);
      }
      b.box(trim,0,.32,s*.86,1.44,.076,.143);
      b.box(paint,1.32,army ? .894 : .887,s*.695,1.05,.084,.418);
      for (const x of [-axle,axle]) {
        b.box(paint,x,army ? .8 : .735,s*.865,.901,.091,.13);
        for (const d of sides) rod(b,army ? paint : black,x+d*.422,army ? .84 : .785,x+d*.534,.395,s*.889,.068,.083);
      }
      b.box(black,.72,belt+.066,s*.892,.138,.117,.094);
      if (!parked) {
        for (const x of army ? [-.677,.104] : [-.135]) side(b,s,chrome,x,belt-.115,.868,.164,.045);
        side(b,s,black,army ? -.058 : -.253,.691,.863,.018,.534);
        if (!army) for (let j=0;j<3;j++) side(b,s,black,-1.489+j*.054,1.04,.859,.023,.123);
      }
      b.box(trim,s*((s>0 ? front : rear)+.042),.368,0,.145,.144,1.838);
      if (!army) for (const d of sides) b.box(black,s*1.847,.36,d*.818,.156,.163,.239);
      end(b,s,white,(s>0 ? front : rear)+.119,.446,0,.428,.109);
      round(b,1,front+.02,.729,s*.622,.23,head);
      end(b,1,amber,front+.023,.942,s*.687,.144,.085,K.lamp);
      if (!army) end(b,1,white,front+.025,.942,s*.546,.137,.085,K.lamp);
      end(b,-1,tail,rear+.014,.699,s*.643,army ? .17 : .325,.182,K.lamp);
      end(b,-1,amber,rear+.016,.8,s*.694,.15,.074,K.lamp);
    }
    b.kind = null;
  }
  function car(b, id, paint, parked=false) {
    if (id === 'uaz469' || id === 'vaz2121') return offRoad(b,id === 'uaz469',paint,parked);
    const taxi = id === 'gaz24-taxi', gaz = id === 'gaz24' || taxi, wagon = id === 'vaz2104';
    const a = gaz ? volga : wagon ? estate : lada;
    const w = gaz ? .91 : .875;
    b.kind = K.car;
    wheels(b, [-1.23,1.24], w+.023, .61);
    b.rbox(paint, 0,.26,0,3.8,.61,w*2, gaz ? .19 : .115,.06);
    b.add(a.glass, glass, 0,0,0,1,1,1,0,0,0,K.glass);
    b.rbox(paint,(a.aft+a.bow)/2,a.top-.03,0,a.bow-a.aft+.15,.125,1.51,.115,.045);
    for (const s of sides) {
      // Стойки, молдинги, зеркала и отбортовка капота.
      for (const [x,x1] of [[a.back,a.aft],[a.front,a.bow],[-.12,-.12]]) {
        const d = x<-.5 ? .105 : .062;
        const h = a.top-.83, dz = gaz ? .11 : .09;
        b.add(S.box, x===-.12 ? black : paint, x,.83,s*a.w,d,Math.hypot(x1-x,h,dz),.061,
          -s*Math.atan2(dz,h),0,-Math.atan2(x1-x,Math.hypot(h,dz)));
      }
      side(b,s,chrome,0,.57,w+.003,3.54,.041);
      b.box(chrome, (a.front+a.back)/2,.861,s*a.w,a.front-a.back,.035,.038);
      b.box(chrome, (a.aft+a.bow)/2,a.top+.018,s*.752,a.bow-a.aft,.029,.03);
      b.box(gaz ? chrome : black,.76,.93,s*(w-.018),.137,.105,.112);
      b.box(paint,1.43,.865,s*.65,.82,.018,.036);
      if (!parked) {
        for (const x of [-.79,.02]) side(b,s,chrome,x,.76,w+.005,.155,.04);
        side(b,s,black,-.11,.58,w+.004,.016,.48);
        side(b,s,amber,1.65,.684,w+.007,.115,.072);
      }
      if (wagon) {
        b.add(S.box,black,-1.03,.86,s*.815,.065,.603,.049,-s*.145);
        b.box(chrome,-.54,1.633,s*.658,1.76,.045,.045);
        for (const x of [-1.23,.14]) b.box(black,x,1.53,s*.658,.075,.132,.075);
      }
      const bumper = wagon ? '#323638' : chrome;
      b.box(bumper,s*1.918,.263,0,.16,.13,w*2+.005);
      b.box(black,s*1.982,.29,0,.034,.05,w*1.95);
      end(b,s,white,1.998,.33,0,.43,.115);
      end(b,-1,tail,1.912,.588,s*.585,wagon ? .225 : .362,wagon ? .35 : .18,K.lamp);
      end(b,-1,amber,1.916,.676,s*.58,.221,.067,K.lamp);
    }
    end(b,1,black,1.908,.612,0,1.64,.374);
    for (let i=0;i<4;i++) end(b,1,gaz ? chrome : '#58646d',1.915,.487+i*.079,0,gaz ? .944 : .677,.024);
    for (const s of sides) {
      if (gaz) round(b,1,1.92,.625,s*.64,.231,head);
      else if (wagon) end(b,1,head,1.923,.627,s*.583,.39,.2,K.lamp);
      else for (const z of [.444,.69]) round(b,1,1.92,.623,s*z,.172,head);
    }
    b.box(black,1.12,.87,0,.076,.026,.87);
    if (wagon) {
      for (let i=0;i<5;i++) b.box(chrome,-1.3+i*.38,1.61,0,.05,.05,1.37);
    }
    if (taxi) {
      b.box(black,-.08,1.445,0,.36,.076,.92);
      b.add(S.box,amber,-.08,1.52,0,.295,.178,.81,0,0,0,K.lamp);
      for (const s of sides) {
        for (let j=0;j<12;j++) side(b,s,tyre,-.91+j*.145,.706+(j%2)*.097,w+.012,.145,.1);
        for (let j=0;j<5;j++) end(b,s,black,.15-s*.08,1.584+(j%2)*.062,(j-2)*.143,.126,.069);
      }
      b.add(S.box,'#72cc74',.644,1.15,.55,.043,.075,.128,0,0,.69,K.lamp);
    }
    b.kind = null;
  }

  // Серийные микроавтобусы РАФ и бортовой грузовик с деревянным кузовом.
  const freight = [['raf2203',blue],['raf2203','#cc602e'],['gaz53','#5ca5bc'],['gaz53','#82a086']];
  const rafGlass = cabin(-2.39,2.29,-2.31,1.58,1,1.864,.967,.081);
  function minibus(b, stripe) {
    b.kind = K.car;
    wheels(b,[-1.42,1.54],1.017,.675);
    b.rbox(white,0,.276,0,4.83,.81,2,.122,.055);
    b.add(rafGlass,glass,0,0,0,1,1,1,0,0,0,K.glass);
    b.rbox(white,-.356,1.842,0,4.064,.156,1.885,.112,.053);
    for (const s of sides) {
      b.box(stripe,-.038,.763,s*.995,4.616,.203,.033);
      b.box(chrome,-.02,1.056,s*.981,4.612,.037,.046);
      b.box(black,2.41*s,.317,0,.165,.133,1.96);
      for (const x of [-2.32,-1.34,-.26,.706]) b.add(S.box,white,x,1.058,s*.968,.079,.81,.05,-s*.098);
      b.add(S.box,white,2.222,1.071,s*.961,.085,1.058,.061,-s*.097,0,.665);
      side(b,s,chrome,.483,.663,1.007,.205,.048);
      side(b,s,black,.71,.674,1.015,.021,.748);
      side(b,s,chrome,-.823,1.637,.925,2.853,.039);
      b.box(tyre,1.789,1.18,s*1.001,.133,.204,.088);
      end(b,-1,tail,2.42,.619,s*.817,.116,.395,K.lamp);
      round(b,1,2.43,.689,s*.692,.251,head);
      b.box(amber,2.377,.892,s*.816,.093,.092,.183);
      b.box(white,-.49,1.995,s*.697,3.54,.039,.043);
    }
    end(b,1,black,2.419,.665,0,1.105,.451);
    for (let i=0;i<4;i++) end(b,1,chrome,2.433,.524+i*.094,0,1.06,.023);
    end(b,-1,stripe,2.423,.864,0,1.456,.2);
    end(b,-1,black,2.428,.563,0,.511,.123);
    rod(b,black,2.27,1.035,1.582,1.88,0,.038);
    b.box(stripe,-.754,1.99,0,.814,.06,.858);
    b.box(white,-.754,2.043,0,.735,.057,.813);
    b.kind = null;
  }

  const cabGlass = cabin(.52,1.72,.56,1.466,1.092,1.88,.89,.074);
  function truck(b, paint) {
    const boards = '#557658', rail = '#304e46';
    b.kind = K.car;
    wheels(b,[-1.502,1.75],1.022,.855,'#4e585c');
    b.box(tyre,0,.407,0,4.86,.24,1.36);
    b.rbox(paint,1.074,.527,0,1.273,.687,1.884,.147,.079);
    b.rbox(paint,1.945,.794,0,.959,.473,1.425,.085,.081);
    b.add(cabGlass,glass,0,0,0,1,1,1,0,0,0,K.glass);
    b.rbox(paint,1.017,1.803,0,1.214,.214,1.804,.12,.083);
    for (const s of sides) {
      b.box(paint,.558,1.093,s*.854,.134,.759,.104);
      rod(b,paint,1.677,1.21,1.471,1.88,s*.859,.083);
      b.rbox(paint,1.916,.743,s*.828,1.021,.307,.36,.081,.086);
      b.box(tyre,1.596,1.394,s*.968,.142,.222,.082);
      side(b,s,chrome,.796,1.066,.951,.213,.047);
      round(b,1,2.441,.883,s*.775,.236,head);
      end(b,-1,tail,2.473,.598,s*.869,.145,.116,K.lamp);
    }
    end(b,1,white,2.431,.926,0,1.29,.544);
    for (let j=0;j<11;j++) end(b,1,black,2.444,.918,(j-5)*.11,.056,.41);
    b.box('#646963',2.399,.419,0,.187,.158,1.992);
    b.box(rail,-1.07,.62,0,2.789,.182,2.026);
    for (let i=0;i<3;i++) {
      const y = .816+i*.186;
      for (const s of sides) {
        b.box(boards,-1.063,y,s*.961,2.764,.163,.098);
        b.box(boards,-1.063+s*1.358,y,0,.088,.163,1.87);
        b.box(rail,-2.25+i*1.194,.778,s*1.009,.066,.619,.049);
      }
    }
    for (let i=0;i<5;i++) {
      const x=-1.935+i%3*.855, z=i<3 ? .433 : -.42, y=i===3 ? 1.563 : 1.291;
      b.box(i%2 ? '#b47d42' : '#d6a467',x,.813,z,.792,y-.813,.758);
      for (const s of sides) b.box('#efd295',x+s*.21,y,z,.073,.029,.743);
    }
    b.kind = null;
  }
  function van(b, id, paint) {
    if (id === 'raf2203') minibus(b,paint);
    else truck(b,paint);
  }

  // ИЖ. У колёс открытые обода, в профиль видны бак, вилка и низкие глушители.
  const bikes = [['izh','#bd3030'],['izh','#407483'],['izh','#933126']];
  function bike(b, id, paint) {
    b.kind = K.car;
    for (const x of [-.748,.752]) {
      b.add(S.cyl,tyre,x,.334,-.081,.668,.162,.668,pi/2);
      for (const s of sides) {
        b.add(circle,chrome,x,.334,s*.082,.486,.486,1,0,s<0 ? pi : 0);
        b.add(circle,'#52595b',x,.334,s*.084,.379,.379,1,0,s<0 ? pi : 0);
      }
    }
    b.rbox(paint,-.716,.592,0,.681,.138,.302,.073,.06);
    b.rbox(black,-.429,.68,0,.804,.143,.4,.061,.048);
    b.add(S.ball,paint,.165,.799,0,.77,.44,.47);
    b.box('#737773',.073,.35,0,.399,.376,.39);
    b.add(cylinder,chrome,.481,.936,0,.288,.243,.288,0,0,-pi/2);
    round(b,1,.729,.936,0,.223,head);
    end(b,-1,tail,1.067,.647,0,.164,.087,K.lamp);
    b.box(chrome,.414,1.062,0,.067,.057,.857);
    for (const s of sides) {
      const z = s*.148;
      rod(b,chrome,.764,.328,.416,1.095,z,.058);
      rod(b,chrome,-.961,.291,.101,.251,s*.24,.098);
      rod(b,'#38414c',-.29,.861,.173,.677,s*.264,.192,.172);
      rod(b,'#38414c',.173,.677,.022,.408,s*.254,.143);
      b.box(black,.098,.327,s*.264,.268,.108,.122);
      rod(b,'#613a2a',-.19,1.314,.124,1.094,s*.258,.16,.154);
      rod(b,'#613a2a',.124,1.094,.405,1.113,s*.282,.139,.141);
      b.add(S.ball,black,.424,1.104,s*.301,.151,.138,.151);
    }
    b.add(S.cap,'#714931',-.31,.724,0,.47,.763,.584,0,0,-.31,K.plain);
    b.add(S.ball,white,.017,1.6,0,.521,.513,.49);
    b.add(S.ball,glass,.148,1.58,0,.339,.312,.442,0,0,0,K.glass);
    b.box(red,-.026,1.841,0,.208,.027,.063);
    b.kind = null;
  }

  // На линии ходит один тип городского транспорта. Окраска и силуэт
  // крыши различимы сверху, а указатели маршрута и двери видны сбоку.
  const roads = [LANES.carNear, LANES.carFar];
  const tracks = [LANES.tramNear, LANES.tramFar];
  const lines = [
    { id:'lm68m', paint:'#be3026', band:milk, roof:'#d1c7af', number:'6', tram:true, door:0 },
    { id:'ikarus260', paint:'#ee971c', band:black, roof:'#eed593', number:'24', door:0 },
    { id:'ziu9', paint:blue, band:white, roof:'#e6e1d4', number:'10', trolley:true, door:0 },
    { id:'liaz677', paint:'#f0b622', band:milk, roof:milk, number:'7', door:2.63 }
  ].map(line => ({ ...line, lanes: line.tram ? tracks : roads }));
  const route = (seed, i) => lines[((seed+i) >>> 0) % lines.length];
  const wireY = 3.96, railGap = .624, railY = .115, poleGap = .361;
  function collector(b, line, y) {
    // Считаем высоту токоприёмника от поверхности рельса или асфальта.
    const top = wireY - (line.tram ? railY : .06);
    if (line.tram) {
      b.box('#646c69',1.208,y,0,1.596,.102,.976);
      for (const s of sides) {
        const z = s*.34;
        for (const t of sides) {
          const x = 1.208+t*1.107;
          rod(b,black,1.208,y+.096,x,(top+y)/2,z,.06);
          rod(b,black,x,(top+y)/2,1.208,top-.058,z,.052);
        }
        b.box(black,1.208+s*1.107,(top+y)/2-.028,0,.065,.055,.726);
      }
      b.box(chrome,1.208,top-.092,0,.16,.069,1.365);
      b.box(black,1.208,top-.028,0,.119,.028,1.266);
    } else {
      b.box('#67757c',.696,y,0,1.123,.175,1.17);
      for (const s of sides) {
        const z = s*poleGap;
        rod(b,blue,.945,y+.191,-.578,y+.591,z,.096);
        rod(b,black,-.578,y+.591,-3.501,top-.037,z,.062);
        rod(b,'#555964',-3.501,top-.049,-3.639,y,z,.022);
        b.box(black,-3.491,top-.061,z,.31,.06,.098);
        end(b,-1,black,3.664,.781,z,.324,.324,K.car,circle);
        end(b,-1,chrome,3.671,.781,z,.219,.219,K.car,circle);
      }
    }
  }
  // Номер на светлом трафарете. Сегменты входят в общую сетку.
  function board(b, line, doorSide) {
    const number = line.number, y = 2.096;
    for (const s of sides) end(b,s,black,3.645,y,0,1.018,.31);
    const segments = {0:'abcdef', 1:'bc', 2:'abged', 4:'fgbc', 6:'afgecd', 7:'abc'};
    const strokes = {a:[0,1,1,0], b:[.5,.5,0,1], c:[.5,-.5,0,1], d:[0,-1,1,0],
      e:[-.5,-.5,0,1], f:[-.5,.5,0,1], g:[0,0,1,0]};
    for (let i=0;i<number.length;i++) {
      for (const k of segments[number[i]]) {
        const [u,v,w,h] = strokes[k], x = (i-(number.length-1)/2)*.185+u*.098;
        for (const s of sides) end(b,s,milk,3.657,y+v*.097,-s*x,w*.098+.033,h*.097+.033,K.lamp);
        side(b,doorSide,milk,1.679+x,1.726+v*.097,1.085,w*.098+.033,h*.097+.033,K.lamp);
      }
    }
  }
  function transit(b, line, doorSide) {
    const {paint,band,roof,tram,trolley} = line;
    const liaz=line.id==='liaz677', ikarus=line.id==='ikarus260';
    const y = tram ? 2.54 : liaz ? 2.46 : 2.372;
    const edge = liaz ? .275 : tram ? .16 : .099;
    b.kind = K.car;
    // Оси не попадают в проёмы складных дверей, даже у двухдверного ЛиАЗа.
    const axles = tram ? [-1.992,-1.294,1.294,1.992] : liaz ? [-1.59,1.59] : [-1.92,1.92];
    // Центр колеса отстоит от его внешней грани на половину толщины.
    wheels(b,axles,tram ? railGap+.105 : 1.063,tram ? .604 : .791,tram ? '#67706c' : chrome);
    b.rbox(paint,0,.334,0,7.263,y-.513,2.089,edge,.077);
    b.rbox(roof,0,y-.244,0,7.271,.244,2.09,edge,.114);
    if (tram) b.box('#444848',0,.241,0,6.531,.19,1.825);
    for (const s of sides) {
      // Стёкла отделены стойками. Ночью загорается салон, но ветровое стекло остаётся тёмным.
      side(b,s,band,0,1.584,1.048,6.973,1.19);
      side(b,s,ikarus ? tyre : paint,0,1.116,1.051,6.972,.065);
      side(b,s,liaz ? '#d66921' : band,0,.562,1.052,6.989,tram ? .147 : .082);
      for (let j=0;j<7;j++) {
        const x = (j-3)*.959;
        side(b,s,black,x,1.589,1.053,.925,.821);
        side(b,s,'#dbad6c',x,1.586,1.056,.842,.733,K.lit+.21);
        side(b,s,tyre,x,1.772,1.059,.899,.044);
        if (tram||liaz) side(b,s,tyre,x,1.85,1.061,.03,.178);
      }
      end(b,s,band,3.636,1.561,0,1.826,1.067);
      end(b,s,glass,3.638,1.556,0,1.737,.801,K.glass);
      end(b,s,black,3.643,1.555,0,.057,.839);
      end(b,s,tram ? milk : tyre,3.644,.446,0,1.944,.126);
      end(b,s,white,3.652,.553,0,.436,.115);
      for (const t of sides) {
        const z = t*.742;
        end(b,s,amber,3.65,2.089,z,.113,.082,K.lamp);
        if (s<0) end(b,-1,tail,3.65,.772,z,.172,.252,K.lamp);
        else if (ikarus) end(b,1,head,3.657,.766,z,.267,.154,K.lamp);
        else round(b,1,3.64,.78,z,.194,head);
      }
    }
    const doors = liaz ? [-2.635,2.63] : [-2.847,0,2.847];
    for (const x of doors) {
      const w = liaz ? 1.187 : .957;
      side(b,doorSide,black,x,1.222,1.066,w,1.743);
      for (let j=0;j<4;j++) {
        const u=x+(j-1.5)*(w-.07)/4;
        side(b,doorSide,ikarus ? '#343434' : line.band,u,1.202,1.071,w/4-.045,1.624);
        side(b,doorSide,glass,u,1.524,1.079,w/4-.083,.856,K.glass);
        if (ikarus) side(b,doorSide,'#98a3ac',u,.816,1.079,w/4-.078,.362,K.glass);
      }
      side(b,doorSide,chrome,x,.374,1.081,w-.059,.057);
    }
    side(b,doorSide,tyre,1.679,1.726,1.069,.569,.284);
    board(b,line,doorSide);
    if (ikarus || liaz) {
      end(b,1,black,3.642,.823,0,1.053,.347);
      for (let j=0;j<4;j++) end(b,1,chrome,3.65,.687+j*.085,0,1.012,.024);
    } else end(b,1,band,3.651,.803,0,.804,.071);
    // Вентиляционные люки, реостатные решётки, пантограф или штанги.
    for (const x of tram ? [-2.692,-1.676,2.851] : trolley ? [-2.497,2.397] : [-2.277,0,2.277]) {
      b.box('#6e7877',x,y-.01,0,.743,.058,1.076);
      b.box(ikarus ? '#f8eaca' : roof,x,y+.042,0,.682,.069,.994);
      b.box('#919694',x-.291,y+.11,0,.069,.021,.959);
    }
    if (tram || trolley) {
      b.box('#576160',-.594,y,0,.998,.199,1.325);
      for (let i=0;i<7;i++) b.box(chrome,-.994+i*.132,y+.191,0,.059,.046,1.312);
      collector(b,line,y);
    }
    b.kind = null;
  }

  // На месте автомобильной улицы — обособленное полотно. На переездах
  // рельсы идут вровень с настилом, между ними и снаружи лежат шпалы.
  function tramway(b, half, snow) {
    const mid = (tracks[0]+tracks[1])/2;
    b.add(S.box,snow ? '#bac3c8' : '#736e61',0,0,-mid,half*2,.056,4.9,0,0,0,snow ? K.snow : K.gravel);
    for (const x of STREETS) {
      b.add(S.box,snow ? '#c1cbd4' : '#a9a49a',x,.071,-mid,ROAD+.34,.029,4.9,0,0,0,K.paving);
    }
    for (const u of tracks) {
      for (let i=-Math.floor(half/.71); i<=Math.floor(half/.71); i++) {
        const x = i*.71;
        if (STREETS.some(street=>Math.abs(x-street) < ROAD/2+.27)) continue;
        b.box(snow ? '#929da6' : '#493932',x,.054,-u,.212,.034,1.919);
      }
      for (const s of sides) {
        const z = -u+s*railGap;
        b.box('#302b2b',0,.087,z,half*2,.017,.155);
        b.box('#c3c4bd',0,.104,z,half*2,railY-.104,.078);
      }
    }
  }

  // Путь и контактная сеть строятся один раз вместе с улицей. Для рельсового
  // транспорта середина колеи совпадает с серединой полосы.
  function street(b, line, half, snow) {
    if (!line.tram && !line.trolley) return;
    b.kind = K.car;
    if (line.tram) tramway(b, half, snow);
    for (const lane of line.lanes) {
      for (const s of line.tram ? [0] : sides)
        b.box('#30363c',0,wireY,-lane+s*poleGap,half*2,.031,.034);
    }
    for (const s of sides) for (let x=7.186; x<half; x+=17) {
      // Столбы у тротуаров, вдали от павильонов и пешеходных переходов.
      for (const t of sides) {
        const z = -26+t*3.913;
        b.add(S.cyl,'#515a59',x*s,.014,z,.134,4.417,.134);
        b.add(S.cyl,'#373f45',x*s,.023,z,.232,.683,.232);
        b.add(S.cyl,chrome,x*s,4.39,z,.149,.134,.149);
      }
      b.box('#484f57',x*s,4.207,-26,.039,.037,7.828);
      for (const lane of line.lanes)
        for (const t of line.tram ? [0] : sides) b.box('#424849',x*s,wireY,-lane+t*poleGap,.043,.254,.052);
    }
    b.kind = null;
  }

  // Классы соответствуют логике движения и столкновений в сохранённых заказах.
  const VEH = {
    car:     { hl:2,   hw:.95, dmg:26, paints:carPaint,  make:car },
    taxi:    { hl:2,   hw:.95, dmg:26, paints:taxiPaint, make:car },
    van:     { hl:2.5, hw:1.05,dmg:32, paints:freight,   make:van },
    bus:     { hl:3.7, hw:1.1, dmg:38 },
    tram:    { hl:3.7, hw:1.1, dmg:38, y:railY },
    scooter: { hl:1.1, hw:.45, dmg:16, paints:bikes,     make:bike }
  };
  function vehicle(type, r, line, doorSide) {
    const spec = VEH[type];
    // Всегда одна выборка, чтобы модель не сдвигала следующие машины в потоке.
    const roll = r();
    if (type === 'bus' || type === 'tram') {
      const o = mesh(cached('transit:'+line.id+':'+doorSide,b=>transit(b,line,doorSide)));
      o.userData = {model:line.id, door:line.door, doorSide, electric:!!(line.tram||line.trolley)};
      return o;
    }
    const [id,paint] = spec.paints[Math.floor(roll*spec.paints.length)];
    const o = mesh(cached('auto:'+id+paint,b=>spec.make(b,id,paint)));
    o.userData.model = id;
    return o;
  }
  function parked(b, x, z, r) {
    b.at(x,0,z,pi/2*r.pick(sides));
    const [id,paint] = r.pick(carPaint);
    car(b,id,paint,true);
    b.at();
  }
  return { VEH, vehicle, parked, route, street };
};
