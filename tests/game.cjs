const assert = require('node:assert/strict');
require('./harness.cjs')(async make=>{
  const p=await make({save:{d:{n:2,clock:30,sta:10,psy:45},hp:65}});
  const test=async (name,fn)=>{await p.evaluate(fn);console.log('PASS '+name)};
  await p.evaluate(()=>{window.check=(pass,desc)=>{if(!pass)throw Error(desc)}});
  await test('calendar, 600 seconds',()=>{
    const d=__game.day;
    check(d.LEN===600,'duration');
    for(let i=1;i<=61;i++){
      const c=d.cal(i);
      check(c.y===Math.floor((i-1)/20)+1&&c.d===(i-1)%5+1&&c.s.k===['a','w','s',''][Math.floor((i-1)/5)%4],'calendar '+i)
    }
  });
  await test('interrupted lunch and full meal',()=>{
    clickQA('#playb');let s=__game.save;
    clickQA('#beat');clickQA('[data-food=lunch]');advanceQA(.2);clickQA('#brest');
    check(s.money===495&&s.st.spent===5&&s.d.sta<12&&s.d.sta>10&&s.d.clock<31,'partial '+JSON.stringify([s.money,s.st.spent,s.d]));
    check(localSave().money===495&&!localSave().d.meal,'partial save');
    clickQA('#brest');s.d.sta=10;s.d.clock=30;s.d.psy=45;clickQA('#beat');clickQA('[data-food=lunch]');advanceQA(8);
    check(s.money===315&&s.st.spent===185&&s.d.sta>63&&s.d.sta<65&&Math.abs(s.d.clock-63.333)<.01,'complete');
  });
  await test('order eligibility and burnout',()=>{
    let g=__game,s=g.save;s.d.sta=4;g.day.enter();advanceQA(6.5);clickQA('#beat');clickQA('[data-food=coffee]');clickQA('#call');clickQA('[data-pv]');
    check(q('[data-pyes]').disabled,'low stamina');advanceQA(3.2);
    check(!q('[data-pyes]').disabled,'button not updated');
    s.d.sta=8.05;advanceQA(2);check(q('[data-pyes]').disabled,'cannot take below 8');
    s.d.psy=.05;s.d.sta=60;advanceQA(.9);
    check(s.d.eve&&s.d.burn&&q('#phone').hidden&&!q('#eve').hidden,'burnout');
  });
  await test('late meal, evening deposit',()=>{
    let g=__game,s=g.save;s.d.eve=s.d.burn=0;s.d.psy=50;s.d.clock=599.5;s.d.sta=18;s.money=450;g.day.enter();
    clickQA('#beat');clickQA('[data-food=lunch]');advanceQA(2.5);
    check(s.d.eve&&s.money===447&&s.d.sta<19&&s.d.clock===600,'meal cutoff '+s.money);
    check(!q('[data-eve=gym]').disabled,'gym affordable');
    clickQA('#eve [data-goal]');clickQA('[data-g=all]');clickQA('#goal [data-go=back]');
    check(!q('#eve').hidden&&s.money===0&&q('[data-eve=gym]').disabled,'gym after deposit');
  });
  await test('burnout during a delivery',()=>{
    let g=__game,s=g.save;s.d.eve=s.d.burn=0;s.d.psy=0.0001;s.d.clock=30;s.d.sta=70;s.money=500;
    g.start({...g.offer(0),rain:false});g.R.s=g.R.o.n*World.SEG+9;g.R.t=20;advanceQA(2);
    check(s.d.burn,'burn flag');clickQA('#nextb');check(s.d.eve&&s.d.burn,'must end shift');
  });
  await test('broken vehicle, cancellation, roadside repair',()=>{
    const g=__game,s=g.save;s.d.eve=s.d.burn=0;s.d.sta=89;s.hp=5;s.money=350;s.d.psy=70;
    g.start(g.offer(0));g.hurt(20,'Люк!',.9,0,'flip');clickQA('#pause');clickQA('#quit');
    check(s.hp===0&&!localSave().trip,'quit');
    advanceQA(7);clickQA('#call');clickQA('[data-pv]');clickQA('[data-pyes]');advanceQA(.9);
    check(g.R.hp===0&&g.R.fix>4&&g.R.speed===0,'restart');
    advanceQA(4.2);check(g.R.hp===35&&s.money===290,'repair');
  });
  await test('order result after repair',()=>{
    const g=__game,s=g.save;g.R.s=g.R.o.n*World.SEG+9;g.R.hp=65;g.R.t=20;s.tasks=[];advanceQA(2);
    check(!q('#fixr').hidden,'needs repair');
    clickQA('#res [data-go=shop]');clickQA('#fixb');clickQA('#shop [data-go=back]');
    check(s.hp===100&&q('#fixr').hidden&&q('#rclk').textContent.includes(g.day.hm()),'stale result '+q('#rclk').textContent);
  });
  const expected=await p.evaluate(()=>{
    const g=__game,s=g.save;s.d.sta=90;g.day.enter();advanceQA(7);clickQA('#call');clickQA('[data-pv]');clickQA('[data-pyes]');
    advanceQA(6.3);g.hurt(20,'Люк!',.9,0,'flip');g.R.fine=10;
    return [g.R.o.seed,g.R.s,g.R.t,g.R.hp,g.R.fine,g.R.hits,s.d.clock,s.d.psy];
  });
  await p.reload();await p.locator('#pau').waitFor();
  assert.deepEqual(await p.evaluate(()=>{const g=__game;return [g.R.o.seed,g.R.s,g.R.t,g.R.hp,g.R.fine,g.R.hits,g.save.d.clock,g.save.d.psy]}),expected);
  assert.deepEqual(await p.evaluate(()=>{const g=__game;clickQA('#res1');advanceQA(1);g.R.s=g.R.o.n*World.SEG+9;advanceQA(2);return [g.mode,!!localSave().trip,g.save.done]}),['over',false,3]);
  console.log('PASS reload into paused ride, finish once');
  const p2=await make({save:{done:123,goal:{s:65000},st:{dodge:3000}}});
  assert.deepEqual(await p2.evaluate(()=>{
    const g=__game,s=g.save,c=id=>Comic.CH.find(h=>h.id===id).open(s);
    g.go('goal');const r=[s.hero.legs,s.hero.stam,c('new'),c('push'),c('sea'),!!q('[data-g=sea]')];
    s.story.push('new');s.done=319;g.attract();r.push(c('push'));s.done=320;g.attract();r.push(c('push'),c('sea'));
    s.story.push('push');g.go('goal');r.push(c('sea'),!!q('[data-g=sea]'));
    clickQA('[data-g=sea]');Comic.stop();r.push(s.goal.day,s.story.includes('sea'));
    s.story=[];r.push(c('sea'));return r;
  }),[5,5,true,false,false,false,false,true,false,true,true,1,true,true]);
  console.log('PASS chapter thresholds, ending gates and replay');
  const shop=await make({save:{money:53000}});
  const receipt=await shop.evaluate(()=>{
    const g=__game,s=g.save;
    g.go('shop');clickQA('[data-tab=bike]');
    const prices=[],charges=[];
    for(const id of ['city','mtb','road','cargo','e']){
      const selector='[data-b='+id+']',before=s.money;
      prices.push(Number(q(selector).textContent.replace(/\D/g,'')));
      clickQA(selector);charges.push(before-s.money);
    }
    clickQA('[data-b=old]');clickQA('[data-b=city]');
    return [prices,charges,s.money,s.st.spent,s.own,s.bike];
  });
  const prices=[3000,7000,10000,14000,19000];
  assert.deepEqual(receipt,[prices,prices,0,53000,['old','city','mtb','road','cargo','e'],'city']);
  console.log('PASS listed prices, purchases and free switching');
  assert.deepEqual(await shop.evaluate(()=>{
    const g=__game,s=g.save;
    g.go('goal');
    const out=[s.goal.need,s.goal.share,q('[data-gs="30"]').getAttribute('aria-pressed')];
    function deliver(){
      g.start({...g.offer(0),pay:800,tip:200,rain:false});
      g.R.s=g.R.o.n*World.SEG+9;advanceQA(2);
      out.push(g.R.sum,g.R.jar.n,s.goal.s,s.money);
    }
    deliver();
    s.goal.s=64950;s.streak=0;deliver();
    out.push(q('#rl').textContent.includes('До полной копилки'));
    s.streak=0;deliver();
    return out;
  }),[65000,30,'true',1000,300,300,700,1000,50,65000,1650,true,1000,0,65000,2650]);
  console.log('PASS 30% including tips, last partial deposit and full jar');
  const old=await make({save:{money:500,total:80000,goal:{s:70000,need:500000,share:10}}});
  const balances=()=>old.evaluate(()=>{
    const s=__game.save;
    return [s.money,s.total,s.goal.s,s.goal.need,s.goal.share];
  });
  assert.deepEqual(await balances(),[5500,80000,65000,65000,30]);
  await old.evaluate(()=>{__game.go('shop');clickQA('[data-tab=bike]');clickQA('[data-b=city]')});
  await old.reload();await old.locator('#title').waitFor();
  assert.deepEqual(await balances(),[2500,80000,65000,65000,30]);
  console.log('PASS one-time return of excess savings');
  const manual=await make({save:{goal:{s:650,need:500000,share:20}}});
  assert.deepEqual(await manual.evaluate(()=>{
    __game.go('goal');
    const values=[__game.save.goal.share,q('#gt').textContent.includes('Открыто 1 из 100')];
    clickQA('[data-gs="10"]');return values;
  }),[20,true]);
  await manual.reload();await manual.locator('#title').waitFor();
  assert.equal(await manual.evaluate(()=>__game.save.goal.share),10);
  console.log('PASS previous custom rate and new manual selection');
}).catch(e=>{console.error(e);process.exitCode=1});
