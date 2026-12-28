// Все запросы направлены на файлы игры или тестовое хранилище в памяти.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const repo=path.resolve(__dirname,'..');
const files=new Set(fs.readdirSync(repo).filter(s=>/^[\w.-]+\.(js|html|woff2)$/.test(s)));
module.exports=async function run(fn) {
  const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true,args:['--use-angle=swiftshader','--mute-audio','--disable-background-networking']});
  const errors=[];
  try {
   const make=async (options={})=>{
    const context=await b.newContext({viewport:options.vp||{width:780,height:560},serviceWorkers:'block',reducedMotion:'reduce'}),p=await context.newPage();
    context.setDefaultTimeout(20000);
    await context.route('**/*',async r=>{
     const u=new URL(r.request().url()),f=u.pathname.slice(1)||'index.html';
     if(u.origin!=='http://localhost'||!files.has(f)){errors.push('blocked '+u.origin);return r.abort()}
     if(f==='config.js')return r.fulfill({contentType:'text/javascript',body:options.cloud?'self.FIREBASE={key:"test",project:"fake-game"}':'self.FIREBASE=null;'});
     return r.fulfill({path:path.join(repo,f)});
    });
    p.on('pageerror',err=>{errors.push(err.message);console.error(err.stack?.slice(0,800))});
    p.on('console',m=>{if(m.type()==='error'&&!options.noGL)errors.push(m.text().slice(0,320))});
    await p.addInitScript(opt=>{
      if(opt.noGL){
        const get=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(kind,...args){
          return kind.includes('webgl') ? null : get.call(this,kind,...args);
        };
      }
      localStorage.setItem('dostavshik-1-q',JSON.stringify({l:7,b:5}));window.__manual=true;
      window.slot='dostavshik-1:'+(opt.cloud?'fb-':'')+'QA';
      if(!localStorage.getItem('dostavshik-me')){
        localStorage.setItem('dostavshik-me',JSON.stringify({name:'Тест',id:'QA',fb:opt.cloud?1:0,e:Date.now()+3600000}));
        if(!opt.empty)localStorage.setItem(slot,JSON.stringify({v:2,seen:{day:1,how:1},film:1,story:['intro'],money:500,nick:'Тест',sound:false,...opt.save}));
      }
      window.localSave=()=>JSON.parse(localStorage.getItem(slot));
      window.q=x=>document.querySelector(x);
      window.clickQA=selector=>{const el=q(selector);if(!el||el.disabled||el.closest('[hidden]'))throw Error('Missing, hidden or disabled '+selector);el.click()};
      window.advanceQA=sec=>{for(let i=0;i<Math.round(sec*20);i++){let g=window.__game;if(g.mode==='base')g.day.tick(.05);else if(g.mode==='ride')g.tick(.05)}};
      window.waitSim=()=>new Promise(r=>setTimeout(r,20));
      if(!opt.cloud)return;
      window.mock={reads:0, commits:[], scores:[], fail:0, block:!!opt.delay,
        remote:opt.remote||null, version:opt.remote?'v1':null, rev:1};
      window.fetch=async (url,options)=>{
        const m=window.mock,response=(data,status=200)=>({ok:status<300,status,json:async()=>data});
        if(url.includes(':runQuery'))return response([]);
        if(url.endsWith('/documents:commit')){
          if(m.fail)return response({},503);
          const {writes}=JSON.parse(options.body),[first,second]=writes;
          if(first.update.name!=='projects/fake-game/databases/(default)/documents/saves/QA'||
            (second&&!second.update.name.endsWith('/scores/QA')))throw Error('Incorrect path');
          if(m.version?first.currentDocument.updateTime!==m.version:first.currentDocument.exists!==false)
            return response({error:{status:'FAILED_PRECONDITION'}},400);
          m.remote=JSON.parse(first.update.fields.json.stringValue);
          m.version='v'+(++m.rev);
          m.commits.push(m.remote);
          if(second)m.scores.push(second.update.fields);
          if(m.drop){m.drop=false;throw new TypeError('no acknowledgement')}
          return response({writeResults:writes.map(()=>({updateTime:m.version}))});
        }
        if(!url.includes('/saves/'))throw Error('Unrecognized mock request');
        m.reads++;
        if(m.block)await new Promise(r=>m.unblock=r);
        if(m.fail)return response({},503);
        return m.remote?response({updateTime:m.version,fields:{json:{stringValue:JSON.stringify(m.remote)}}}):response({},404);
      };
    },options);
    await p.goto('http://localhost/index.html');
    if(options.noGL){await p.locator('#retryGL').waitFor();return p}
    await p.locator('#title').waitFor();
    await p.waitForFunction(()=>window.__game && __game.R && q('#load')?.style.pointerEvents!=='auto');
    if(!options.delay)await p.waitForFunction(()=>!q('#title').inert);
    return p;
   };
   await fn(make);
   if(errors.length)throw Error('Browser errors: '+JSON.stringify(errors));
  }finally{await b.close()}
};
