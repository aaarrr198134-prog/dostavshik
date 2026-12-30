// Рисунок комикса и оба режима отрисовки героя на базе.
require('./harness.cjs')(async make => {
  const page=await make({vp:{width:390,height:844},save:{d:{n:1,clock:80,sta:90,psy:85}}});
  await page.waitForFunction(()=>!document.getElementById('load'));
  await page.evaluate(()=>{
    Base.load();
    __game.day.enter(true);
  });
  await page.waitForFunction(()=>Base.state>=2,null,{timeout:35000});
  await page.evaluate(()=>{
    window.checkHero=(ok,what)=>{if(!ok)throw Error(what)};
    checkHero(Base.state===2 && Story.kit.set==='base','base not loaded');
    Story.tick(.05);
    Story.render();
    const [p,dispatcher,anya]=Base.G.all;
    const mesh=p.parts.courier, a=mesh.geometry.attributes;
    checkHero(mesh.isSkinnedMesh && mesh.skeleton===p.sk,'disconnected rig');
    checkHero(anya.parts.eyes && dispatcher.parts.eyes,'changed a visitor');
    checkHero(Object.values(a).every(v=>v.array.every(Number.isFinite)),'invalid geometry');
    for(let i=0;i<a.position.count;i++) {
      checkHero(a.skinIndex.getX(i)<p.sk.bones.length && a.skinIndex.getY(i)<p.sk.bones.length,'invalid joint');
      checkHero(Math.abs(a.skinWeight.getX(i)+a.skinWeight.getY(i)-1)<1e-5,'invalid weight');
    }
    const colors=Kostya.clothes({top:'#1f5f66',look:{legs:'#262a33',feet:'#d5d3cc'}});
    for(const k of ['top','bot','shoe','skin','hair','stripe'])
      checkHero(colors[k]===Comic.rider[k],'wrong comic color '+k);
    const look={top:'#c2452f',feet:'#e4572e',legs:'#17181d',short:1};
    const kit=Kostya.clothes({top:look.top,look});
    checkHero(kit.top===look.top && kit.bot===look.legs && kit.shoe===look.feet && kit.short,'outfit replaced');
    window.readyHero={act:'wait',k:.34,clock:.25,fat:1,str:0,look,top:look.top,hp:100,bike:__game.save.bike,news:0,psy:85,anya:false};
    Story.live(Story.hubOld(()=>readyHero));
    Story.tick(.05);
    Story.render();
    let preview=false;
    Story.kit.sc.traverse(o=>{if(o.material?.uniforms?.face?.value?.isCanvasTexture)preview=true});
    checkHero(preview,'missing comic face in loading scene');
  });
  console.log('PASS comic colors, clothes, skinning, visitors and loading scene on mobile');
  await page.setViewportSize({width:840,height:600});
  await page.evaluate(()=>{
    const state=readyHero;
    Story.live(Story.hub(()=>state));
    const advance=(act,sec)=>{
      state.act=act;
      for(let i=0;i<sec*20;i++)Story.tick(.05);
      return Base.G.all[0];
    };
    const p=advance('wait',1);
    const face=()=>p.parts.courier.material.uniforms.face.value;
    const smile=face();
    const pixels=smile.image.getContext('2d').getImageData(0,0,256,256).data;
    checkHero(pixels.some((v,i)=>i%4===3 && v>0),'empty face');
    state.psy=12;advance('wait',.5);
    checkHero(face()!==smile,'no sad expression');
    state.psy=85;advance('wait',.5);
    checkHero(face()===smile,'face texture not reused');
    const seen=new Set([smile]);
    for(const [act,prop] of [['call','phone'],['eat','bun'],['rest'],['sweep'],['cat'],['fix','wrench'],['talk'],['box']]) {
      const current=advance(act,6);
      checkHero(p===current,'unnecessary actor change '+act);
      checkHero(Object.values(p.B).every(b=>b.matrixWorld.elements.every(Number.isFinite)),'bad pose '+act);
      if(prop)checkHero(p.hold[prop].visible && p.hold[prop].parent.parent===p.B.handR,'lost prop '+prop);
      if(act==='call')Story.render();
      seen.add(face());
    }
    checkHero(seen.size>=5,'missing expressions');
    const old=p.parts.courier.geometry;
    let released=false;
    old.addEventListener('dispose',()=>{released=true});
    state.fat=0;state.str=1;state.look.short=0;state.top='#2c5fa3';
    const trained=advance('wait',1);
    Story.render();
    checkHero(released && trained!==p,'stale actor on outfit change');
    checkHero(trained.parts.courier.geometry.attributes.position.count<old.attributes.position.count,'shorts still equipped');
    checkHero(trained.B.clavL.position.x<p.B.clavL.position.x,'unchanged build');
    Story.stop();
    checkHero(!Base.G,'base did not close');
  });
  console.log('PASS expressions, eight base activities, held objects, costume and physique changes');
}).catch(e=>{console.error(e);process.exitCode=1;});
