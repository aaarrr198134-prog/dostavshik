const assert = require('node:assert/strict');
require('./harness.cjs')(async make=>{
  const fallback=await make({noGL:true});
  assert.equal(await fallback.locator('#retryGL').isVisible(),true);
  console.log('PASS WebGL fallback');
  const p=await make({save:{d:{n:2,clock:30,sta:90,psy:75}}});
  await p.evaluate(()=>{
    window.orgRAF=window.requestAnimationFrame;
    window.requestAnimationFrame=fn=>{
      if(fn.name==='frame'){window.testFrame=fn;return 0}
      return orgRAF(fn);
    };
  });
  await p.waitForFunction(()=>!!window.testFrame);
  const elapsed=await p.evaluate(()=>{
    const g=__game,s=g.save;
    clickQA('#playb');
    const draw=Story.render,step=Story.tick,tune=g.Tune.add;
    Story.render=()=>{};Story.tick=()=>{};g.Tune.add=()=>{};window.__manual=false;
    let t=performance.now()+50;testFrame(t);
    const measured=[60,30,20,15,10].map(fps=>{
      const a=s.d.clock;
      for(let i=0;i<10*fps;i++)testFrame(t+=1000/fps);
      return s.d.clock-a;
    });
    Story.render=draw;Story.tick=step;g.Tune.add=tune;window.__manual=true;window.requestAnimationFrame=orgRAF;
    return measured;
  });
  assert(elapsed.every(x=>Math.abs(x-10)<.001));
  console.log('PASS clock at 10–60 fps');
  const speed=await p.evaluate(()=>{
    const g=__game;
    return ['old-w','winter','sunset-w','night-w','old'].map(theme=>{
      g.start({...g.offer(0),theme,rain:false});
      const r=g.R;r.s=9;g.chunks.get(0).plan.feats[1]={kind:'puddle',u:9.5};
      r.speed=6;r.brake=true;g.tick(.01);return r.speed;
    });
  });
  assert(speed.slice(0,4).every(s=>s===speed[0]&&s>speed[4]));
  console.log('PASS four winter themes');
  const damage=await p.evaluate(()=>{
    const g=__game;
    g.start(g.offer(0));
    g.chunks.get(0).crit.push({kind:'ball',t:.565,st:0,k:1,s:g.R.s,o:[World.ball()],q:{}});
    g.tick(.01);
    const hp=g.R.hp;
    g.R.s=g.R.o.n*World.SEG+9;advanceQA(2);
    return [hp,g.save.st.hits,g.save.st.clean];
  });
  assert.deepEqual(damage,[94,1,0]);
  console.log('PASS damaging obstacles cancel clean delivery');
  const view=await make({save:{d:{n:60,clock:440,sta:88,psy:45},hp:65,money:125000,goal:{s:465450},done:650,total:645000}});
  for(const [width,height] of [[320,568],[360,640],[390,844],[568,320],[667,375],[844,390],[1280,720]]){
    await view.setViewportSize({width,height});
    await view.evaluate(()=>{
      const g=__game;
      const rect=id=>document.querySelector(id).getBoundingClientRect();
      const within=id=>{
        const a=rect(id);
        if(a.left<0||a.right>innerWidth||a.top<0||a.bottom>innerHeight)throw Error(id+' outside '+innerWidth);
      };
      const apart=(a,b)=>{
        const x=rect(a),y=rect(b);
        if(x.left<y.right&&x.right>y.left&&x.top<y.bottom&&x.bottom>y.top)throw Error(a+' overlaps '+b+' at '+innerWidth);
      };
      g.save.d.eve=1;g.day.enter();
      apart('#eh','#eve [data-goal]');apart('#ese','#eve [data-goal]');
      g.save.d.eve=0;
      g.start({...g.offer(1),rain:false,street:1,theme:'old-a',house:33});
      g.tick(.01);g.hud(.01);
      ['#padL','#padR','#hv','#pause'].forEach(within);
      apart('#stat','#hv');apart('#padL','#padR');
      g.R.t=g.R.o.limit+130;g.hud(.01);
      apart('#stat','#hv');apart('#clock','#way');g.attract();g.go('title');
    });
  }
  console.log('PASS seven viewport sizes');
}).catch(e=>{console.error(e);process.exitCode=1});
