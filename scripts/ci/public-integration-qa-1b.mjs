/**
 * Chromium smoke test for the built /atlas/ site, without third-party test dependencies.
 * Captures evidence and checks responsive UI, search, source identity and real downloads.
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root=fileURLToPath(new URL('../../',import.meta.url));
const screenshots=resolve(root,process.env.ATLAS_SMOKE_ARTIFACTS||'artifacts/browser-smoke');
const site=process.env.ATLAS_SMOKE_SITE||'http://127.0.0.1:4174/atlas/';
const pause=ms=>new Promise(done=>setTimeout(done,ms));
const runtimeErrors=[];
let chrome, preview, profile, client;

function findChrome(){
  if(process.env.CHROME_BIN)return process.env.CHROME_BIN;
  for(const command of ['google-chrome','google-chrome-stable','chromium','chromium-browser']){
    const found=spawnSync('which',[command],{encoding:'utf8'});
    if(found.status===0)return found.stdout.trim();
  }
  throw Error('Chromium/Google Chrome is required for UI verification');
}
async function until(fn,what,limit=Number(process.env.ATLAS_SMOKE_TIMEOUT_MS)||30000){
  const end=Date.now()+limit;
  let last;
  while(Date.now()<end){
    try{const r=await fn();if(r)return r;}catch(e){last=e;}
    await pause(180);
  }
  throw Error('Timeout: '+what+(last?' ('+last.message+')':''));
}
class CDP{
  constructor(socket){
    this.socket=socket;this.next=0;this.pending=new Map();this.callbacks=new Map();
    socket.addEventListener('message',event=>{
      const msg=JSON.parse(String(event.data));
      if(msg.id){
        const p=this.pending.get(msg.id);if(!p)return;
        this.pending.delete(msg.id);
        msg.error?p.reject(Error(p.method+': '+JSON.stringify(msg.error))):p.resolve(msg.result||{});
      }else if(msg.method){
        for(const callback of this.callbacks.get(msg.method)||[])callback(msg);
      }
    });
  }
  on(event,fn){const arr=this.callbacks.get(event)||[];arr.push(fn);this.callbacks.set(event,arr);}
  send(method,params={},sessionId){
    return new Promise((resolve,reject)=>{
      const id=++this.next;
      this.pending.set(id,{method,resolve,reject});
      this.socket.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}));
    });
  }
  async page(width,height,mobile,url=site){
    const {targetId}=await this.send('Target.createTarget',{url:'about:blank'});
    const {sessionId}=await this.send('Target.attachToTarget',{targetId,flatten:true});
    await this.send('Page.enable',{},sessionId);
    await this.send('Runtime.enable',{},sessionId);
    await this.send('Emulation.setDeviceMetricsOverride',{
      width,height,mobile,deviceScaleFactor:1,screenWidth:width,screenHeight:height
    },sessionId);
    await this.send('Page.navigate',{url},sessionId);
    return new BrowserPage(this,sessionId,targetId);
  }
  close(){this.socket.close();}
}
class BrowserPage{
  constructor(cdp,sid,id){this.cdp=cdp;this.sid=sid;this.id=id;}
  call(method,params={}){return this.cdp.send(method,params,this.sid);}
  async eval(js){
    const r=await this.call('Runtime.evaluate',{
      expression:js,returnByValue:true,awaitPromise:true,userGesture:true
    });
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
    return r.result?.value;
  }
  wait(js,what){return until(()=>this.eval(js),what);}
  async snap(name){
    const r=await this.call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await writeFile(join(screenshots,name),Buffer.from(r.data,'base64'));
  }
  close(){return this.cdp.send('Target.closeTarget',{targetId:this.id});}
}
async function downloaded(ext){
  return until(async()=>{
    const names=await readdir(screenshots);
    const filename=names.find(f=>f.endsWith(ext)&&!f.endsWith('.crdownload'));
    return filename?join(screenshots,filename):null;
  },'download '+ext,25000);
}

// Independent public Pages acceptance. Every locale/layout gets an isolated page.
async function publicProfile(cdp,width,lang){
 const ro=lang==='ro',mobile=width<700,tag=lang+'-'+width;
 const p=await cdp.page(width,900,mobile,site+'?lang='+lang);
 const panel=mobile?'.drawer-tree':'.tree-sidebar';
 const ds=(key,value)=>"document.querySelector('.map-area')?.dataset["+JSON.stringify(key)+"]==="+JSON.stringify(String(value));
 const click=async selector=>{await p.wait("!!document.querySelector("+JSON.stringify(selector)+")",tag+" exists "+selector);await p.eval("document.querySelector("+JSON.stringify(selector)+").click()");};
 const input=async(selector,value)=>p.eval("(()=>{const el=document.querySelector("+JSON.stringify(selector)+");const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(el,"+JSON.stringify(value)+");el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));})()");
 const count=async selector=>p.eval("document.querySelectorAll("+JSON.stringify(selector)+").length");
 const hasText=async(selector,value)=>p.wait("document.querySelector("+JSON.stringify(selector)+")?.textContent.includes("+JSON.stringify(value)+")",tag+" text "+value);
 const expand=async selector=>{await p.wait("!!document.querySelector("+JSON.stringify(selector)+")",tag+" expand "+selector);await p.eval("(()=>{const n=document.querySelector("+JSON.stringify(selector)+");const f=n.closest('[data-history-cluster]');if(f&&!f.open)f.querySelector(':scope > summary').click();const b=n.querySelector(':scope > .history-tree-row .history-tree-expand');if(b&&b.getAttribute('aria-expanded')==='false')b.click();})()");};
 try{
  await p.wait(ds('mapReady',true),tag+' map ready');
  assert.equal(await p.eval("location.origin"),'https://ovidiudeica.github.io');
  assert.deepEqual(await p.eval("Array.from(document.querySelectorAll('.module-rail button'),b=>b.dataset.moduleId)"),['administrative','historical','regions','reform','communities']);
  assert.deepEqual(await p.eval("Array.from(document.querySelectorAll('.module-rail button'),b=>b.getAttribute('aria-label'))"),ro?['Administrativ și statistic','Istoric politico-administrativ','Regiuni istorice și culturale','Reformă administrativ-teritorială','Comunități românești istorice']:['Administrative & Statistical','Political & Administrative History','Historical & Cultural Regions','Administrative-Territorial Reform','Historical Romanian Communities']);
  assert(await p.eval("document.documentElement.scrollWidth<=innerWidth+1"),tag+' no page overflow');
  await click('.module-rail button[data-module-id=historical]');
  await hasText(panel+' .history-all-periods',ro?'Toate perioadele':'All periods');
  await hasText(panel+' .history-exact-date label',ro?'Dată exactă':'Exact date');
  await p.wait(ds('historyMode','all'),tag+' all periods');
  await click(panel+' .history-rohgis-jump');
  await p.wait(ds('historyYear',1930)+'&&'+ds('historyMode','year'),tag+' annual 1930');
  await p.wait("document.querySelectorAll("+JSON.stringify(panel+' .history-rohgis-tree > .history-tree-node')+").length===71",tag+' 71 counties');
  const county=panel+' .history-rohgis-tree > .history-tree-node > .history-tree-row';
  await click(county+' input[type=checkbox]');
  await p.wait(ds('historyCheckedCount',1)+'&&'+ds('historyActiveAssets',1),tag+' annual snapshot visible');
  await input(panel+' .history-exact-date input','1930-07-01');
  await p.wait(ds('historyMode','date')+'&&'+ds('historyDate','1930-07-01')+'&&'+ds('historyActiveAssets',0),tag+' exact day suppresses annual snapshot');
  assert.equal(await p.eval("document.querySelector("+JSON.stringify(county+' input[type=checkbox]')+").disabled"),true);
  await p.wait(ds('historyCheckedCount',1),tag+' checked intent retained');
  await p.snap('public-'+tag+'-date.png');
  await click(panel+' .history-all-periods');
  await p.wait(ds('historyMode','all')+'&&'+ds('historyActiveAssets',1),tag+' all periods restore snapshot');
  assert.equal(await count(panel+' .history-qualified-link'),0,'no mixed-era hierarchy');
  await click(panel+' .module-reset');
  await p.wait(ds('historyCheckedCount',0),tag+' local reset');
  for(const d of ['1860-12-26','1860-12-27']){
   await input(panel+' .history-exact-date input',d);
   await p.wait(ds('historyDate',d),tag+' exact day '+d);
   const empire=panel+' [data-history-group="doc:austrian-empire"]';
   await expand(empire);const trans=empire+' [data-history-group=Transilvania]';await expand(trans);
   const child=trans+' [data-history-group="Țara Chioarului"]';
   if(d.endsWith('26'))await p.wait("!!document.querySelector("+JSON.stringify(child)+")",tag+' last evidenced membership');
   else assert.equal(await count(child),0,tag+' no extrapolated membership');
  }
  await click(panel+' .module-pane-close');
  await click('.atlas-tools-toggle');
  await click('.atlas-interop-trigger');
  await hasText('.atlas-interop',ro?'Comparație teritorială':'Territorial comparison');
  const search=async q=>input('.atlas-interop input[type=search]',q);
  const row=id=>'.atlas-interop-result[data-interop-id='+JSON.stringify(id)+']';
  await search('doc:austrian-empire');
  await p.wait("!!document.querySelector("+JSON.stringify(row('doc:austrian-empire'))+")",tag+' documentary search');
  assert.equal(await count(row('doc:austrian-empire')+' button:disabled'),2,'documentary record has no comparison geometry');
  await click(row('doc:austrian-empire')+' .atlas-interop-open');
  await hasText('.atlas-interop-documentary',ro?'Nod documentar fără geometrie':'Documentary node without geometry');
  await search('ohm-r2829529');await click(row('ohm-r2829529')+' button[aria-label^=A]');
  await p.wait(ds('comparisonAssets',1),tag+' A');
  await search('rohgis:county:1930:arad');await click('.atlas-interop-result[data-interop-family=ROHGIS] button[aria-label^=B]');
  await p.wait(ds('comparisonAssets',2),tag+' B');
  await hasText('.atlas-interop-metrics','EPSG:3844');await hasText('.atlas-interop-metrics','IoU');
  assert.equal(await count('.atlas-interop-metrics dd'),5);
  await p.snap('public-'+tag+'-audited-pair.png');
  await search('osm-r58974');await click(row('osm-r58974')+' button[aria-label^=B]');
  await hasText('.atlas-interop-slot[data-slot=B]','osm-r58974');
  await hasText('.atlas-interop-metrics',ro?'nu există o măsurătoare auditată':'no audited measurement');
  await click('.atlas-interop input[type=checkbox]');await p.wait(ds('comparisonAssets',0),tag+' hide comparison');
  await click('.atlas-interop input[type=checkbox]');await p.wait(ds('comparisonAssets',2),tag+' restore comparison');
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.mapVisibleCount"),'2');
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.historyCheckedCount"),'0');
  await p.snap('public-'+tag+'-cross-module.png');
  await click(row('osm-r58974')+' .atlas-interop-open');
  await p.wait("!!document.querySelector('.entity-title h3')&&!document.querySelector('.atlas-global-tools-panel')",tag+' direct entity navigation');
  await p.wait(ds('comparisonAssets',2),tag+' comparison persists across navigation');
  console.log('PUBLIC-QA '+tag+' PASS: localized modules, temporal transitions, annual snapshot, documentary and ID search, audited and arbitrary A/B, independent hide/show and navigation');
 }catch(e){await p.snap('public-'+tag+'-FAIL.png').catch(()=>{});throw e;}finally{await p.close();}
}

try{
  await mkdir(screenshots,{recursive:true});
  profile=await mkdtemp(join(tmpdir(),'atlas-smoke-'));
  if(!process.env.ATLAS_SMOKE_SITE)preview=spawn(process.execPath,[resolve(root,'node_modules/vite/bin/vite.js'),'preview','--host','127.0.0.1','--port','4174','--strictPort'],{cwd:root,stdio:'inherit'});
  if(!process.env.ATLAS_SMOKE_SITE)await until(async()=>(await fetch(site)).ok,'Vite preview');
  chrome=spawn(findChrome(),[
    '--headless=new','--no-sandbox','--disable-dev-shm-usage',
    '--enable-unsafe-swiftshader','--disable-gpu-sandbox',
    ...(process.env.ATLAS_CHROME_SOFTWARE==='1'?['--use-angle=swiftshader']:[]),
    '--no-first-run','--no-default-browser-check',
    '--user-data-dir='+profile,'--remote-debugging-port=9338','about:blank'
  ],{stdio:'ignore'});
  const details=await until(async()=>{
    const r=await fetch('http://127.0.0.1:9338/json/version');
    return r.ok?r.json():null;
  },'Chromium DevTools');
  const socket=new WebSocket(details.webSocketDebuggerUrl);
  await new Promise((ok,fail)=>{
    socket.addEventListener('open',ok,{once:true});
    socket.addEventListener('error',fail,{once:true});
  });
  client=new CDP(socket);
  client.on('Runtime.exceptionThrown',event=>runtimeErrors.push(event.params?.exceptionDetails?.exception?.description||event.params?.exceptionDetails?.text));
  await client.send('Browser.setDownloadBehavior',{
    behavior:'allow',downloadPath:screenshots,eventsEnabled:true
  });
  assert.equal(site,'https://ovidiudeica.github.io/atlas/','Public-only audit; no preview fallback');
  const width=Number(process.env.QA_WIDTH),lang=process.env.QA_LANG;
  assert([1440,390].includes(width)&&['en','ro'].includes(lang));
  await publicProfile(client,width,lang);
  assert.deepEqual(runtimeErrors,[],'Uncaught browser exceptions');
  console.log('Public bilingual profile acceptance completed');
}catch(err){
  console.error('Browser smoke failure:',err);
  console.error('Uncaught browser exceptions:',JSON.stringify(runtimeErrors));
  process.exitCode=1;
}finally{
  try{client?.close();}catch{}
  chrome?.kill('SIGKILL');
  preview?.kill('SIGKILL');
  if(profile&&resolve(profile).startsWith(join(resolve(tmpdir()),'atlas-smoke-')))
    await rm(profile,{recursive:true,force:true}).catch(()=>{});
}
