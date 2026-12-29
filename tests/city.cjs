// Проверяем районы на настоящих кварталах, в телефоне и в поездке.
const assert = require('node:assert/strict');
require('./harness.cjs')(async make => {
  const p = await make({vp:{width:320,height:680},save:{d:{n:1,clock:80,sta:95,psy:90}}});
  await p.evaluate(() => {
    Math.random = World.rng(427);
    window.check = (ok, msg) => { if (!ok) throw Error(msg); };
    window.districts = {old:'Адмиралтейский', sunset:'Петроградская сторона', island:'Васильевский остров', night:'Коломна'};
  });
  const test = async (label, fn) => { await p.evaluate(fn); console.log('PASS '+label); };
  await test('Petersburg in four seasons, including legacy winter orders', () => {
    const g = __game;
    const themes = Object.keys(districts).flatMap(d => ['','-a','-w','-s'].map(s => d+s)).concat('winter');
    for (const theme of themes) {
      const t = World.THEMES[theme];
      check(t.name === districts[t.district] && t.district === (theme==='winter'?'island':theme.split('-')[0]), theme);
      const street = ['', '-a', '-s'].indexOf(theme.slice(theme.split('-')[0].length));
      g.start({...g.offer(0),theme,street:street<0?2:street,house:88,seed:1234,rain:false});
      const c = g.chunks.get(0), mesh = c.grp.userData.own.find(o => o.attributes.kind);
      const {kind,position} = mesh.attributes;
      check(c.canal && kind.array.includes(World.K.canal) && kind.array.includes(World.K.gold), 'no waterfront '+theme);
      check(Number.isFinite(mesh.boundingSphere.radius) && position.array.every(Number.isFinite), 'bad geometry '+theme);
      check(position.count < 210000, 'excessive geometry '+theme);
      const addr = q('#addr');
      check(addr.textContent.endsWith(', 88') && !addr.textContent.includes('undefined'), theme+' address');
      check(addr.scrollWidth <= addr.clientWidth+1, 'truncated '+addr.textContent+' '+addr.scrollWidth+'/'+addr.clientWidth);
    }
    g.render();
  });
  await test('district art and address on the phone', () => {
    const g = __game, cards = new Set();
    g.day.enter(true); advanceQA(5);
    for (const theme of ['old-a','sunset-s','island','night-w','winter']) {
      const o = g.day.inbox[0].o;
      Object.assign(o, {theme, street:1, house:83});
      clickQA('#call'); clickQA('[data-pv]');
      const pic = q('.ppic svg'), info = q('#pc').textContent;
      check(info.includes(World.THEMES[theme].name) && info.includes(', 83'), 'wrong card '+theme);
      check(pic && !pic.innerHTML.includes('undefined') && !info.includes('undefined'), theme);
      if (theme !== 'winter') cards.add(pic.innerHTML);
      clickQA('#px');
    }
    check(cards.size === 4, 'identical district art');
  });
  await test('bridge with route obstacles, traffic and dry destination', () => {
    const plan = {feats:[{kind:'stairs'},{kind:'hill'},{kind:'works'}]};
    const build = (theme, end=false) => World.chunk(3,{...plan,noTraffic:end},theme,14,3,3781,false);
    const a=build('old'), b=build('sunset'), end=build('island',true);
    const lanes = c => JSON.stringify(c.lanes.map(l=>[l.u,l.dir,l.list.map(v=>[v.type,v.x,v.v0])]));
    check(a.canal && b.canal && !end.canal && !end.lanes.length, 'canal at destination');
    check(a.lanes.length && lanes(a)===lanes(b), 'district affects traffic');
    check(World.heightAt('stairs',11)>0 && World.heightAt('hill',11)>0, 'raised road');
    for (const c of [a,b,end]) {
      const mesh = c.grp.userData.own.find(o=>o.attributes.kind);
      check(mesh.attributes.kind.array.includes(World.K.canal) === c.canal, 'canal mesh');
      c.grp.userData.own.forEach(o=>o.dispose());
    }
  });
  await test('comic street scenes have valid paths', () => {
    for (const key of ['walk','anya','hire','first','meet','race','nin','legend','end','bench']) {
      const svg = Comic.art(key);
      check(!/NaN|undefined/.test(svg) && svg.includes('<path'), key);
      const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
      check(!doc.querySelector('parsererror'), key+' SVG');
    }
  });
  const result = await p.evaluate(() => {
    const g=__game, deliveries=g.save.done, total=g.save.total;
    g.start({...g.offer(0),theme:'old-a',street:1,n:6,seed:5102,rain:false},2);
    const sign = g.chunks.get(0).grp.userData.sign;
    let disposed = 0, bridges = new Set();
    for (const target of [sign,sign.map]) target.addEventListener('dispose',()=>disposed++);
    for(let i=0;i<4000 && g.mode==='ride';i++) {
      const c = g.chunks.get(Math.floor(g.R.s/World.SEG));
      if(c?.canal) bridges.add(c.i);
      g.tick(.05);
    }
    return {mode:g.mode, deliveries:g.save.done-deliveries, paid:g.save.total>total, bridges:[...bridges],disposed};
  });
  assert.deepEqual(result,{mode:'over',deliveries:1,paid:true,bridges:[0,3],disposed:2});
  console.log('PASS delivery across two canals, payment and sign disposal');
}).catch(e => {console.error(e);process.exitCode=1;});
