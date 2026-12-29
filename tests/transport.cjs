// Проверка моделей, совместимости с движением и посадки в самой игре.
const assert = require('node:assert/strict');
require('./harness.cjs')(async make => {
  const p = await make({vp:{width:720,height:540},save:{d:{n:1,clock:80,sta:90,psy:85}}});
  const models = await p.evaluate(() => {
    Math.random = World.rng(777);
    window.check = (ok, desc) => { if (!ok) throw Error(desc); };
    const seen = new Set(), cache = new Map();
    const sizes = {car:[2,.95,26],taxi:[2,.95,26],van:[2.5,1.05,32],bus:[3.7,1.1,38],scooter:[1.1,.45,16]};
    for (let seed=1;seed<=20;seed++) {
      const c = World.chunk(1,{feats:[null,null,null]},'old',15,3,seed,false);
      for (const l of c.lanes.filter(l=>!l.ped)) {
        if (l.stop!==undefined) check(l.list.some(m=>m.type==='bus'),'no service '+seed);
        for (const m of l.list) {
          const {model,doorSide,electric} = m.o.userData, geo = m.o.geometry;
          seen.add(model);
          const [hl,hw,dmg] = sizes[m.type];
          check(m.hl===hl && m.hw===hw && m.dmg===dmg,'collision rules '+model);
          if (!geo.boundingBox) geo.computeBoundingBox();
          const {min,max} = geo.boundingBox;
          check(min.x>=-hl && max.x<=hl && min.z>=-hw && max.z<=hw,'outside hitbox '+model);
          check(Math.abs(min.y)<.001 && Number.isFinite(max.y),'bad height '+model);
          check(geo.attributes.position.count/3<3500 && m.o.children.length===1,'mesh or headlights '+model);
          if(m.type==='bus') {
            check(c.line===model && m.du===0 && m.o.position.z===-l.u,'off route '+seed);
            const side = l.u===World.LANES.carNear ? 1 : -1;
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
    return [...seen].sort();
  });
  assert.deepEqual(models,['lm68m','ziu9','liaz677','ikarus260','gaz24','gaz24-taxi','vaz2106','vaz2104','raf2203','gaz53','izh'].sort());
  console.log('PASS eleven vehicle variants, collision bounds, wire alignment and reuse');
  // Обычные заказы с остановкой в первом квартале после старта. Ждём проезда без перемотки позиции машин.
  for(const [seed,id,near] of [[1,'ziu9',true],[2,'liaz677',true],[3,'lm68m',false],[4,'ikarus260',false]]) {
    await p.evaluate(({seed,id,near}) => {
      const g = __game;
      g.start({...g.offer(1),theme:'old-a',street:1,house:4,n:12,seed,rain:false});
      g.R.brake = true; g.R.s = 34; g.rebuild();
      const c = g.chunks.get(1), u = near?World.LANES.carNear:World.LANES.carFar;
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
