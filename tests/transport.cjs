// Проверка моделей, совместимости с движением и посадки в самой игре.
const assert = require('node:assert/strict');
require('./harness.cjs')(async make => {
  const p = await make({vp:{width:720,height:540},save:{d:{n:1,clock:80,sta:90,psy:85}}});
  const models = await p.evaluate(() => {
    Math.random = World.rng(777);
    window.check = (ok, desc) => { if (!ok) throw Error(desc); };
    const silhouettes = new Map(), checked = new Set(), cache = new Map();
    const sizes = {car:[2,.95,26],taxi:[2,.95,26],van:[2.5,1.05,32],bus:[3.7,1.1,38],tram:[3.7,1.1,38],scooter:[1.1,.45,16]};
    for (let seed=1;seed<=20;seed++) {
      const c = World.chunk(1,{feats:[null,null,null]},'old',15,3,seed,false);
      for (const l of c.lanes.filter(l=>!l.ped)) {
        const dir = l.u < 26 ? 1 : -1;
        check(l.dir === dir && l.list.every(m => m.dir === dir && m.o.rotation.y === (dir > 0 ? 0 : Math.PI)), 'wrong lane or model orientation '+seed);
        if (l.stop!==undefined) check(l.list.some(m=>m.type===(l.track?'tram':'bus')),'no service '+seed);
        for (const m of l.list) {
          const {model,doorSide,electric} = m.o.userData, geo = m.o.geometry;
          const [hl,hw,dmg] = sizes[m.type];
          check(m.hl===hl && m.hw===hw && m.dmg===dmg,'collision rules '+model);
          if (!geo.boundingBox) geo.computeBoundingBox();
          const {min,max} = geo.boundingBox;
          check(min.x>=-hl && max.x<=hl && min.z>=-hw && max.z<=hw,'outside hitbox '+model);
          check(Math.abs(min.y)<.001 && Number.isFinite(max.y),'bad height '+model);
          if (!checked.has(geo)) {
            for (const [name,attr] of Object.entries(geo.attributes))
              check(attr.array.every(Number.isFinite),'invalid '+name+' on '+model);
            silhouettes.set(model,{length:max.x-min.x,width:max.z-min.z,height:max.y-min.y});
            checked.add(geo);
          }
          check(geo.attributes.position.count/3<3500 && m.o.children.length===1,'mesh or headlights '+model);
          if(m.type==='bus' || m.type==='tram') {
            check(c.line===model && m.du===0 && m.o.position.z===-l.u,'off route '+seed);
            const side = l.u===(l.track?World.LANES.tramNear:World.LANES.carNear) ? 1 : -1;
            check(doorSide*m.dir===side,'door on wrong side '+model);
            check(electric===(model==='lm68m'||model==='ziu9'),'wrong current collector');
            if (electric) check(Math.abs(max.y+m.o.position.y-3.96)<.005,'wire height '+model);
            const key = model+doorSide;
            if(cache.has(key)) check(cache.get(key)===geo,'uncached model '+model);
            cache.set(key,geo);
          }
        }
      }
      c.grp.userData.own.forEach(o=>o.dispose());
    }
    const finish = World.chunk(5,{feats:[],noTraffic:true},'winter',15,3,3,false);
    check(!finish.line && !finish.lanes.length && !finish.stops.length,'traffic at destination');
    finish.grp.userData.own.forEach(o=>o.dispose());
    const size = id => silhouettes.get(id);
    check(size('uaz469').height > size('vaz2121').height && size('uaz469').width > size('vaz2121').width,'UAZ and Niva silhouettes');
    check(size('gaz24').length > size('vaz2106').length,'Volga too short');
    check(size('gaz24-taxi').height > size('gaz24').height,'taxi roof light');
    check(size('vaz2104').height > size('vaz2106').height,'estate roof rack');
    return [...silhouettes.keys()].sort();
  });
  assert.deepEqual(models,['lm68m','ziu9','liaz677','ikarus260','gaz24','gaz24-taxi','vaz2106','vaz2104','raf2203','gaz53','izh','uaz469','vaz2121'].sort());
  console.log('PASS right-hand lanes and thirteen vehicle variants, collision bounds, wire alignment and reuse');
  console.log('PASS finite vehicle geometry, distinct silhouettes and roof equipment');
  await p.evaluate(() => {
    const {tramNear,tramFar} = World.LANES;
    for (const half of [12,36]) for (const level of [0,6]) for (let seed=228;seed<=256;seed+=4) {
      const c = World.chunk(0,{start:true,feats:[null,null,null]},level?'old-a':'winter',half,level,seed,false);
      const tracks = c.lanes.filter(l=>!l.ped);
      check(c.rail && tracks.length===2,'two dedicated tracks '+seed);
      for(const [u,dir] of [[tramNear,1],[tramFar,-1]]) {
        const l=tracks.find(l=>l.u===u);
        check(l?.track && l.dir===dir && l.list.length===1,'tram count or direction '+seed);
        const m=l.list[0];
        check(m.type==='tram' && m.o.userData.model==='lm68m' && m.dir===dir && m.du===0,'traffic on track '+seed);
      }
      check(c.grp.children.filter(o=>o.userData.model).length===2,'extra vehicle in scene '+seed);
      for(const geo of c.grp.userData.own) geo.dispose();
      const sign=c.grp.userData.sign;
      sign.map.dispose(); sign.dispose();
    }
  });
  console.log('PASS 32 tram crossings, one tram each way, no shared traffic');
  await p.evaluate(() => {
    const g=__game;
    g.start({...g.offer(1),theme:'old-a',street:1,house:4,n:12,seed:228,rain:false});
    g.R.brake=true;
    const c=g.chunks.get(0), tracks=c.lanes.filter(l=>l.track);
    check(tracks.length===2,'missing track');
    const original=tracks.map(l=>l.list[0]), wraps=[0,0];
    const geometry=c.grp.userData.own.find(o=>o.attributes.kind);
    // Вершины обеих стальных головок рельсов по обе стороны от оси пути.
    for(const l of tracks) {
      const points=geometry.attributes.position;
      const railEdges=new Set();
      for(let j=0;j<points.count;j++) {
        if(Math.abs(points.getX(j))>20 && Math.abs(points.getY(j)-l.list[0].o.position.y)<.0001)
          railEdges.add(Math.round((points.getZ(j)+l.u)*1000));
      }
      check([-663,-585,585,663].every(v=>railEdges.has(v)),'rails not aligned with wheels');
    }
    for(let i=0;i<2000;i++){
      const before=original.map(m=>m.x);
      g.tick(.05);
      tracks.forEach((l,k)=>{
        const m=l.list[0], dx=(m.x-before[k])*l.dir;
        check(l.list.length===1 && m===original[k] && m.o.position.z===-l.u,'tram left its track');
        if(dx<-l.span) wraps[k]++;
        else check(dx>=0 && dx<.4,'direction reversed or position jumped');
      });
    }
    check(wraps.every(n=>n>=2),'tram did not return '+wraps);
  });
  console.log('PASS aligned rails and repeated trips in both directions for 100 seconds');
  await p.evaluate(() => {
    const g=__game;
    for(const dir of [-1,1]) {
      Math.random=World.rng(236);
      g.start({...g.offer(1),theme:'old-a',rain:false,n:12,seed:236,street:1,house:4});
      g.turn(dir);
      let diagonal=false;
      for(let j=0;j<320 && g.R.s<31;j++) {
        g.tick(.05);
        if(g.R.path) {
          const pts=g.R.path.pts;
          const dx=Math.abs(pts[15][0]-pts[13][0]);
          diagonal=pts[15][1]-pts[13][1] > dx*.4;
        }
      }
      check(diagonal && g.R.street===1+dir && g.R.s>=31 && !g.R.hits,'crossing turn '+dir);
    }
    Math.random=World.rng(777);
  });
  console.log('PASS left and right turns across dedicated tracks');
  await p.evaluate(() => {
    const g=__game;
    // Обычные перекрёстки. Абсцисса растёт вправо, пройденное расстояние — вверх.
    for (const [from,to] of [[0,1],[1,2],[2,1],[1,0],[0,2],[2,0]]) {
      const auto=Math.abs(to-from)===2, dir=Math.sign(to-from);
      g.start({...g.offer(1),theme:'old',rain:false,n:auto?1:12,seed:237,street:to,house:4});
      const r=g.R,c=g.chunks.get(0);
      check(!c.rail,'expected ordinary intersection');
      c.lanes=[];
      r.npcT=r.njT=100;r.street=r.pend=from;r.speed=6;r.s=21;
      g.tick(.01);
      if (!auto) g.turn(dir);
      let samples=0;
      for(let j=0;j<320 && r.s<30.6;j++) {
        const last=r.s;
        g.tick(.025);
        check(r.s>=last-.0001,'backward turn');
        if(!r.path) {
          const offset=r.x-World.STREETS[r.street];
          check(offset>.45 && offset<1.6,'wrong side of street '+r.street);
        } else if (Math.abs(r.head)>Math.PI/4) {
          check((26-r.s)*dir>.5 && r.head*dir>0,'wrong side on turn '+from+'→'+to+' at '+r.s);
          if(Math.abs(Math.cos(r.head))<.001) {
            samples++;
            check(Math.abs(r.s-(dir>0?World.LANES.carNear:World.LANES.carFar))<.01,'lane centre');
          }
        }
      }
      check(samples>20 && r.street===to && !r.path && !r.hits,'unfinished turn '+from+'→'+to);
    }
    for (const dir of [-1,1]) for(const turn of [-1,1]) {
      g.start({...g.offer(1),theme:'old',rain:false,n:12,seed:237,street:1,house:4});
      const r=g.R;
      r.npcT=r.njT=100;r.s=20;r.brake=true;
      for(const c of g.chunks.values()){ c.lanes=[]; c.crit=[]; c.plan.feats.fill(null); }
      const n=g.spawnNpc(0,15,dir,1);
      n.s=dir>0?21:30.3;n.to=1+turn;n.wait=0;n.v=n.v0=6;
      let across=false;
      for(let j=0;j<200 && n.k===1;j++){
        g.tick(.025);
        if(n.path && Math.abs(n.x-World.STREETS[1]-n.off)>2 && Math.abs(n.x-World.STREETS[1+turn]-n.off)>2) {
          check((26-n.s)*turn>.95,'wrong lane for other rider');
          across=true;
        }
      }
      check(across && n.k===1+turn && (n.x-World.STREETS[n.k])*dir>0,'wrong exit for other rider');
    }
  });
  console.log('PASS four ordinary and two final courier turns, four oncoming and same-direction NPC turns');
  // Обычные заказы с остановкой в первом квартале после старта. Ждём проезда без перемотки позиции машин.
  for(const [seed,id,near] of [[1,'ziu9',true],[2,'liaz677',true],[3,'lm68m',false],[4,'ikarus260',false]]) {
    await p.evaluate(({seed,id,near}) => {
      const g = __game;
      g.start({...g.offer(1),theme:'old-a',street:1,house:4,n:12,seed,rain:false});
      g.R.brake = true; g.R.s = 34; g.rebuild();
      const c = g.chunks.get(1), {tramNear,tramFar,carNear,carFar} = World.LANES;
      const u = id==='lm68m' ? (near?tramNear:tramFar) : (near?carNear:carFar);
      const q = c.stops.find(s=>s.u===u);
      check(c.line===id && q && q.wait.length,'missing stop '+id);
      let boarded=false, departed=false;
      for(let i=0;i<900;i++) {
        g.tick(.05);
        if(q.board) {
          const m = q.board;
          check(m.o.userData.model===id && Math.abs(m.x-q.x)<.45 && m.v===0,'stop alignment '+id+' dx='+Math.abs(m.x-q.x)+' speed='+m.v+' t='+m.at);
          for(const w of q.wait.filter(w=>w.on)) {
            const door = m.x + m.dir*(id==='liaz677'?2.63:0);
            check(Math.abs(w.door-door)<.001 && Math.abs(w.doorZ+u+q.s*m.hw)<.001,'boarding position '+id);
          }
          if(q.wait.every(w=>w.gone && !w.o.visible)) boarded=true;
        } else if(boarded) { departed=true; break; }
      }
      check(boarded && departed,'no boarding or departure '+id);
    },{seed,id,near});
    console.log('PASS stop, boarding and departure '+id);
  }
}).catch(e=>{console.error(e);process.exitCode=1;});
