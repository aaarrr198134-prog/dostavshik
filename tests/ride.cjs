// Мобильное управление, приоритет на переходах, обучение и зимние поездки.
const assert = require('node:assert/strict');
require('./harness.cjs')(async make => {
  const p = await make({vp:{width:390,height:844}, save:{d:{n:6,clock:80,sta:90,psy:85}}});
  await p.waitForFunction(()=>!q('#load'));
  async function toggle(id) {
    await p.locator(id).click();
    await p.waitForFunction(()=>document.fullscreenElement && q('#fullTitle').getAttribute('aria-pressed')==='true');
    await p.locator(id).click();
    await p.waitForFunction(()=>!document.fullscreenElement && q('#fullPause').getAttribute('aria-pressed')==='false');
  }
  await toggle('#fullTitle');
  await p.evaluate(async()=>{
    window.check = (ok,why)=>{ if(!ok) throw Error(why) };
    const root = document.documentElement;
    root.requestFullscreen = ()=>Promise.reject(Error('unsupported'));
    clickQA('#fullTitle');
    await waitSim();
    check(q('#screenHelp').open,'no fallback');
    q('#screenHelp').close();
    delete root.requestFullscreen;
    clickQA('[data-go="hist"]');
    clickQA('#hist [data-school]');
  });
  console.log('PASS mobile fullscreen, exit and rejected requests');
  for(const [width,height] of [[320,568],[568,320],[390,844],[1280,720]]) {
    await p.setViewportSize({width,height});
    await p.evaluate(()=>{
      const body=q('#school'), topics=q('#schoolTopic');
      check(body.open && topics.options.length===19,'lesson count');
      for(let j=0;j<topics.options.length;j++) {
        topics.selectedIndex=j;
        topics.dispatchEvent(new Event('change'));
        const art=q('#schoolArt svg:last-child');
        check(art.childElementCount>0 && !/NaN|undefined/.test(art.outerHTML),'broken panel '+j);
        check(body.scrollHeight<=body.clientHeight+1 && body.scrollWidth<=body.clientWidth+1,'clipping '+j+' at '+innerWidth);
        check(q('#schoolKeys').hidden !== (j===16),'wrong feint page');
      }
    });
  }
  await p.setViewportSize({width:390,height:844});
  await p.evaluate(()=>{
    clickQA('#schoolPrev');
    check(q('#schoolTopic').selectedIndex===17,'previous frame');
    clickQA('#schoolNext');clickQA('#schoolNext');
    check(!q('#school').open && !q('#hist').hidden && __game.save.story.join()==='intro','lesson changed story');
    Math.random=World.rng(137);
    const g=__game;
    window.road=(theme='old',seed=236)=>{
      g.start({...g.offer(1),kind:'Рядом',rain:false,n:16,theme,seed,house:24,street:1,limit:160});
      const r=g.R;
      r.npcT=r.njT=r.birdT=100;
      for(const c of g.chunks.values()){ c.lanes=[]; c.crit=[]; }
      return r;
    };
    window.step=sec=>{ advanceQA(sec);g.hud(.01); };
    const r=road(); clickQA('#pause');
    const t=r.t; clickQA('#pau [data-school]');clickQA('#schoolArt');clickQA('#schoolClose');
    check(r===g.R && r.t===t && !q('#pau').hidden,'lesson lost paused trip');
  });
  await toggle('#fullPause');
  await p.evaluate(()=>clickQA('#res1'));
  console.log('PASS 19 illustrated lessons, four viewport sizes and return to paused ride');

  // Проверяем настоящие события удержания, блокировку до полного заряда и рост навыка.
  await p.locator('#bG').hover();
  await p.mouse.down();
  await p.evaluate(()=>{
    const r=__game.R;
    r.inv=60;
    step(.8);
    check(r.boosting && Math.abs(r.energy-.75)<.00001,'starting sprint '+r.energy);
  });
  await p.mouse.up();
  await p.evaluate(()=>{
    check(q('#bG').disabled && !__game.R.boosting && q('#boostTime').textContent==='2 с','partial recharge');
  });
  await p.keyboard.down('ArrowUp');
  await p.evaluate(()=>{
    const r=__game.R;
    step(1.7);
    check(q('#bG').disabled && !r.boosting,'early keyboard retry');
    step(.05);
    check(!q('#bG').disabled && r.energy===1 && !r.boosting,'charge lock');
  });
  await p.keyboard.up('ArrowUp');
  await p.keyboard.down('ArrowUp');
  await p.evaluate(()=>{
    const r=__game.R;
    step(3.2);
    check(q('#bG').disabled && !r.boosting && r.energy===0 && q('#boostTime').textContent==='7 с','full depletion '+r.energy);
    step(7.05);
    check(!q('#bG').disabled && !r.boosting && r.energy===1,'unexpected repeat');
  });
  await p.keyboard.up('ArrowUp');
  await p.evaluate(()=>{
    road().inv=60;__game.save.hero.stam=10;
  });
  await p.keyboard.down('ArrowUp');
  await p.evaluate(()=>{
    const g=__game, r=g.R;
    step(3.2);
    check(r.boosting && Math.abs(r.energy-.5)<.00001,'stamina did not extend sprint');
    step(3.2);
    check(q('#bG').disabled && r.energy===0,'max sprint '+r.energy);
    step(4.7);
    check(!q('#bG').disabled && !r.boosting,'max cooldown');
    g.save.d.sta=0;g.hud(.01);
    check(q('#bG').disabled && q('#boostLabel').textContent==='Нет сил','rest required');
    g.save.hero.stam=0;g.save.d.sta=90;
  });
  await p.keyboard.up('ArrowUp');
  console.log('PASS boost lock, recharge, no repeat, fatigue and endurance levels 0 and 10');
  await p.evaluate(()=>{
    const g=__game;
    for(const dir of [-1,1]) {
      const r=road(), c=g.chunks.get(0);
      const m={o:World.walker(World.rng(6),false),type:'ped',hl:.4,hw:.4,dir,du:0,v:4,v0:4,k:1,ph:0,mood:30,hold:0,dmg:9,x:r.x-dir*2};
      c.lanes=[{ped:1,u:22.8,list:[m],span:60,dir}];
      r.s=22.8;r.brake=true;step(1.4);
      check((r.x-m.x)*dir>1 && m.v<.1 && r.hits===0 && r.fine===0,'pedestrian walked into courier '+dir);
      r.s=25;step(.8);
      check((m.x-r.x)*dir>0 && !r.hits,'pedestrian did not restart');
      r.brake=false;r.speed=6;r.s=21.31;m.x=r.x;m.v=m.v0=0;
      step(.05);
      check(r.hits===1 && r.fine===10 && m.fall,'courier must yield to pedestrian');
      step(.2);
      check(r.hits===1 && r.fine===10,'duplicate pedestrian collision');
    }
  });
  console.log('PASS crossing in both directions, first arrival and only one fine');
  await p.evaluate(()=>{
    const g=__game;
    window.ambush=()=>{
      const r=road();r.speed=6;
      const n=g.spawnNpc(1,r.s,1,1);n.v=6;
      step(.05);check(n.st==='aim','no ninja attack');
    };
    ambush();step(1.05);check(g.R.hits===1 && !g.R.dodge,'unopposed ninja');
    ambush();
  });
  await p.keyboard.down('ArrowUp');
  await p.evaluate(()=>step(.1));
  await p.keyboard.up('ArrowUp');
  await p.keyboard.down('ArrowDown');
  await p.evaluate(()=>{
    step(.05);
    check(__game.R.dodge===1 && !__game.R.hits && __game.R.npc[0].st==='gone','gas then brake');
  });
  await p.keyboard.up('ArrowDown');
  console.log('PASS ninja attack and gas-then-brake escape');

  await p.evaluate(()=>{
    const g=__game;
    for(const theme of ['old','old-a','night','sunset','island']) {
      const r=road(theme);
      check(r.plans.every(p=>!p.feats.some(f=>f?.kind==='icicle')),'ice in '+theme);
    }
    window.frost=(theme='old-w')=>{
      const r=road(theme),c=g.chunks.get(1),a=c.ice;
      check(a && !c.canal && c.plan.feats.some(f=>!f) && !c.plan.crit[a.k],'bad location '+theme);
      r.street=r.pend=a.k; r.x=World.STREETS[a.k]+.85; r.s=31.25;r.speed=6;
      step(.1);
      check(r.iceWarn && a.ring.visible && !q('#iceDanger').hidden && r.iceWarn.lead>=1.2,'no ice warning');
      return r;
    };
    for(const theme of ['winter','sunset-w','night-w','island-w']) {
      const r=frost(theme);
      r.brake=true;step(2.85);
      check(!r.iceWarn && !r.hits && r.dodge===1 && g.chunks.get(1).ice.f.hit,'braking '+theme);
    }
    const r=frost();r.boost=true;step(2.65);
    check(!r.hits && r.dodge===1,'sprint past ice');
  });
  console.log('PASS winter-only icicles, five snow themes, braking and sprinting');
  const before=await p.evaluate(()=>{
    const r=frost();step(.65);r.boost=true;step(.4);r.boost=false;step(.6);clickQA('#pause');
    check(r.iceWarn && r.iceWarn.at>r.t,'warning lost before save');
    return [r.s,r.t,r.iceWarn.at,r.hp,r.street,r.energy];
  });
  await p.reload();
  await p.locator('#pau').waitFor();
  assert.deepEqual(await p.evaluate(()=>{
    const r=__game.R;
    if(!q('#bG').disabled || r.energy===1) throw Error('reloaded before full cooldown');
    return [r.s,r.t,r.iceWarn.at,r.hp,r.street,r.energy];
  }),before);
  await p.evaluate(()=>{
    const g=__game,r=g.R;
    for(const c of g.chunks.values()) c.lanes=[];
    clickQA('#res1');advanceQA(.9);g.hud(.01);
    if (!g.chunks.get(1).ice.f.hit || r.hits!==1 || r.hp>=100 || r.iceWarn || !q('#iceDanger').hidden) throw Error('missed impact '+[r.hp,r.s,r.t]);
    clickQA('#pause');
  });
  await p.reload();
  await p.locator('#pau').waitFor();
  assert.deepEqual(await p.evaluate(()=>{
    const g=__game,r=g.R;
    clickQA('#res1');advanceQA(.75);
    return [!!g.chunks.get(1).ice,r.plans[1].feats[r.street].hit,r.hits];
  }),[false,1,1]);
  console.log('PASS save during fall, one hit, no second fall after reload');
}).catch(e=>{console.error(e);process.exitCode=1;});
