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
  function side(b, s, color, x, y, z, w, h, kind = K.car, plate = panel) {
    b.add(plate, color, x, y, s*z, w, h, 1, 0, s < 0 ? pi : 0, 0, kind);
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
  // Штампованные панели строим по сечениям. Заодно в той же сетке задаём
  // затемнение под порогами, плавный переход на крышу и оттенок отражения в стёклах.
  // Все размеры в ключах — константы модели, случайных чисел и координат улицы здесь нет.
  const shapes = new Map();
  function shape(key, build) {
    if (!shapes.has(key)) shapes.set(key, build());
    return shapes.get(key);
  }
  function skin(rows) {
    const faces = [], count = rows[0].length, last = rows[rows.length-1];
    for (let k=1;k<rows.length;k++) {
      const a=rows[k-1], c=rows[k];
      for (let j=0;j<count;j++) {
        const h=(j+1)%count;
        faces.push([a[j],c[j],c[h]],[a[j],c[h],a[h]]);
      }
    }
    for (let j=1;j<count-1;j++) {
      faces.push([rows[0][0],rows[0][j],rows[0][j+1]], [last[0],last[j+1],last[j]]);
    }
    return custom(faces);
  }
  // Горизонтальные срезы: высота, задний и передний края, полуширина, скругление.
  function shell(b, color, rows, kind=K.car) {
    const g=shape('h'+rows.join('/'),()=>skin(rows.map(([y,a,f,w,r,d=r])=>[
      [a,y,-w+d],[a+.29*r,y,-w+.29*d],[a+r,y,-w],[f-r,y,-w],
      [f-.29*r,y,-w+.29*d],[f,y,-w+d],[f,y,w-d],[f-.29*r,y,w-.29*d],
      [f-r,y,w],[a+r,y,w],[a+.29*r,y,w-.29*d],[a,y,w-d]
    ])));
    b.add(g,color,0,0,0,1,1,1,0,0,0,kind);
  }
  // Нижняя часть кузова огибает настоящие колёсные ниши, включая вид со стороны днища.
  function body(b,color,a,f,w,sill,belt,axles,d,corner=.085) {
    const g=shape('b'+[a,f,w,sill,belt,...axles,d,corner],()=>{
      const rows=[];
      const section=(x,bottom,half)=>rows.push([
        [x,bottom,-half+.033],[x,bottom,half-.033],[x,bottom+.033,half],
        [x,belt-.047,half],[x,belt,half-.05],[x,belt,-half+.05],
        [x,belt-.047,-half],[x,bottom+.033,-half]
      ]);
      section(a,sill+.04,w-corner);
      section(a+corner*.45,sill,w-corner*.16);
      const r=d*.5+.036;
      for(const x of axles) {
        section(x-r-.02,sill,w);
        for(let i=0;i<=10;i++) {
          const t=i*pi/10;
          section(x-r*Math.cos(t),Math.max(sill+.01,d*.5+r*Math.sin(t)),w);
        }
        section(x+r+.02,sill,w);
      }
      section(f-corner*.45,sill,w-corner*.16);
      section(f,sill+.04,w-corner);
      const mesh=skin(rows);
      mesh.a=Float32Array.from({length:mesh.p.length/3},(_,i)=>
        .62+.38*Math.min(1,Math.max(0,(mesh.p[3*i+1]-sill)/(belt-sill))));
      return mesh;
    });
    b.add(g,color,0,0,0);
    b.box(tyre,(a+f)/2,sill-.022,0,f-a-.31,.18,2*w-.54);
  }
  const rivet=flat(new T.CircleGeometry(.5,6));
  const tyreMesh=flat(new T.CylinderGeometry(.5,.5,1,18).translate(0,.5,0));
  const arch=flat(new T.RingGeometry(.52,.56,12,1,0,pi));
  function wheels(b, xs, outer, d, hub=chrome, style='steel') {
    const simple=b.lo || style==='rail', caps=style==='cap';
    for (const x of xs) for (const s of sides) {
      const angle=s<0?pi:0, y=d*.5;
      const dot=(color,diam,z,dx=0,dy=0,g=circle)=>
        b.add(g,color,x+dx,y+dy,s*(outer+z),diam*d,diam*d,1,0,angle);
      b.add(simple?cylinder:tyreMesh,tyre,x,y,s*(outer-.211),d,.211,d,s*pi/2);
      if(style==='rail'){dot(hub,.49,.004);continue;}
      dot('#34363a',.817,.002);
      dot(hub,.635,.005);
      dot('#474e53',.509,.007);
      dot(hub,caps ? .473 : .374,.009);
      dot(caps?'#faf9ee':'#444b4c',caps ? .243 : .22,.012);
      if(caps) dot('#858b85',.111,.014);
      if (simple) continue;
      const count=style==='truck'?8:6;
      for(let j=0;j<count;j++){
        const t=2*pi*j/count;
        dot(caps?tyre:'#262628',caps ? .054 : .083,.014,d*.235*Math.cos(t),d*.235*Math.sin(t),rivet);
      }
      if(style!=='truck' || x>0) b.add(arch,style==='army'?'#46503b':'#414345',x,y,s*(outer-.009),d,d,1,0,angle);
    }
  }
  const windowTint='#425f72';
  // Четыре откоса кабины. Вершины идут от нижней кромки к крыше.
  function cabin(x0,x1,top0,top1,y,top,half,inset) {
    const p=[[x0,y,half],[x1,y,half],[top1,top,half-inset],[top0,top,half-inset]];
    const [a,b,c,d]=p, [e,f,g,h]=p.map(([x,y,z])=>[x,y,-z]);
    const q=custom([[a,b,c],[a,c,d],[f,e,h],[f,h,g],[b,f,g],[b,g,c],[e,a,d],[e,d,h]]);
    q.a=Float32Array.from({length:q.p.length/3},(_,i)=>q.p[3*i+1]>y+.01?1.52:.33);
    return q;
  }
  // На наклонном лобовом стекле полоски не отрываются от поверхности.
  function windshield(b,x0,x1,y0,y1,w,rear=false,split=false) {
    const dir=rear?-1:1, h=y1-y0;
    const pane=(u,v)=>[x0+(x1-x0)*v+.009*dir,y0+h*v,w*u];
    const g=shape('w'+[x0,x1,y0,y1,w,dir],()=>{
      const strip=(a,c,width,lo,hi)=>{
        const p=[pane(a,lo),pane(a+width,lo),pane(c+width,hi),pane(c,hi)];
        if(!rear)p.reverse();
        return [[p[0],p[1],p[2]],[p[0],p[2],p[3]]];
      };
      return custom([...strip(-.83,-.47,.175,.1,.91),...strip(-.588,-.228,.054,.1,.91)]);
    });
    b.add(g,'#6c8c9f',0,0,0,1,1,1,0,0,0,K.glass);
    const length=Math.hypot(x0-x1,h);
    if (split) b.add(S.box,tyre,x0,y0,0,.035,length,.049,0,0,Math.atan2(x0-x1,h));
    if(!rear && !b.lo) for(const s of sides) {
      const z=w*(s*.48);
      b.add(S.box,tyre,x0+(x1-x0)*.155+.018,y0+h*.155,z,.027,.024,w*.755,-.089,0,Math.atan2(x0-x1,h));
      b.box(black,x0+.01,y0-.017,z+w*.33,.065,.051,.056);
    }
  }
  function pillar(b,s,x,x1,y,top,w,inset,width,color) {
    // Кромки стойки заканчиваются в плоскостях пояса и крыши даже при сильном наклоне.
    const key='p'+[s,x,x1,y,top,w,inset,width];
    const g=shape(key,()=>{
      const section=(a,h,z,d)=>[[a-d,h,z-.025],[a+d,h,z-.025],[a+d,h,z+.025],[a-d,h,z+.025]];
      return skin([section(x,y,w*s,width*.5),section(x1,top,(w-inset)*s,width*.46)]);
    });
    b.add(g,color,0,0,0);
  }
  function plate(b,dir,x,y,w=.45) {
    end(b,dir,black,x,y,0,w+.028,.138);
    end(b,dir,'#e0dfd1',x+.005,y,0,w,.115);
    if (!b.lo) for(const j of [-3,-2,-1,0,1,2,3])
      end(b,dir,black,x+.009,y,j*w*.115,j===0 ? .014 : .028,j===0 ? .025 : .063);
  }
  function rack(b,back,front,y,width) {
    const mid=(front+back)/2;
    for(const s of sides){
      for(const x of [back+.17,front-.17]) b.box(black,x,y-.062,s*width,.077,.14,.065);
      b.box(chrome,mid,y+.044,s*width,front-back,.036,.042);
      b.box(chrome,back+(s+1)*(front-back)/2,y+.044,0,.036,.036,2*width);
    }
    for(let i=0;i<5;i++)b.box('#b1b8b2',back+.105+(front-back-.21)*i/4,y,0,.052,.035,2*width);
  }
  // У «Волги» низкая крыша с плавными скатами и длинный капот.
  // Универсал и седан ВАЗа различаются стойками и линией багажника.
  function saloon(length,half,y,top,a,f,c,d,axles,dia) {
    const w=half-.039, inset=.091;
    return {length,half,y,top,a,f,c,d,axles,dia,w,inset,glass:cabin(a,f,c,d,y,top,w,inset)};
  }
  const volga = saloon(1.882,.829,.815,1.278,-1.272,.849,-.741,.329,[-1.137,1.169],.617);
  const lada = saloon(1.795,.749,.829,1.323,-1.267,.915,-.794,.486,[-1.101,1.159],.575);
  const estate = saloon(1.804,.749,.847,1.376,-1.782,.934,-1.556,.478,[-1.096,1.154],.578);
  const carPaint = [
    ['vaz2106','#b83726'], ['vaz2106','#84bac4'], ['vaz2106','#f3d9a1'], ['vaz2106','#ba681f'],
    ['vaz2104','#38668d'], ['vaz2104','#73885a'], ['gaz24','#252b35'], ['gaz24','#96a39d'],
    ['uaz469','#60704c'], ['vaz2121','#f49129']
  ];
  const taxiPaint = [['gaz24-taxi','#eaa636']];
  // УАЗ-469. Характерная выступающая облицовка с двумя горизонтальными
  // воздухозаборниками, раздельные крылья, дуги под натянутым тентом.
  const jeepGlass = cabin(-1.59,.78,-1.54,.59,1.08,1.777,.817,.065);
  function uaz(b,paint,parked) {
    b.kind=K.car;
    const canvas='#827d55', seam='#aa9e6d', axles=[-1.153,1.193];
    body(b,paint,-1.623,1.809,.846,.438,1.037,axles,.777,.09);
    wheels(b,axles,.899,.777,'#667055','army');
    shell(b,paint,[[1.015,-1.62,.81,.838,.075],[1.098,-1.58,.82,.806,.078]]);
    shell(b,paint,[[.942,.734,1.858,.559,.086],[1.111,.732,1.864,.547,.093],
      [1.193,.749,1.814,.474,.135],[1.214,.768,1.744,.405,.145]]);
    b.add(jeepGlass,'#324b56',0,0,0,1,1,1,0,0,0,K.glass);
    windshield(b,.78,.59,1.08,1.777,.726);
    // Ветровая рамка и тент имеют разные толщину и материал.
    shell(b,canvas,[[1.717,-1.614,.622,.81,.081],[1.851,-1.586,.569,.827,.103],
      [1.936,-1.531,.498,.743,.144],[1.972,-1.495,.459,.535,.15]],K.plain);
    for(const x of [-1.385,-.477,.403]){
      b.box('#938c63',x,1.95,0,.046,.032,1.123);
      for(const s of sides) b.add(S.box,'#938c63',x,1.911,s*.668,.046,.026,.249,s*.406,0,0,K.plain);
    }
    for (const s of sides) {
      // Канты тента, открытая передняя секция и боковое окошко в брезенте.
      b.add(S.box,canvas,-1.132,1.044,s*.818,.987,.73,.041,-s*.085,0,0,K.plain);
      b.add(S.box,'#3d4132',-1.136,1.241,s*.818,.647,.399,.017,-s*.085);
      b.add(S.box,windowTint,-1.136,1.272,s*.831,.582,.34,.014,-s*.085,0,0,K.glass);
      pillar(b,s,-.672,-.456,1.048,1.805,.842,.07,.092,canvas);
      pillar(b,s,-.049,-.043,1.075,1.803,.821,.056,.06,paint);
      pillar(b,s,.77,.594,1.074,1.79,.815,.054,.072,paint);
      b.box(seam,-1.138,1.04,s*.842,.973,.033,.036);
      for (let j=0;j<4;j++) b.box('#343b32',-1.5+j*.242,1.004,s*.852,.037,.089,.02);
      for (const x of [-.709,.02,.749]) {
        side(b,s,'#394534',x,.727,.85,.013,.539);
        if (!parked) for(const y of [.612,.918]) b.box(paint,x,y,s*.857,.076,.048,.036);
      }
      for(const x of [-.504,.161])side(b,s,black,x,.955,.861,.154,.038);
      b.box('#343e33',-.023,.345,s*.807,1.309,.065,.223);
      b.box(paint,1.255,1.018,s*.687,1.027,.049,.309);
      for (let i=0;i<5;i++) side(b,s,'#37432c',.903+i*.061,1.087,.559,.022,.094);
      b.box('#414837',1.567,1.213,s*.302,.163,.025,.05);
      b.box(black,.728,1.165,s*.855,.047,.165,.029);
      b.box(black,.717,1.307,s*.876,.139,.161,.062);
      side(b,s,'#8aaba8',.721,1.394,.91,.102,.127,K.glass);
      // Фары встроены в крылья, поворотники стоят ниже.
      end(b,1,paint,1.815,.801,s*.662,.31,.464);
      round(b,1,1.831,.892,s*.662,.206,head);
      round(b,1,1.827,.652,s*.662,.106,amber);
      end(b,-1,black,1.633,.679,s*.675,.202,.221);
      end(b,-1,tail,1.639,.659,s*.675,.172,.12,K.lamp);
      end(b,-1,amber,1.639,.749,s*.675,.172,.053,K.lamp);
      b.box('#414634',s>0?1.879:-1.683,.4,0,.141,.132,1.815);
    }
    b.box(paint,1.832,.557,0,.101,.549,1.028);
    for(const [y,h] of [[.703,.199],[.979,.137]]){
      end(b,1,'#344133',1.889,y,0,.895,h+.048);
      end(b,1,'#11191c',1.897,y,0,.824,h);
      if(!parked) for(let j=-5;j<=5;j++) end(b,1,'#303a37',1.9,y,j*.07,.014,h-.01);
    }
    plate(b,1,1.956,.473);
    b.box(canvas,-1.609,1.057,0,.042,.717,1.594);
    end(b,-1,black,1.636,1.436,0,1.178,.422);
    end(b,-1,windowTint,1.644,1.436,0,1.118,.367,K.glass);
    b.add(tyreMesh,tyre,-1.625,1.025,0,.792,.295,.792,0,0,pi/2);
    end(b,-1,paint,1.928,1.025,0,.475,.475,K.car,circle);
    end(b,-1,black,1.939,1.025,0,.187,.187,K.car,circle);
    b.kind=null;
  }

  // Ранняя трёхдверная ВАЗ-2121. Короткие свесы, высокие арки, раздельные
  // подфарники над решёткой и низкие горизонтальные фонари под дверью багажника.
  const nivaGlass=cabin(-1.695,.832,-1.371,.439,.991,1.538,.775,.103);
  function niva(b,paint,parked) {
    b.kind=K.car;
    const axles=[-1.095,1.113];
    body(b,paint,-1.77,1.749,.804,.336,.994,axles,.716,.058);
    wheels(b,axles,.827,.716,'#c7c7ba');
    shell(b,paint,[[.983,.815,1.747,.773,.049],[1.013,.84,1.699,.663,.073]]);
    b.add(nivaGlass,windowTint,0,0,0,1,1,1,0,0,0,K.glass);
    windshield(b,.832,.439,.991,1.538,.667);
    windshield(b,-1.695,-1.371,.991,1.538,.608,true);
    shell(b,paint,[[1.521,-1.425,.474,.713,.082],[1.572,-1.402,.456,.712,.09],
      [1.621,-1.337,.37,.599,.108],[1.637,-1.28,.303,.431,.11]]);
    for (const s of sides) {
      for (const [a,f,width] of [[.824,.446,.075],[-.275,-.277,.081],[-1.631,-1.324,.16]]) {
        pillar(b,s,a,f,.985,1.563,.774,.102,width,paint);
      }
      pillar(b,s,.41,.327,.988,1.531,.779,.102,.022,black);
      for (let j=0;j<3;j++) pillar(b,s,-1.59+j*.043,-1.514+j*.043,1.017,1.153,.793,.02,.017,black);
      b.box(chrome,-.471,1.536,s*.715,1.884,.026,.027);
      b.box(paint,1.283,.988,s*.646,.794,.031,.047);
      b.box(black,.603,1.066,s*.812,.133,.125,.095);
      side(b,s,chrome,.603,1.131,.864,.096,.082,K.glass);
      side(b,s,'#723219',-.272,.687,.808,.017,.577);
      side(b,s,'#74341c',.745,.831,.809,.014,.312);
      side(b,s,'#b7602a',-.01,.86,.809,3.257,.018);
      side(b,s,black,-.138,.909,.816,.169,.065);
      side(b,s,chrome,-.139,.918,.819,.12,.021);
      side(b,s,amber,1.472,.884,.811,.137,.063,K.lamp);
      b.box(tyre,-1.486,.17,s*.693,.057,.241,.205);
      end(b,-1,black,1.781,.684,s*.576,.365,.171);
      end(b,-1,tail,1.787,.686,s*.514,.215,.132,K.lamp);
      end(b,-1,amber,1.789,.686,s*.683,.087,.132,K.lamp);
      b.box(chrome,s*1.813,.38,0,.119,.122,1.626);
      for(const t of sides)b.box(black,s*1.798,.369,t*.74,.191,.144,.184);
      plate(b,s,1.881,.447);
    }
    // Кромка капота с воздухозаборником и сетка между круглыми фарами.
    b.box('#47342b',1.099,1.014,0,.241,.011,.833);
    for(let i=0;i<6;i++)b.box(paint,1.005+i*.038,1.026,0,.012,.008,.834);
    end(b,1,tyre,1.757,.676,0,1.507,.359);
    for(let j=-2;j<=2;j++) end(b,1,'#4b4a47',1.766,.677+j*.052,0,.924,.016);
    for (let j=-6;j<=6;j++) end(b,1,black,1.77,.68,j*.07,.023,.278);
    end(b,1,chrome,1.773,.679,0,.072,.113);
    for (const s of sides) {
      round(b,1,1.771,.676,s*.602,.228,head);
      end(b,1,black,1.756,.918,s*.611,.269,.121);
      end(b,1,amber,1.762,.918,s*.671,.102,.083,K.lamp);
      end(b,1,white,1.762,.918,s*.556,.118,.083,K.lamp);
    }
    end(b,-1,black,1.785,.882,0,.312,.049);
    if (!parked) rack(b,-1.31,.277,1.697,.635);
    b.kind=null;
  }
  function car(b, id, paint, parked=false) {
    if (id === 'uaz469') return uaz(b,paint,parked);
    if (id === 'vaz2121') return niva(b,paint,parked);
    const taxi=id==='gaz24-taxi', gaz=id==='gaz24'||taxi, wagon=id==='vaz2104';
    const model = gaz ? volga : wagon ? estate : lada;
    const {length:L,half,y,top,a,f,c,d,axles,dia,w,inset}=model;
    b.kind=K.car;
    body(b,paint,-L,L,half,.238,y,axles,dia,gaz ? .107 : .063);
    wheels(b,axles,half+.018,dia,chrome,gaz?'cap':'steel');
    b.add(model.glass,windowTint,0,0,0,1,1,1,0,0,0,K.glass);
    windshield(b,f,d,y,top,w-inset);
    windshield(b,a,c,y,top,w-inset,true);
    const roofW=w-inset+.031;
    shell(b,paint,[[top-.026,c-.063,d+.053,roofW,.115],[top+.018,c-.048,d+.05,roofW,.117],
      [top+.066,c+.043,d-.023,roofW-.101,.155],[top+.074,c+.125,d-.15,roofW-.21,.19]]);
    shell(b,paint,[[y-.009,f-.024,L-.016,half-.078,.041],
      [y+.017,f+.017,L-.069,half-.152,.077]]);
    if(!wagon)shell(b,paint,[[y-.011,-L+.009,a+.009,half-.079,.094],
      [y+.021,-L+.079,a-.023,half-.177,.097]]);
    for (const s of sides) {
      // Стойки, форточки, уплотнители и водостоки.
      pillar(b,s,a+.036,c+.038,y-.007,top+.018,w,inset,gaz ? .178 : wagon ? .101 : .132,paint);
      pillar(b,s,f,d,y-.012,top+.019,w,inset,.068,paint);
      pillar(b,s,-.144,-.149,y,top,w+.004,inset,.071,gaz?chrome:paint);
      pillar(b,s,-.139,-.143,y,top,w+.012,inset,.036,black);
      if (wagon) pillar(b,s,-1.036,-.974,y,top,w,inset,.084,paint);
      else {
        pillar(b,s,f-.386,d-.029,y,top-.026,w,inset,.026,chrome);
        pillar(b,s,a+.359,c+.055,y,top,w,inset,.026,chrome);
      }
      b.box(gaz?chrome:tyre,(a+f)/2,y-.003,s*w,f-a,.032,.039);
      b.box(gaz?chrome:'#b7b7ab',(c+d)/2,top-.013,s*roofW,d-c,.025,.026);
      b.box(gaz?chrome:black,f-.206,y+.033,s*(half+.029),.147,.102,.135);
      b.box(black,f-.172,y+.004,s*(half+.015),.039,.044,.101);
      side(b,s,chrome,0,gaz ? .432 : .544,half+.003,2*L-.22,gaz ? .036 : .024);
      side(b,s,black,0,.261,half+.004,1.455,.037);
      side(b,s,amber,L-.264,y-.133,half+.005,.116,.058,K.lamp);
      if (!parked) {
        for(const x of [-.857,.006]) {
          side(b,s,tyre,x,y-.107,half+.007,.175,.057);
          side(b,s,chrome,x,y-.097,half+.009,.148,.029);
        }
        for(const x of [-.94,-.142,.759])side(b,s,'#302f30',x,x===-.142 ? .536 : .715,half+.005,.011,x===-.142 ? .52 : .18);
      }
      // Отбойники, указатели поворота и блоки задних фонарей.
      const bumper=wagon?'#363b3e':chrome;
      b.box(bumper,s*(L+.055),.257,0,.109,.114,half*1.98);
      b.box(tyre,s*(L+.098),.287,0,.033,.039,half*1.932);
      for(const z of [-1,1]) {
        if(!wagon)b.box(tyre,s*(L+.056),.23,z*(gaz ? .459 : .542),.123,.192,.066);
        b.box(bumper,s*(L-.018),.263,z*(half-.027),.205,.101,.063);
      }
      plate(b,s,L+.033,.438);
      if (wagon) {
        end(b,-1,black,L+.008,.597,s*.594,.177,.405);
        for(let i=0;i<3;i++)end(b,-1,[tail,white,amber][i],L+.015,.48+i*.117,s*.594,.141,.098,K.lamp);
      } else {
        const z=s*(gaz ? .616 : .491);
        end(b,-1,chrome,L+.01,.604,z,gaz ? .214 : .41,gaz ? .332 : .193);
        end(b,-1,tail,L+.018,.58,z,gaz ? .18 : .363,gaz ? .208 : .129,K.lamp);
        end(b,-1,amber,L+.024,gaz ? .707 : .581,z+s*(gaz?0:.132),gaz ? .18 : .088,gaz ? .073 : .123,K.lamp);
      }
      b.box(paint,(L+f)/2,y+.016,s*(gaz ? .493 : .543),L-f-.118,.019,.027);
    }
    end(b,-1,chrome,L+.025,.721,0,.421,.031);
    if(gaz){
      // ГАЗ-24 с вертикальными хромированными зубьями и отдельными подфарниками.
      end(b,1,chrome,L+.003,.628,0,1.496,.329);
      end(b,1,'#222c32',L+.009,.628,0,1.453,.273);
      for(let j=-13;j<=13;j++)end(b,1,chrome,L+.014,.627,j*.037,.018,.265);
      for(const s of sides){
        round(b,1,L+.023,.636,s*.622,.213,head);
        end(b,1,white,L+.017,.446,s*.568,.13,.076,K.lamp);
        end(b,1,amber,L+.018,.446,s*.677,.085,.076,K.lamp);
      }
      end(b,1,chrome,L+.021,.683,0,.096,.131);
      end(b,1,red,L+.028,.686,0,.065,.093);
      b.box(chrome,1.442,y+.037,0,.698,.016,.018);
    } else {
      end(b,1,tyre,L+.01,.631,0,1.397,.294);
      for(let j=-2;j<=2;j++) end(b,1,wagon?chrome:'#788187',L+.018,.632+j*.053,0,wagon ? .663 : .61,.019);
      end(b,1,chrome,L+.02,.632,0,.062,.141);
      for(const s of sides) {
        if (wagon) {
          end(b,1,chrome,L+.015,.627,s*.488,.275,.204);
          end(b,1,head,L+.021,.63,s*.482,.226,.166,K.lamp);
          end(b,1,amber,L+.021,.628,s*.66,.075,.174,K.lamp);
        } else {
          for(const z of [.413,.612])round(b,1,L+.022,.634,s*z,.149,head);
          end(b,1,amber,L+.022,.431,s*.585,.174,.075,K.lamp);
        }
      }
      for(let j=0;j<4;j++)b.box('#434848',f+.076+j*.03,y+.019,0,.015,.008,.863);
    }
    if(wagon) rack(b,-1.374,.274,top+.137,roofW-.099);
    if(taxi){
      // Жёлтая «Волга» с шашечным поясом и зелёным огоньком за стеклом.
      b.box(tyre,-.162,top+.072,0,.319,.036,.771);
      b.add(S.box,amber,-.162,top+.107,0,.27,.15,.701,0,0,0,K.lamp);
      for(const s of sides){
        for(let j=0;j<16;j++)side(b,s,tyre,-1.031+j*.131,.596+(j%2)*.079,half+.013,.131,.079);
        for(let j=0;j<5;j++)end(b,s,tyre,.138-s*.162,top+.154+(j%2)*.058,(j-2)*.123,.121,.059);
      }
      b.add(S.box,'#72cc74',.458,1.139,.469,.056,.073,.138,0,0,.789,K.lamp);
    }
    b.kind=null;
  }

  // РАФ-2203. Передние колёса под кабиной, короткий скошенный нос и
  // непрерывная светлая полоса по поясу. Сзади глухая угловая стойка.
  const freight=[['raf2203','#208052'],['raf2203','#b84630'],['gaz53','#5ca5bc'],['gaz53','#778367']];
  const rafGlass=cabin(-2.302,2.133,-2.262,1.547,1.088,1.847,.914,.063);
  function minibus(b,paint) {
    b.kind=K.car;
    const axles=[-1.339,1.301];
    body(b,paint,-2.372,2.386,.972,.294,.863,axles,.679,.092);
    wheels(b,axles,.99,.679,white,'cap');
    b.add(rafGlass,windowTint,0,0,0,1,1,1,0,0,0,K.glass);
    windshield(b,2.133,1.547,1.088,1.847,.809);
    shell(b,white,[[.853,-2.378,2.392,.979,.095],[1.031,-2.355,2.302,.97,.135],
      [1.124,-2.323,2.156,.94,.096]]);
    shell(b,white,[[1.821,-2.34,1.64,.915,.129],[1.877,-2.322,1.619,.903,.134],
      [1.961,-2.26,1.565,.794,.159],[1.994,-2.193,1.486,.558,.181]]);
    for (const s of sides) {
      // Форточки, выштамповки дверей, резиновый уплотнитель и петли.
      for(const x of [-2.255,-1.333,-.359,.617]) {
        pillar(b,s,x,x,1.108,1.876,.919,.062,x===-2.255 ? .173 : .106,paint);
      }
      pillar(b,s,2.115,1.537,1.105,1.862,.92,.065,.117,paint);
      pillar(b,s,1.429,1.392,1.107,1.844,.919,.062,.032,tyre);
      b.add(S.box,paint,-.83,1.63,s*.878,2.861,.043,.037,-s*.081);
      b.box(paint,-.097,1.11,s*.933,4.373,.057,.032);
      b.box(paint,-.367,1.828,s*.89,3.821,.049,.043);
      for(const x of [-1.574,.612])side(b,s,black,x,.696,.987,.014,.767);
      for(const x of [-1.411,.75])side(b,s,chrome,x,.798,.99,.166,.043);
      b.box(black,1.861,1.099,s*.932,.043,.144,.171);
      b.box('#879697',1.852,1.195,s*1.005,.139,.148,.061);
      b.box(white,-.356,1.974,s*.648,3.346,.028,.049);
      b.box(chrome,s*2.402,.324,0,.142,.118,1.904);
      for(const t of sides)b.box(tyre,s*2.414,.32,t*.846,.156,.125,.204);
      end(b,-1,black,2.385,.634,s*.809,.158,.395);
      for(let j=0;j<3;j++)end(b,-1,[tail,white,amber][j],2.394,.521+j*.118,s*.809,.129,.104,K.lamp);
      plate(b,s,2.404,.463);
    }
    end(b,1,black,2.397,.673,0,1.786,.379,K.car,windowFrame);
    for(let i=0;i<5;i++)end(b,1,'#515a59',2.409,.556+i*.058,0,1.131,.017);
    for(let i=-5;i<=5;i++)end(b,1,'#252629',2.415,.669,i*.096,.021,.286);
    end(b,1,red,2.419,.703,0,.105,.094);
    for(const s of sides) {
      end(b,1,chrome,2.416,.677,s*.715,.304,.212,K.car,windowFrame);
      end(b,1,head,2.424,.677,s*.715,.257,.159,K.lamp,windowFrame);
      end(b,1,amber,2.43,.388,s*.701,.149,.061,K.lamp);
      b.box(paint,-2.286,1.088,s*.78,.091,.752,.126);
    }
    end(b,-1,black,2.383,.782,0,.351,.061);
    b.box('#495e59',-.906,1.99,0,.804,.048,.843);
    b.box(white,-.906,2.038,0,.742,.047,.785);
    b.kind=null;
  }

  // ГАЗ-53. Выпуклая кабина, округлые крылья, раздельные подножки,
  // моторный щит с прорезями и дощатые откидные борта.
  const cabGlass=cabin(.327,1.487,.414,1.326,1.194,1.858,.863,.091);
  function truck(b,paint) {
    const boards=paint==='#5ca5bc'?'#47745f':'#50798b', rail='#324b43';
    b.kind=K.car;
    wheels(b,[-1.375,1.639],1.013,.882,'#828980','truck');
    b.box(tyre,-.097,.451,0,4.581,.215,1.141);
    // Вторая шина с каждой стороны заднего моста.
    for(const s of sides)b.add(cylinder,tyre,-1.375,.441,s*.556,.878,.218,.878,s*pi/2);
    shell(b,paint,[[.526,.317,1.217,.813,.097],[.663,.238,1.254,.898,.154],
      [1.089,.247,1.545,.899,.177],[1.215,.289,1.508,.866,.156]]);
    shell(b,paint,[[.764,1.271,2.419,.68,.069],[1.204,1.307,2.417,.705,.07],
      [1.273,1.32,2.361,.649,.114],[1.308,1.35,2.229,.525,.136]]);
    b.add(cabGlass,windowTint,0,0,0,1,1,1,0,0,0,K.glass);
    windshield(b,1.487,1.326,1.194,1.858,.744);
    shell(b,paint,[[1.803,.228,1.44,.89,.152],[1.883,.24,1.413,.886,.2],
      [1.986,.317,1.332,.794,.193],[2.033,.481,1.217,.598,.203]]);
    b.box(paint,.324,1.189,0,.139,.637,1.673);
    end(b,-1,glass,-.244,1.563,0,.891,.361,K.glass,windowFrame);
    for (const s of sides) {
      pillar(b,s,.402,.467,1.164,1.856,.86,.062,.199,paint);
      pillar(b,s,1.439,1.313,1.193,1.845,.856,.081,.099,paint);
      pillar(b,s,1.127,1.11,1.205,1.84,.85,.077,.026,black);
      // Открытая арка и закруглённая передняя часть крыла.
      b.box(paint,1.788,.966,s*.796,1.151,.124,.372);
      b.box(paint,2.271,.639,s*.806,.283,.403,.329);
      rod(b,paint,1.112,.565,1.277,1.058,s*.834,.157,.31);
      b.box('#434c47',.721,.394,s*.829,.783,.089,.37);
      b.box(black,.472,.497,s*.782,.56,.235,.29);
      b.box(chrome,.614,1.082,s*.904,.167,.043,.036);
      side(b,s,black,.508,.843,.905,.017,.521);
      b.box(black,1.239,1.339,s*.918,.037,.028,.191);
      b.box(black,1.19,1.313,s*.995,.153,.279,.057);
      side(b,s,'#aec1c5',1.19,1.454,1.029,.11,.21,K.glass);
      for(let j=0;j<5;j++)side(b,s,'#415051',1.692+j*.072,1.145,.712,.026,.097);
      round(b,1,2.426,.817,s*.768,.236,head);
      round(b,1,2.421,1.021,s*.775,.113,amber);
      end(b,-1,tail,2.449,.668,s*.833,.174,.098,K.lamp);
    }
    end(b,1,white,2.433,.908,0,1.218,.591);
    for(let j=-7;j<=7;j++)end(b,1,'#2d3433',2.441,.918,j*.075,.041,.457);
    b.box('#464c48',2.389,.414,0,.171,.16,2.008);
    plate(b,1,2.478,.487);
    b.box(rail,-1.168,.807,0,2.556,.138,2.047);
    for(let i=0;i<3;i++){
      const y=.957+i*.184;
      for(const s of sides){
        b.add(S.box,boards,-1.149,y,s*.967,2.528,.163,.082,0,0,0,K.wood);
        b.add(S.box,boards,-1.149+s*1.261,y,0,.072,.163,1.892,0,0,0,K.wood);
        b.box(rail,-2.311+i*1.134,.93,s*1.015,.078,.587,.046);
        b.box('#818483',-2.311+i*1.134,.93,s*1.038,.106,.067,.017);
      }
    }
    for(let i=0;i<5;i++){
      const x=-1.944+i%3*.799,z=i<3 ? .433 : -.42,y=i===3?1.736:1.425;
      b.box(i%2?'#b47d42':'#d6a467',x,.956,z,.756,y-.956,.758);
      for(const s of sides)b.box('#efd295',x+s*.21,y,z,.073,.029,.743);
    }
    b.kind=null;
  }
  function van(b, id, paint) {
    if (id === 'raf2203') minibus(b,paint);
    else truck(b,paint);
  }

  // ИЖ. У колёс открытые обода, в профиль видны бак, вилка и низкие глушители.
  const bikes = [['izh','#bd3030'],['izh','#407483'],['izh','#933126']];
  // ИЖ. Видны спицы между барабанной ступицей и ободом, круглое
  // переднее крыло, бак с накладками, рёбра охлаждения и выпускные трубы.
  const motorTyre=flat(new T.TorusGeometry(.279,.055,6,20));
  const motorRim=flat(new T.RingGeometry(.213,.233,20));
  const fender=flat(new T.TorusGeometry(.357,.035,5,12,2.25));
  function bike(b,id,paint) {
    b.kind=K.car;
    for(const x of [-.703,.699]){
      b.add(motorTyre,tyre,x,.334,0);
      b.add(cylinder,'#6f7372',x,.334,-.075,.184,.15,.184,pi/2);
      for(const s of sides){
        const angle=s<0?pi:0;
        b.add(motorRim,chrome,x,.334,s*.033,1,1,1,0,angle);
        b.add(circle,chrome,x,.334,s*.079,.147,.147,1,0,angle);
        for(let i=0;i<8;i++)b.add(panel,'#acb8bd',x,.334,s*.024,.443,.009,1,0,angle,pi*i/8);
      }
    }
    b.add(fender,chrome,.699,.334,0,1,1,2.291,0,0,.526);
    shell(b,paint,[[.609,-1.047,-.413,.141,.064],[.735,-1.026,-.371,.163,.077],
      [.763,-.99,-.421,.137,.072]]);
    shell(b,'#392b29',[[.738,-.94,.067,.159,.119],[.827,-.94,.078,.181,.113],
      [.858,-.902,.022,.13,.087]]);
    b.add(S.ball,paint,.163,.824,0,.716,.376,.428);
    b.box(chrome,.204,1.005,0,.143,.029,.125);
    b.box('#3e4043',.099,.402,0,.335,.325,.28);
    for(let i=0;i<6;i++)b.box('#929595',.114,.488+i*.039,0,.296,.019,.326);
    b.add(cylinder,chrome,-.067,.42,-.225,.266,.45,.266,pi/2);
    b.add(cylinder,paint,.509,.936,0,.282,.213,.282,0,0,-pi/2);
    round(b,1,.732,.936,0,.218,head);
    end(b,-1,tail,1.056,.682,0,.153,.102,K.lamp);
    b.box(chrome,.406,1.076,0,.04,.055,.826);
    for(const s of sides){
      const z=s*.112;
      rod(b,black,.692,.326,.412,1.085,z,.056);
      rod(b,chrome,.692,.332,.531,.746,z,.036);
      rod(b,chrome,-.777,.269,-.482,.757,z,.06);
      rod(b,black,-.695,.336,.042,.376,z,.054);
      rod(b,chrome,-.999,.286,.043,.245,s*.229,.079,.088);
      rod(b,chrome,.04,.247,.251,.484,s*.213,.05);
      b.box('#2b2828',.392,1.074,s*.37,.086,.061,.123);
      side(b,s,black,.154,.835,.212,.251,.127);
      side(b,s,chrome,.154,.881,.215,.142,.023);
      b.add(S.box,amber,.562,.921,s*.19,.074,.074,.072,0,0,0,K.lamp);
      b.add(S.box,amber,-.951,.65,s*.169,.069,.061,.067,0,0,0,K.lamp);
      rod(b,'#38414c',-.29,.861,.173,.677,s*.264,.192,.172);
      rod(b,'#38414c',.173,.677,.022,.408,s*.254,.143);
      b.box(black,.098,.327,s*.264,.268,.108,.122);
      rod(b,'#613a2a',-.19,1.314,.124,1.094,s*.258,.16,.154);
      rod(b,'#613a2a',.124,1.094,.405,1.113,s*.282,.139,.141);
      b.add(S.ball,black,.424,1.104,s*.301,.151,.138,.151);
    }
    b.add(S.cap,'#714931',-.31,.724,0,.47,.763,.584,0,0,-.31,K.plain);
    b.add(S.ball,white,.017,1.575,0,.512,.501,.483);
    b.add(S.ball,glass,.148,1.553,0,.339,.312,.442,0,0,0,K.glass);
    b.kind=null;
  }

  // На линии ходит один тип городского транспорта. Окраска и силуэт
  // крыши различимы сверху, а указатели маршрута и двери видны сбоку.
  const roads = [LANES.carNear, LANES.carFar];
  const tracks = [LANES.tramNear, LANES.tramFar];
  const lines = [
    { id:'lm68m', paint:'#b73428', band:'#f8f2dc', roof:'#b6b5ad', number:'6', tram:true, door:0 },
    { id:'ikarus260', paint:'#eca123', band:'#efa524', roof:'#f6dfa2', number:'24', door:0 },
    { id:'ziu9', paint:blue, band:white, roof:'#e6e1d4', number:'10', trolley:true, door:0 },
    { id:'liaz677', paint:'#dfa02c', band:milk, roof:'#f2dbab', number:'7', door:2.63 }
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
        rod(b,'#555964',-3.501,top-.049,-3.677,.832,z,.019);
        b.box(black,-3.491,top-.061,z,.31,.06,.098);
        end(b,-1,black,3.664,.781,z,.324,.324,K.car,circle);
        end(b,-1,chrome,3.671,.781,z,.219,.219,K.car,circle);
      }
    }
  }
  // Скруглённые рамы и верхние фрамуги. Все стёкла, трафареты и огни
  // входят в одну сетку вагона, включая окна с вечерней подсветкой.
  const windowFrame=(()=>{
    const p=[[-.42,-.5],[.42,-.5],[.5,-.4],[.5,.4],[.42,.5],[-.42,.5],[-.5,.4],[-.5,-.4]];
    const q=custom(p.map(([x,y],i)=>[[0,0,0],[x,y,0],[...p[(i+1)%p.length],0]]));
    q.a=Float32Array.from({length:q.p.length/3},(_,i)=>.93+q.p[3*i+1]*.82);
    return q;
  })();
  const segments = ['abcdef','bc','abged','abgcd','fgbc','afgcd','afgecd','abc','abcdefg','abcdfg'];
  const strokes = {a:[0,1,1,0], b:[.5,.5,0,1], c:[.5,-.5,0,1], d:[0,-1,1,0],
    e:[-.5,-.5,0,1], f:[-.5,.5,0,1], g:[0,0,1,0]};
  function stencil(number,size,draw) {
    for(let i=0;i<number.length;i++)for(const k of segments[number[i]]){
      const [u,v,w,h]=strokes[k];
      draw(((i-(number.length-1)/2)*1.58+u)*size,v*size,(w+.29)*size,(h+.29)*size);
    }
  }
  function board(b,line,doorSide,x,y,sideX) {
    const {number}=line;
    for(const dir of sides){
      end(b,dir,black,x,y,0,1.197,.227,K.car,windowFrame);
      end(b,dir,milk,x+.006,y,0,1.119,.17);
      end(b,dir,black,x+.01,y,0,.331,.17);
      stencil(number,.066,(u,v,w,h)=>end(b,dir,white,x+.017,y+v,-dir*u,w,h,K.lamp));
      for(const s of sides) for(const j of [0,1]) {
        end(b,dir,'#464038',x+.014,y+.026-j*.055,s*.355,.292-.061*j,.022);
      }
    }
    side(b,doorSide,black,sideX,1.424,1.076,.408,.242);
    stencil(number,.079,(u,v,w,h)=>side(b,doorSide,milk,sideX+doorSide*u,1.424+v,1.082,w,h,K.lamp));
  }
  function transitWindows(b,line,s,hasDoors,doors,top) {
    const {tram,trolley}=line, liaz=line.id==='liaz677', ikarus=line.id==='ikarus260';
    const color=ikarus?'#e49524':liaz?'#efb12c':line.band;
    const frame=ikarus?panel:windowFrame;
    const pane=(x,w)=>{
      const h=top-1.071, y=1.069+h/2;
      side(b,s,tyre,x,y,1.037,w,h,K.car,frame);
      side(b,s,'#e3b976',x,y,1.041,w-.071,h-.08,K.lit+.225,frame);
      // Форточки у ЛиАЗа выше и шире, у Икаруса край стекла почти прямой.
      side(b,s,black,x,top-(liaz ? .286 : .22),1.046,w-.027,.032);
      if(!ikarus)side(b,s,black,x-.052,top-(liaz ? .14 : .112),1.049,.026,liaz ? .257 : .203);
      if(tram||liaz) side(b,s,chrome,x,1.073,1.047,w-.105,.021);
    };
    // Проёмы занимают всю ширину между стойками. Под дверью нет лишнего окна.
    const dividers=hasDoors?doors:[];
    let left=-3.315;
    for(const [x,w] of [...dividers,[3.315,0]]){
      const span=x-w/2-left;
      if(span>.39) {
        const count=hasDoors?(liaz?4:tram?3:2):(tram?10:liaz?6:7);
        const step=span/count;
        for(let j=0;j<count;j++)pane(left+(j+.5)*step,step-(liaz ? .075 : .03));
      }
      left=x+w/2;
    }
    if(!hasDoors)return;
    for(const [x,w] of doors){
      const leaves=trolley&&x>2?2:4, width=(w-.049)/leaves;
      side(b,s,tyre,x,1.18,1.053,w,1.691);
      for(let j=0;j<leaves;j++){
        const u=x+(j-(leaves-1)/2)*width;
        side(b,s,color,u,1.188,1.057,width-.023,1.59);
        side(b,s,black,u,1.528,1.062,width-.034,.811,K.car,windowFrame);
        side(b,s,windowTint,u,1.528,1.068,width-.071,.746,K.glass,windowFrame);
        if(ikarus)side(b,s,glass,u,.728,1.069,width-.065,.392,K.glass,windowFrame);
        else if(!liaz) side(b,s,line.paint,u,.725,1.069,width-.027,.667);
      }
      side(b,s,chrome,x,.374,1.078,w-.037,.055);
    }
  }
  function transitRoof(b,line,y) {
    const {tram,trolley,roof}=line, liaz=line.id==='liaz677';
    const vents=tram?[-2.814,-1.827,2.786]:trolley?[-2.442,2.401]:liaz?[-1.935,1.926]:[-2.439,-.203,2.128];
    for(const x of vents){
      const len=liaz ? .99 : tram ? .693 : .785;
      b.box('#616769',x,y-.008,0,len,.036,1.101);
      b.box(tram?'#b8b8ab':liaz?'#dcc6a2':white,x,y+.026,0,len-.048,.063,1.046);
      b.box('#878a83',x-len*.38,y+.088,0,.041,.018,.998);
      if(liaz) for(let j=-2;j<=2;j++) b.box('#ad9475',x+.117*j,y+.091,0,.03,.008,.732);
    }
    if(tram||trolley){
      b.box('#576160',-.594,y,0,.998,.199,1.325);
      for(let i=0;i<7;i++) b.box(chrome,-.994+i*.132,y+.191,0,.059,.046,1.312);
      collector(b,line,y);
    }else{
      for(const s of sides)b.box(roof,0,y-.038,s*.693,6.51,.06,.044);
      if(!liaz) {
        b.box(black,3.019,y-.02,0,.302,.062,.941);
        for(let j=-1;j<=1;j++) b.box(roof,3.019+.087*j,y+.04,0,.036,.018,.9);
      }
    }
  }
  function transit(b,line,doorSide) {
    const {paint,band,roof,tram,trolley}=line;
    const liaz=line.id==='liaz677', ikarus=line.id==='ikarus260';
    const y=tram?2.54:liaz?2.46:2.372;
    const edge=liaz ? .229 : tram ? .24 : trolley ? .16 : .092;
    const length=3.573, w=1.032, trim=liaz?paint:band;
    const top=tram?2.105:liaz?2.007:1.961;
    b.kind=K.car;
    const axles=tram?[-1.992,-1.294,1.294,1.992]:liaz?[-1.59,1.59]:[-1.92,1.92];
    if (tram) {
      // Настоящие проёмы в «юбке» над обеими тележками. Центры колёс стоят на рельсах.
      wheels(b,axles,railGap+.105,.604,'#67706c','rail');
      b.box('#3e484a',0,.268,0,6.51,.157,1.837);
      for(const s of sides) {
        b.box(paint,s*2.897,.346,0,1.239,.403,1.985);
        b.box(tyre,s*1.632,.424,0,1.758,.143,1.816);
      }
      b.box(paint,0,.346,0,1.832,.409,2.025);
      shell(b,paint,[[.673,-length,length,w,edge],[1.113,-length,length,w,edge]]);
    } else {
      body(b,paint,-length,length,w,.324,1.081,axles,.78,edge);
      wheels(b,axles,1.058,.78,liaz?'#3a3930':trolley?'#424950':'#acaead','bus');
    }
    shell(b,trim,[[1.04,-length,length,w,edge],[y-.175,-length,length,w,edge]]);
    shell(b,roof,[[y-.211,-length-.006,length+.006,1.045,edge],
      [y-.128,-length+.013,length-.013,1.025,edge],
      [y-.031,-length+.068,length-.068,.884,edge],[y,-length+.16,length-.16,.714,edge]]);
    const doors=liaz?[[-2.635,1.116],[line.door,1.128]]:
      trolley?[[-2.817,.905],[0,.921],[2.931,.68]]:
      tram?[[-2.863,.752],[0,.795],[2.816,.824]]:[[-2.849,.863],[0,.863],[2.856,.873]];
    for (const s of sides) {
      transitWindows(b,line,s,s===doorSide,doors,top);
      side(b,s,ikarus?black:liaz?chrome:band,0,1.014,1.041,6.754,.049);
      side(b,s,liaz?'#b06926':ikarus?'#624027':band,0,y-.206,1.048,6.78,.033);
      if (tram) side(b,s,white,0,.78,1.043,6.807,.121);
      if (!tram) {
        for(const x of [-.643,.643]) side(b,s,'#4c443f',x,.663,1.036,.016,.537);
        // За разрывами полосы находятся колёсные арки и проём средней двери.
        const endOfBand=liaz?1.138:1.475;
        for(const t of sides){
          const from=liaz?0:.46;
          side(b,s,liaz?chrome:trolley?white:black,t*(endOfBand+from)/2,.481,1.043,endOfBand-from,.045);
        }
      }
      // Скруглённые рамы, лобовые стёкла и подоконная полоса.
      const paneW=liaz ? .748 : tram ? .759 : .835, low=ikarus ? .895 : 1.027;
      const mid=(top+low)/2;
      if (tram) end(b,1,white,length+.003,1.272,0,1.647,1.711);
      for(const t of sides){
        const z=t*paneW*.505;
        end(b,s,black,length+.012,mid,z,paneW,top-low+.021,K.car,windowFrame);
        end(b,s,windowTint,length+.019,mid,z,paneW-.052,top-low-.046,K.glass,windowFrame);
        end(b,s,'#537487',length+.023,top-.136,z,paneW-.058,.151,K.glass);
        end(b,s,amber,length+.032,top+.11,t*.726,.115,.067,K.lamp);
        if(s<0) {
          end(b,-1,black,length+.031,.751,t*.738,.174,.323);
          for(let j=0;j<3;j++) end(b,-1,[tail,tail,amber][j],length+.036,.655+.096*j,t*.738,.139,.076,K.lamp);
        }
      }
      b.box(tram?'#57595c':liaz?paint:ikarus?black:band,s*3.614,.327,0,.136,.152,1.962);
      if(!tram)plate(b,s,3.588,.548);
      for(const z of [-.588,.588])b.box(black,s*3.638,.334,z,.106,.157,.073);
    }
    board(b,line,doorSide,3.606,top+.119,1.446);
    // Разные облицовки хорошо видны даже в одном цвете.
    if (liaz) {
      end(b,1,'#a9641a',3.583,.764,0,.681,.484);
      end(b,1,paint,3.589,.755,0,.616,.433);
      for(let j=0;j<4;j++)end(b,1,'#87561f',3.596,.79+j*.044,0,.523,.021);
      for(const s of sides)for(let j=0;j<7;j++)
        end(b,1,'#b67325',3.584,.562+.038*j,s*.577,.43,.018);
    } else if (ikarus) {
      end(b,1,black,3.588,.708,0,1.769,.318);
      for(const h of [.65,.744]) end(b,1,chrome,3.599,h,0,1.17,.029);
      end(b,1,black,3.614,.712,0,.214,.122);
      stencil('260',.035,(u,v,p,h)=>end(b,1,chrome,3.62,.707+v,-u,p,h));
    } else if (tram) {
      stencil('5425',.064,(u,v,p,h)=>end(b,1,tyre,3.61,.746,-u,p,h));
    } else {
      end(b,1,band,3.612,.992,0,1.762,.084);
      for(const s of sides)end(b,1,blue,3.619,.92,s*.458,.122,.134);
    }
    for(const s of sides) {
      const z=tram ? .609 : liaz ? .581 : .728;
      const high=tram ? .693 : liaz ? .663 : ikarus ? .709 : .739;
      if(trolley)end(b,1,'#1b3853',3.592,high,s*z,.358,.257);
      round(b,1,3.621,high,s*z,tram ? .139 : liaz ? .197 : .172,head);
      if(!ikarus)end(b,1,amber,3.639,high+.198,s*z,.091,.063,K.lamp);
      // Зеркало, дворник и брызговики.
      const base=ikarus ? .91 : 1.05;
      b.add(S.box,black,3.613,base+.076,s*.082,.026,.568,.023,s*1.207);
      b.add(S.box,black,3.615,base-.041,s*.531,.023,.316,.025,-s*.711);
      b.box(tyre,3.373,1.71,s*.985,.155,.037,.164);
      b.box(black,3.413,1.515,s*1.056,.087,.247,.057);
      if(!tram) b.box('#342f30',-2.382,.161,s*.876,.058,.259,.303);
    }
    transitRoof(b,line,y);
    b.kind=null;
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
