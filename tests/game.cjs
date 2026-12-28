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
  const p2=await make({save:{done:123,goal:{s:500000},st:{dodge:3000}}});
  assert.deepEqual(await p2.evaluate(()=>{
    const g=__game,s=g.save,c=id=>Comic.CH.find(h=>h.id===id).open(s);
    g.go('goal');const r=[s.hero.legs,s.hero.stam,c('new'),c('push'),c('sea'),!!q('[data-g=sea]')];
    s.story.push('new');s.done=319;g.attract();r.push(c('push'));s.done=320;g.attract();r.push(c('push'),c('sea'));
    s.story.push('push');g.go('goal');r.push(c('sea'),!!q('[data-g=sea]'));
    clickQA('[data-g=sea]');Comic.stop();r.push(s.goal.day,s.story.includes('sea'));
    s.story=[];r.push(c('sea'));return r;
  }),[5,5,true,false,false,false,false,true,false,true,true,1,true,true]);
  console.log('PASS chapter thresholds, ending gates and replay');
}).catch(e=>{console.error(e);process.exitCode=1});
