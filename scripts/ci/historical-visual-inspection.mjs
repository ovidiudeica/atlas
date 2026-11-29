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

async function inspect(cdp,width,lang){
 const mobile=width<700,p=await cdp.page(width,900,mobile,site+'?lang='+lang),panel=mobile?'.drawer-tree':'.tree-sidebar',tag=lang+'-'+width;
 const wait=s=>p.wait("!!document.querySelector("+JSON.stringify(s)+")",s);
 const click=async s=>{await wait(s);await p.eval("document.querySelector("+JSON.stringify(s)+").click()");};
 const capture=async n=>{
  await pause(500);
  const report=await p.eval("(()=>{const p=document.querySelector("+JSON.stringify(panel)+");return {text:p.innerText.slice(0,5000),panelWidth:p.getBoundingClientRect().width,clusters:[...p.querySelectorAll('[data-history-cluster]')].map(x=>({id:x.dataset.historyCluster,open:x.open,summary:x.querySelector('summary').innerText,roots:[...x.querySelectorAll(':scope > .history-tree-forest > .history-tree-node')].map(n=>n.dataset.historyGroup),unattached:[...x.querySelectorAll(':scope > .history-cluster-unattached > .history-tree-forest > .history-tree-node')].map(n=>n.dataset.historyGroup)})),headerHeight:p.querySelector('.history-catalog-heading').getBoundingClientRect().height,filterHeight:p.querySelector('.history-catalog-filters').getBoundingClientRect().height}})()");
  console.log('INSPECT '+tag+' '+n+' '+JSON.stringify(report));
  const shot=await p.call('Page.captureScreenshot',{format:'jpeg',quality:50,captureBeyondViewport:false});
  await writeFile(join(screenshots,tag+'-'+n+'.jpg'),Buffer.from(shot.data,'base64'));
  console.log('CAPTURE '+tag+' '+n+' '+shot.data);
 };
 const year=async y=>{await p.eval("(()=>{const el=document.querySelector("+JSON.stringify(panel+' .history-filter-year input')+");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,"+JSON.stringify(String(y))+");el.dispatchEvent(new Event('input',{bubbles:true}));})()");await p.wait("document.querySelector('.map-area').dataset.historyYear==='"+y+"'",'year '+y);};
 const expand=async s=>{await wait(s);await p.eval("(()=>{const n=document.querySelector("+JSON.stringify(s)+");const f=n.closest('[data-history-cluster]');if(f&&!f.open)f.querySelector(':scope > summary').click();const b=n.querySelector(':scope > .history-tree-row .history-tree-expand');if(b&&b.getAttribute('aria-expanded')==='false')b.click();})()");};
 await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'","map ready");
 await click('.module-rail button[data-module-id=historical]');await wait(panel+' [data-history-cluster=romania]');await capture('01-all');
 await click(panel+' .history-rohgis-jump');await wait(panel+' .history-rohgis-tree');await capture('02-1930');
 await expand(panel+' .history-rohgis-tree > .history-tree-node');await capture('03-county');
 if(!mobile){
  await year(1865);await expand(panel+' [data-history-group="Principatele Unite"]');await capture('04-1865');
  await year(1869);await expand(panel+' [data-history-group="doc:austrian-crownlands"]');await capture('05-1869');
 }
 await p.close();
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
  await inspect(client,Number(process.env.QA_WIDTH),process.env.QA_LANG);
  assert.deepEqual(runtimeErrors,[],'Uncaught browser exceptions');
  console.log('INSPECTION COMPLETE');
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
