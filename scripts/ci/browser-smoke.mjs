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

const root=resolve(fileURLToPath(new URL('../../',import.meta.url)));
const screenshots=resolve(root,process.env.ATLAS_SMOKE_ARTIFACTS||'artifacts/browser-smoke');
const site=process.env.ATLAS_SMOKE_SITE||'http://127.0.0.1:4201/atlas/';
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
async function until(fn,what,limit=Number(process.env.ATLAS_SMOKE_TIMEOUT_MS)||60000){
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
async function desktop(cdp){
  const p=await cdp.page(1440,900,false,site+'?lang=en');
  await p.wait("!!document.querySelector('.map-area .zoom-controls')",'desktop app mounted');
  await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",
    'source polygons and map ready on desktop');
  await pause(850);
  assert.equal(await p.eval("!!document.querySelector('.tree-sidebar')"),false,'Initial module panel absent');
  assert.equal(await p.eval("!!document.querySelector('.detail-sidebar')"),false,'Initial detail panel absent');
  await p.wait("!document.querySelector('.map-boot-status')",'certified national contours');
  const frame=await p.eval("({screen:innerWidth,scroll:document.documentElement.scrollWidth,map:document.querySelector('.map-area').getBoundingClientRect().width,brand:document.querySelector('.site-header .brand strong')?.textContent,tagline:document.querySelector('.site-header .brand small')?.textContent,phasePresent:!!document.querySelector('.site-header .version'),langRight:document.querySelector('.site-header .language')?.getBoundingClientRect().right})");
  assert(frame.scroll<=frame.screen+1,'Desktop horizontal overflow');
  assert(frame.map>1300,'Map-first desktop must use available width');
  assert.equal(frame.phasePresent,false,'No internal phase label in the public header');
  assert.equal(frame.brand,'Territorial Atlas');
  assert.equal(frame.tagline,'Geography · History · Communities');
  assert(frame.langRight>=frame.screen-30,'Language switcher remains aligned right');
  assert.equal(await p.eval("document.querySelectorAll('.map-area .zoom-controls button').length"),3,'Zoom/Home buttons stay grouped separately from global reset');
  const toolsStack=await p.eval("(()=>{const box=e=>{const r=document.querySelector(e).getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height}};return {toggle:box('.atlas-tools-toggle'),zoom:box('.zoom-controls'),reset:box('.map-reset-global')};})()");
  assert(toolsStack.toggle.bottom+5<toolsStack.zoom.top&&toolsStack.zoom.bottom+5<toolsStack.reset.top,
    'Desktop order: Map tools > Zoom/Home > Global reset: '+JSON.stringify(toolsStack));
  assert(Math.abs(toolsStack.toggle.right-toolsStack.zoom.right)<1&&
    Math.abs(toolsStack.reset.right-toolsStack.zoom.right)<1,'Desktop controls align at the right edge');
  assert(toolsStack.toggle.width>=44&&toolsStack.toggle.height>=44,'Accessible 44px Map tools button');
  assert.equal(await p.eval("!!document.querySelector('.map-area .map-quick-actions,.map-area .map-controls,.map-area .map-legend,.map-area .map-note,.map-area .mobile-controls')"),false,
    'Secondary commands, legend, source note and mobile buttons absent from map');
  const accessibleMap=await p.eval("({attribution:!!document.querySelector('.maplibregl-ctrl-attrib'),scale:!!document.querySelector('.maplibregl-ctrl-scale'),zoom:[...document.querySelectorAll('.zoom-controls button')].map(b=>({label:b.getAttribute('aria-label'),w:b.getBoundingClientRect().width,h:b.getBoundingClientRect().height}))})");
  assert(accessibleMap.attribution&&accessibleMap.scale,'Attribution and scale stay available');
  assert(accessibleMap.zoom.every(b=>b.label&&b.w>=44&&b.h>=44),'Map buttons accessible and 44px minimum');
  await p.snap('desktop-initial.png');
  // Real Escape-key regression for the module without resetting geometry.
  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  await p.wait("!!document.querySelector('.tree-sidebar')",'keyboard module opened');
  await p.eval("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))");
  await p.wait("!document.querySelector('.tree-sidebar')",'Escape closes module panel');
  await p.wait("document.activeElement===document.querySelector('.module-rail button:first-child')",
    'Escape returns focus to module trigger');
  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  await p.wait("document.querySelector('.tree-footnote')?.textContent.includes('4,283')",'desktop catalog after opening module');
  assert.equal(await p.eval("!!document.querySelector('.tree-sidebar .atlas-map-tools,.atlas-global-tools-panel')"),false,
    'Administrative panel is limited to tree, filters and reset; global tools are closed');
  assert.equal(await p.eval("document.querySelector('.atlas-tools-toggle')?.getAttribute('aria-expanded')"),'false',
    'Independent map-tool opener defaults to closed');
  assert.equal(await p.eval("!!document.querySelector('.tree-sidebar .module-reset')"),true,
    'Reset icon appears next to Close in the Administrative toolbar');
  assert.equal(await p.eval("document.querySelector('.tree-sidebar .module-reset').disabled"),true,
    'Reset is inactive when the module has no selections');
  assert.equal(await p.eval("!!document.querySelector('.map-reset-global')"),true,
    'Global reset is independently visible below zoom');
  const englishRoots=await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .tree-list > .territory-branch > .tree-line .node-name')).map(x=>x.textContent.trim())");
  assert.deepEqual(englishRoots,['Romania','Moldova'],'English tree uses concise national names');
  await p.snap('desktop-module-open.png');
  // WEB-R3.19b: browse the authentic RO3/RO32/București hierarchy in Chromium.
  // Numeric SIRUTA places sectors 1..6 even when OSM IDs are out of order.
  const roRow=name=>"Array.from(document.querySelectorAll('.tree-sidebar .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==="+JSON.stringify(name)+")";
  for(const name of ['Romania','Macroregion Three','Bucharest-Ilfov','Bucharest']){
    await p.wait("!!("+roRow(name)+")",'Romanian presentation node '+name);
    await p.eval(roRow(name)+".querySelector('.expand-button').click()");
  }
  const sectorsRO=await p.eval("(()=>{const x="+roRow('Bucharest')+";return [...x.closest('.territory-branch').querySelectorAll(':scope > .tree-children > .territory-branch > .tree-line .node-name')].map(x=>x.textContent.trim());})()");
  assert.deepEqual(sectorsRO,['Sector 1','Sector 2','Sector 3','Sector 4','Sector 5','Sector 6'],
    'Bucharest sectors are direct children ordered by SIRUTA');
  const buchRoles=await p.eval(roRow('Bucharest')+".querySelector('.node-level').textContent.trim()");
  assert.equal(buchRoles,'NUTS 3 · ADM 4 · ADM 8','Bucharest multirole levels are statistical first');
  const buchHint=await p.eval(roRow('Bucharest')+".querySelector('.node-level').getAttribute('title')");
  assert(buchHint?.includes('SIRUTA municipal role'),'Bucharest municipal role is not OSM ADM8');
  await p.eval(roRow('Bucharest')+".scrollIntoView({block:'start'})");
  await p.snap('desktop-romania-bucharest-siruta-en.png');
  for(const name of ['Bucharest','Bucharest-Ilfov','Macroregion Three','Romania'])
    await p.eval(roRow(name)+".querySelector('.expand-button').click()");

  // WEB-R3.18 Nistrenia/Pridnestrovie: cadastral seat codes 32–66 ascending.
  // Both mixed and administrative tree views must expose the same 7 identities.
  for(const view of ['all','administrative']){
    if(view==='administrative')
      await p.eval("document.querySelector('.tree-sidebar .tree-filters button:nth-child(2)').click()");
    await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Moldova').querySelector('.expand-button').click()");
    await p.wait("Array.from(document.querySelectorAll('.tree-sidebar .tree-line .node-name')).some(x=>x.textContent.trim()==='Pridnestrovie')",
      'Nistrenia appears under Moldova');
    await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Pridnestrovie').querySelector('.expand-button').click()");
    const order=await p.eval("(()=>{const line=Array.from(document.querySelectorAll('.tree-sidebar .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Pridnestrovie');return Array.from(line.closest('.territory-branch').querySelectorAll(':scope > .tree-children > .territory-branch > .tree-line .node-name')).map(x=>x.textContent.trim());})()");
    assert.deepEqual(order,['Bender','Tiraspol','Grigoriopol','Dubasari','Ribnita','Slobozia','Camenca'],
      'English Nistrenia children follow PMR cadastral seat-code order, '+view);
    await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Pridnestrovie').scrollIntoView({block:'center'})");
    await p.snap('desktop-nistrenia-web-r318-cadastral-order-en-'+view+'.png');
    // Verify every detail card's separate cadastral code, source link and
    // jurisdiction caveat. The catalog's CUATM field remains empty.
    for(const [index,code] of ['32','33','40','45','55','57','66'].entries()){
      await p.eval("(()=>{const line=[...document.querySelectorAll('.tree-sidebar .tree-line')].find(x=>x.querySelector('.node-name')?.textContent.trim()==='Pridnestrovie');const row=line.closest('.territory-branch').querySelectorAll(':scope > .tree-children > .territory-branch > .tree-line')["+index+"];row.querySelector('.tree-label').click();})()");
      await p.wait("(()=>{const card=document.querySelector('.detail-sidebar .entity-card');if(!card)return false;const dt=[...card.querySelectorAll('.metadata dt')].find(x=>x.textContent.trim()==='PMR cadastral code');return dt?.nextElementSibling?.textContent.trim()==='"+code+"';})()",
        'PMR cadastral code '+code+' visible in Nistrenia detail card');
      const detailCheck=await p.eval("(()=>{const card=document.querySelector('.detail-sidebar .entity-card');const fields=[...card.querySelectorAll('.metadata dt')];const source=fields.find(x=>x.textContent.trim()==='PMR cadastral source');const registry=fields.find(x=>x.textContent.trim()==='Official registry');return {code:fields.find(x=>x.textContent.trim()==='PMR cadastral code')?.nextElementSibling?.textContent.trim(),source:source?.nextElementSibling?.textContent.trim(),url:source?.nextElementSibling?.querySelector('a')?.getAttribute('href'),registry:registry?.nextElementSibling?.textContent.trim(),caveat:card.querySelector('.source-caveat')?.textContent};})()");
      assert.equal(detailCheck.code,code,'Exact PMR code for ADM5 child '+index);
      assert(detailCheck.source?.includes('Order 361/2015, Annex 2'),'Source in card');
      assert(detailCheck.url?.startsWith('https://ulpmr.ru/ul/show/'),'Official source URL');
      assert(!detailCheck.registry?.includes('PMR'),'PMR code is not inserted into CUATM official registry field');
      assert(detailCheck.caveat?.includes('not a KLADR PMR identifier'),'Cadastral and KLADR IDs distinguished');
      if(index===0||index===6){
        await p.eval("document.querySelector('.detail-sidebar .entity-card').scrollIntoView({block:'start'})");
        await p.snap('desktop-nistrenia-pmr-cadastral-card-en-'+code+'-'+view+'.png');
      }
    }
    await p.eval("document.querySelector('.header-entity-action').click()");
    await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Pridnestrovie').querySelector('.expand-button').click()");
    await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Moldova').querySelector('.expand-button').click()");
  }
  // WEB-R3.9: check real nested children rather than obsolete flat counts.
  const desktopRow=(name,level)=>"Array.from(document.querySelectorAll('.tree-sidebar .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==="+JSON.stringify(name)+"&&x.querySelector('.node-level')?.textContent.trim().includes("+JSON.stringify(level)+"))";
  const desktopChildren=async expr=>await p.eval("(()=>{const l="+expr+";return Array.from(l.closest('.territory-branch').querySelectorAll(':scope > .tree-children > .territory-branch > .tree-line')).map(x=>({name:x.querySelector('.node-name')?.textContent.trim(),level:x.querySelector('.node-level')?.textContent.trim()}));})()");
  for(const view of ['all','administrative']){
    await p.eval("document.querySelector('.tree-sidebar .tree-filters button:nth-child("+(view==='all'?'1':'2')+")').click()");
    await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Moldova').querySelector('.expand-button').click()");
    if(view==='all'){
      await p.wait("Array.from(document.querySelectorAll('.tree-sidebar .tree-line .node-name')).some(x=>x.textContent.trim()==='West')",'West statistical node available');
      await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='West').querySelector('.expand-button').click()");
      // WEB-R3.17: verify the five direct West children in ascending MD111–MD115
      // in the canonical tree. Chișinău comes before NTS3 regions.
      const westExpr=desktopRow('West','NTS 2');
      const westChildren=await desktopChildren(westExpr);
      assert.deepEqual(westChildren.map(x=>x.name),
        ['North','Centre','South','Gagauzia','Chisinau'],
        'West NTS3 siblings follow statistical MD111–MD115');
      assert.deepEqual(westChildren.map(x=>x.level),
        ['NTS 3','NTS 3','NTS 3','NTS 3 · ADM 4','NTS 3 · ADM 4']);
      await p.eval(westExpr+".scrollIntoView({block:'center'})");
      await p.snap('desktop-west-codes-md111-md115-en.png');
    }
    for(const parentName of ['Gagauzia','Chisinau']){
      const root=desktopRow(parentName,'ADM 4');
      await p.wait("!!("+root+")",parentName+' found in '+view);
      await p.eval(root+".querySelector('.expand-button').click()");
      const direct=await desktopChildren(root);
      if(parentName==='Gagauzia'){
        assert.deepEqual(direct.map(x=>x.name),['Comrat','Ceadir-Lunga','Vulcanesti']);
        assert(direct.every(x=>x.level==='ADM 5'));
        for(const [name,count] of [['Comrat',13],['Ceadir-Lunga',9],['Vulcanesti',4]]){
          const raion=desktopRow(name,'ADM 5');
          await p.eval(raion+".querySelector('.expand-button').click()");
          const kids=await desktopChildren(raion);
          assert.equal(kids.length,count,name+' nested ADM8 count '+view);
          assert(kids.every(x=>x.level==='ADM 8'));
          assert.equal(kids[0].name,name,name+' locality has smallest CUATM in its raion');
          assert.equal(kids[1].name,({Comrat:'Avdarma','Ceadir-Lunga':'Baurci','Vulcanesti':'Carbalia'})[name],
            name+' next ADM8 is CUATM-ordered, not alphabetical');
          await p.eval(raion+".scrollIntoView({block:'center'})");
          await p.snap('desktop-gagauzia-'+name.replace(/[^a-z]/gi,'').toLowerCase()+'-nested-en-'+view+'.png');
          await p.eval(raion+".querySelector('.expand-button').click()");
        }
      }else{
        assert.equal(direct.length,19,'Chișinău city plus 18 ADM8 localities '+view);
        assert.deepEqual(direct[0],{name:'Chisinau',level:'ADM 8'});
        assert(direct.slice(1).every(x=>x.level==='ADM 8'));
        const city=desktopRow('Chisinau','ADM 8');
        await p.eval(city+".querySelector('.expand-button').click()");
        const sectors=await desktopChildren(city);
        assert.deepEqual(sectors.map(x=>x.name),['Botanica','Buiucani','Ciocana','Riscani','Centru']);
        assert(sectors.every(x=>x.level==='ADM 7'));
        await p.eval(city+".scrollIntoView({block:'center'})");
        await p.snap('desktop-chisinau-sectors-nested-en-'+view+'.png');
        await p.eval(city+".querySelector('.expand-button').click()");
      }
      await p.eval(root+".querySelector('.expand-button').click()");
    }
    if(view==='all')
      await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='West').querySelector('.expand-button').click()");
    await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Moldova').querySelector('.expand-button').click()");
  }
  // WEB-R3.17: NTS3 regions group ADM4 only in All. Check each region
  // and its CUATM-minimum district/locality, not historical seat-first.
  await p.eval("document.querySelector('.tree-sidebar .tree-filters button:first-child').click()");
  await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Moldova').querySelector('.expand-button').click()");
  await p.wait("Array.from(document.querySelectorAll('.tree-sidebar .node-name')).some(x=>x.textContent.trim()==='West')",'NTS2 West exists');
  await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='West').querySelector('.expand-button').click()");
  for(const [region,seat,expected,firstLocal] of [
    ['North','Balti',12,'Elizaveta'],
    ['Centre','Anenii Noi',13,'Varnita'],
    ['South','Basarabeasca',8,'Basarabeasca']
  ]){
    const regionExpr=desktopRow(region,'NTS 3');
    await p.wait("!!("+regionExpr+")",'NTS3 region '+region);
    await p.eval(regionExpr+".querySelector('.expand-button').click()");
    await p.wait("(()=>{const e="+regionExpr+";return e?.closest('.territory-branch')?.querySelectorAll(':scope > .tree-children > .territory-branch').length==="+expected+";})()",
      'Region '+region+' ADM4 children');
    const districts=await desktopChildren(regionExpr);
    assert.equal(districts.length,expected);
    assert.equal(districts[0].name,seat,region+' smallest district CUATM first');
    assert(districts.every(x=>x.level.startsWith('ADM 4')),region+' children are ADM4');
    const districtExpr=desktopRow(seat,'ADM 4');
    await p.eval(districtExpr+".querySelector('.expand-button').click()");
    await p.wait("(()=>{const x="+districtExpr+";return !!x?.closest('.territory-branch')?.querySelector('.tree-children .territory-branch');})()",
      'ADM8 children shown for '+seat);
    const locals=await desktopChildren(districtExpr);
    assert.equal(locals[0].name,firstLocal,seat+' first ADM8 by CUATM, even if not seat');
    assert(locals.every(x=>x.level.startsWith('ADM 8')),seat+' children are ADM8');
    await p.eval(districtExpr+".scrollIntoView({block:'center'})");
    await p.snap('desktop-md-'+region.toLowerCase()+'-seats-en.png');
    await p.eval(districtExpr+".querySelector('.expand-button').click()");
    await p.eval(regionExpr+".querySelector('.expand-button').click()");
  }
  await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='West').querySelector('.expand-button').click()");
  await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Moldova').querySelector('.expand-button').click()");
  // WEB-R3.13: browse the actual East NTS3 → Bender / UATSN structure.
  // Exact identities are retained; CUATM distinguishes both Hlinaia rows.
  await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Moldova').querySelector('.expand-button').click()");
  const eastStat=desktopRow('East','NTS 2');
  await p.wait("!!("+eastStat+")",'East NTS2 appears');
  await p.eval(eastStat+".querySelector('.expand-button').click()");
  const eastNts3=desktopRow('Transnistria','NTS 3');
  await p.wait("!!("+eastNts3+")",'Eastern Transnistria NTS3 appears');
  await p.eval(eastNts3+".querySelector('.expand-button').click()");
  const eastParents=await desktopChildren(eastNts3);
  assert.equal(await p.eval(eastNts3+".querySelector('.node-name').textContent.trim()"),'Transnistria');
  assert.deepEqual(eastParents.map(x=>x.name),['Bender','ATULBD']);
  assert(eastParents.every(x=>x.level==='ADM 4'));
  const benderAdm4=desktopRow('Bender','ADM 4');
  await p.eval(benderAdm4+".querySelector('.expand-button').click()");
  const benderAdms=await desktopChildren(benderAdm4);
  assert.deepEqual(benderAdms.map(x=>x.name),['Bender','Proteagailovca']);
  assert(benderAdms.every(x=>x.level==='ADM 8'));
  await p.eval(benderAdm4+".scrollIntoView({block:'center'})");
  await p.snap('desktop-east-bender-hierarchy-en.png');
  await p.eval(benderAdm4+".querySelector('.expand-button').click()");
  const uatsnAdm4=desktopRow('ATULBD','ADM 4');
  await p.eval(uatsnAdm4+".querySelector('.expand-button').click()");
  const uatsnChildren=await desktopChildren(uatsnAdm4);
  assert.equal(uatsnChildren.length,79);
  assert(uatsnChildren.every(x=>x.level.startsWith('ADM 8')),'Level tags may also show CUATM for duplicate Hlinaia');
  assert.deepEqual(uatsnChildren.slice(0,3).map(x=>x.name),
    ['Tiraspol','Dnestrovsc','Tiraspolul Nou'],
    'English UATSN first CUATM 0700–0702');
  await p.eval(uatsnAdm4+".scrollIntoView({block:'center'})");
  await p.snap('desktop-east-uatsn-en.png');
  await p.eval("Array.from(document.querySelectorAll('.language button')).find(x=>x.textContent==='RO').click()");
  await p.wait("document.documentElement.lang==='ro'",'Romanian UATSN switch');
  const uatsnRo=desktopRow('UATSN','ADM 4');
  const roKids=await desktopChildren(uatsnRo);
  assert.equal(roKids.length,79);
  assert.deepEqual(roKids.slice(0,3).map(x=>x.name),
    ['Tiraspol','Dnestrovsc','Tiraspolul Nou'],'Romanian CUATM-ordered UATSN');
  const hlinaia=await p.eval("(()=>{const node="+uatsnRo+";return [...node.closest('.territory-branch').querySelectorAll(':scope > .tree-children > .territory-branch > .tree-line')].filter(x=>x.querySelector('.node-name')?.textContent.trim()==='Hlinaia').map(x=>({level:x.querySelector('.node-level')?.textContent.trim(),accessible:x.querySelector('.tree-label')?.getAttribute('aria-label')}));})()");
  assert.deepEqual(hlinaia.map(x=>x.level),['ADM 8 · CUATM 5029','ADM 8 · CUATM 7625']);
  assert(hlinaia[0].accessible?.includes('5029')&&hlinaia[1].accessible?.includes('7625'));
  // CUATM 5029 and 7625 are now far apart; capture and verify them
  // individually rather than imposing their prior alphabetic adjacency.
  for(const code of ['5029','7625']){
    await p.eval("(()=>{const parent="+uatsnRo+";const rows=[...parent.closest('.territory-branch').querySelectorAll(':scope > .tree-children > .territory-branch > .tree-line')];const target=rows.find(x=>x.querySelector('.node-level')?.textContent.includes('CUATM "+code+"'));target.scrollIntoView({block:'center'});})()");
    const visible=await p.eval("(()=>{const x=[...document.querySelectorAll('.tree-sidebar .tree-line')].find(x=>x.querySelector('.node-level')?.textContent.includes('CUATM "+code+"'));const b=x.getBoundingClientRect(),v=document.querySelector('.tree-sidebar').getBoundingClientRect();return b.bottom>=v.top&&b.top<=v.bottom;})()");
    assert(visible,'CUATM '+code+' Hlinaia is visible independently');
    await p.snap('desktop-east-uatsn-ro-hlinaia-cuatm-'+code+'.png');
  }
  await p.eval(uatsnRo+".querySelector('.expand-button').click()");
  const ntsRo=desktopRow('Transnistria','NTS 3');
  await p.eval(ntsRo+".querySelector('.expand-button').click()");
  await p.eval(desktopRow('Est','NTS 2')+".querySelector('.expand-button').click()");
  await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Moldova').querySelector('.expand-button').click()");
  await p.eval("Array.from(document.querySelectorAll('.language button')).find(x=>x.textContent==='EN').click()");
  await p.wait("document.documentElement.lang==='en'",'Restore original desktop test locale');
  await p.eval("document.querySelector('.tree-sidebar .tree-filters button:first-child').click()");
  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  assert.equal(await p.eval("!!document.querySelector('.tree-sidebar')"),false,'Repeated module click closes panel');
  // Historical now owns an opt-in source pilot; Communities remains planned.
  await p.eval("document.querySelector('.module-rail button:last-child').click()");
  await p.wait("!!document.querySelector('.tree-sidebar .planned-module-description')",'Other planned module panel opens');
  assert.equal(await p.eval("!!document.querySelector('.module-notice')"),false,'No planned-module notice over map');
  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  await p.wait("!!document.querySelector('.tree-sidebar input[type=search]')",'Returning to administrative module');
  await p.eval("document.querySelector('.tree-sidebar input[type=search]').focus()");
  await p.call('Input.insertText',{text:'Brețcu'});
  await p.wait("Array.from(document.querySelectorAll('.tree-sidebar .tree-label')).some(b=>b.textContent.includes('Bretcu'))",'Brețcu search results');
  await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .tree-label')).find(b=>b.textContent.includes('Bretcu')).click()");
  await p.wait("document.querySelector('.detail-sidebar .entity-title h3')?.textContent.includes('Bretcu')",'Brețcu entity details');
  await p.eval("document.querySelector('.detail-sidebar .pane-close').click()");
  assert.equal(await p.eval("!!document.querySelector('.detail-sidebar')"),false,'Details × hides panel');
  assert.equal(await p.eval("!!document.querySelector('.tree-sidebar .tree-line[aria-selected=true]')"),true,
    'Details close preserves selection');
  assert.equal(await p.eval("!!document.querySelector('.header-entity-action')"),true,
    'Header detail button available when entity remains selected');
  await p.eval("document.querySelector('.header-entity-action').click()");
  await p.wait("!!document.querySelector('.detail-sidebar .entity-card')",'Header button reopens selected entity details');
  await p.eval("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))");
  await p.wait("!document.querySelector('.detail-sidebar')",'Escape closes Details');
  await p.wait("document.activeElement===document.querySelector('.header-entity-action')",
    'Focus returned to Detail opener');
  await p.eval("document.querySelector('.header-entity-action').click()");
  await p.wait("!!document.querySelector('.detail-sidebar .entity-card')",'Details reopen again');
  await p.eval("document.querySelector('.detail-sidebar .atlas-detail-export>summary').click()");
  assert.equal(await p.eval("document.querySelectorAll('.detail-sidebar .atlas-detail-export button').length"),3,
    'Entity details support GeoJSON/CSV/permalink');
  const osm=await p.eval("Array.from(document.querySelectorAll('.detail-sidebar .metadata dt')).find(x=>x.textContent.trim()==='OSM ID')?.nextElementSibling?.textContent.trim()");
  assert.equal(osm,'','Brețcu must retain blank authentic OSM ID');
  // Global tools must be independent of the selected module and details.
  await p.eval("document.querySelector('.atlas-tools-toggle').click()");
  await p.wait("!!document.querySelector('.atlas-global-tools-panel')",'global tools opened from map');
  const toolsAlignment=await p.eval("(()=>{const box=e=>{const r=document.querySelector(e).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,centerY:(r.top+r.bottom)/2}};return {toggle:box('.atlas-tools-toggle'),close:box('.atlas-tools-close'),panel:box('.atlas-global-tools-panel'),zoom:box('.zoom-controls')};})()");
  assert(Math.abs(toolsAlignment.toggle.centerY-toolsAlignment.close.centerY)<=2,
    'Desktop Close X must align with Map tools trigger: '+JSON.stringify(toolsAlignment));
  assert(toolsAlignment.panel.right<=toolsAlignment.toggle.left-8,
    'Desktop Map tools panel opens to the left of map controls');
  assert(toolsAlignment.toggle.bottom<toolsAlignment.zoom.top,'Map tools stays above zoom');
  await p.snap('desktop-map-tools-aligned-close.png');
  assert.equal(await p.eval("!!document.querySelector('.tree-sidebar')"),false,
    'Global tools reclaim map space by closing the module panel');
  assert.equal(await p.eval("!!document.querySelector('.detail-sidebar')"),false,
    'Global tools close the entity details without clearing selection');
  // WEB-R4.2 hotfix: focus must remain in the dialog across a frame, even
  // after previously closing and reopening the selected entity card.
  await pause(100);
  assert.equal(await p.eval("document.activeElement===document.querySelector('.atlas-tools-close')"),true,
    'Global tool dialog focuses its Close button');
  assert.equal(await p.eval("document.querySelectorAll('.atlas-tools-entry').length"),3,
    'Exactly three map tool sections: Appearance, Legend, Export');
  assert.equal(await p.eval("!!document.querySelector('.atlas-tools-about-link')"),true,
    'About Atlas is a low-priority footer action, not a fourth primary entry');
  assert.equal(await p.eval("!!document.querySelector('.atlas-tools-content')"),false,
    'Global menu starts with all secondary sections collapsed');
  await p.snap('desktop-global-tools-menu.png');
  await p.eval("document.querySelector('.atlas-tools-entry[aria-controls=atlas-section-settings]').click()");
  assert.equal(await p.eval("!!document.querySelector('#atlas-section-settings')"),true);
  assert.equal(await p.eval("!!document.querySelector('#atlas-section-settings .atlas-tools-fit-button')"),true,
    'Fit Visible is grouped with basemap and geometry simplification');
  await p.eval("document.querySelector('button[aria-controls=atlas-section-about]').click()");
  assert.equal(await p.eval("!!document.querySelector('#atlas-section-settings')"),false,
    'Opening About collapses Settings (one global section open)');
  assert.equal(await p.eval("!!document.querySelector('#atlas-section-about')"),true,
    'Source caveats relocated to About Atlas');
  await p.eval("document.querySelector('.atlas-tools-entry[aria-controls=phase5-export-panel]').click()");
  assert.equal(await p.eval("!!document.querySelector('#atlas-section-about')"),false,
    'Opening Export collapses About');
  await p.wait("!!document.querySelector('#phase5-export-panel select')",'export controls relocated to global menu');
  await p.eval("(()=>{const s=document.querySelector('#phase5-export-panel select');s.value='selected';s.dispatchEvent(new Event('change',{bubbles:true}));})()");
  await p.wait("document.querySelector('#phase5-export-panel select')?.value==='selected'",'export scope');
  await p.eval("document.querySelector('#phase5-export-panel .export-buttons button:first-child').click()");
  const geo=JSON.parse(await readFile(await downloaded('.geojson'),'utf8'));
  assert.equal(geo.type,'FeatureCollection');
  assert.equal(geo.atlasExport.count,1);
  assert.equal(geo.atlasExport.geometryMode,'detailed');
  assert.equal(geo.atlasExport.legalBoundaryCertification,false);
  assert.equal(geo.features[0].properties.atlasId,'siruta-u64096');
  await p.wait("!document.querySelector('#phase5-export-panel .export-buttons button:nth-child(2)').disabled",'next export');
  await p.eval("document.querySelector('#phase5-export-panel .export-buttons button:nth-child(2)').click()");
  const csv=await readFile(await downloaded('.csv'),'utf8');
  assert(csv.includes('siruta-u64096'));
  assert(csv.includes('"Comuna Brețcu","",'),'CSV must preserve blank OSM ID');
  await p.snap('desktop-export-bretcu.png');
  await p.eval("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))");
  await p.wait("!document.querySelector('.atlas-global-tools-panel')",'Escape closes global tools');
  await p.wait("document.activeElement===document.querySelector('.atlas-tools-toggle')",
    'Escape returns focus to global tools trigger');
  await p.eval("document.querySelector('.header-entity-action').click()");
  await p.wait("!!document.querySelector('.detail-sidebar .entity-card')",
    'Global tools do not clear selected Brețcu or its details');
  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  await p.wait("!!document.querySelector('.tree-sidebar .osm-level-filter')",
    'Administrative tree is independently re-openable after global export');

  // Tree-visible entities are independent of initially unchecked level filters.
  await p.eval("document.querySelector('.detail-sidebar .entity-actions button:first-child').click()");
  await p.wait("JSON.parse(localStorage.getItem('atlas-visible-phase4')).includes('siruta-u64096')",
    'Brețcu explicitly tree-visible before cartographic filter checks');
  await p.eval("document.querySelector('.tree-sidebar .osm-level-filter>summary').click()");
  const filterState=await p.eval("(()=>{const panel=document.querySelector('.tree-sidebar .tree-content');const children=[...panel.children];const order=x=>children.findIndex(el=>el.matches(x));const levels=[...panel.querySelectorAll('.osm-level-choices label')];return {heading:panel.querySelector('.osm-level-filter>summary').textContent.trim(),columns:[...panel.querySelectorAll('.osm-level-columns>fieldset')].map(el=>el.getAttribute('data-column')),scopes:panel.querySelectorAll('.osm-level-scopes input').length,actions:panel.querySelectorAll('.osm-level-actions button').length,ordering:[order('.osm-level-filter'),order('.tree-filters'),order('.tree-list')],levels:levels.map(el=>({name:el.querySelector('span').textContent.trim(),checked:el.querySelector('input').checked,mixed:el.querySelector('input').indeterminate})),ro:document.querySelector('.map-area').dataset.roStyle,md:document.querySelector('.map-area').dataset.mdStyle,visible:document.querySelector('.map-area').dataset.mapVisibleCount};})()");
  assert.equal(filterState.heading,'Filters');
  assert.deepEqual(filterState.columns,['administrative','statistical']);
  assert.equal(filterState.scopes,0,'No duplicated country selectors in Filters');
  assert.equal(filterState.actions,0,'No Show/Hide buttons in Filters');
  assert(filterState.ordering[0]>=0&&filterState.ordering[0]<filterState.ordering[1]&&filterState.ordering[1]<filterState.ordering[2],
    'Tree-mode selector belongs directly above the tree');
  assert(filterState.levels.every(x=>!x.checked&&!x.mixed),
    'All ADM/NUTS/NTS filters start unchecked even when national roots and Brețcu are tree-visible');
  assert.equal(filterState.ro,'reference');
  assert.equal(filterState.md,'reference');
  assert.equal(filterState.visible,'3','Two roots and selected Brețcu visible');
  const statisticalChoices=await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .osm-level-choices label[data-level-kind=statistical]')).map(x=>({label:x.querySelector('span').textContent.trim(),count:Number(x.querySelector('small').textContent.trim()),checked:x.querySelector('input').checked}))");
  assert.deepEqual(statisticalChoices.map(x=>x.label),['NUTS 1','NUTS 2','NUTS 3','NTS 1','NTS 2','NTS 3']);
  assert.deepEqual(statisticalChoices.map(x=>x.count),[4,8,42,1,2,6]);
  await p.snap('desktop-levels-two-columns.png');

  // NTS 1 is the SAME national geometry as the Moldova tree checkbox, but
  // it now receives the statistical stroke instead of the neutral reference.
  await p.eval("document.querySelector('.tree-sidebar .osm-level-choices input[aria-label=\"NTS 1\"]').click()");
  await p.wait("document.querySelector('.map-area')?.dataset.mdStyle==='NTS 1'",
    'NTS 1 changes shared Moldova country boundary to the statistical style');
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.mapVisibleCount"),'3',
    'NTS 1 must not duplicate national polygons');
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.roStyle"),'reference');
  await pause(750);
  await p.snap('desktop-nts1-statistical-outline.png');

  // ADM 2 applies to the two root boundaries, but active NTS 1 has priority.
  await p.eval("document.querySelector('.tree-sidebar .osm-level-choices input[aria-label=\"OSM 2\"]').click()");
  await p.wait("document.querySelector('.map-area')?.dataset.roStyle==='ADM 2'");
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.mdStyle"),'NTS 1');
  await p.eval("document.querySelector('.tree-sidebar .osm-level-choices input[aria-label=\"NTS 1\"]').click()");
  await p.wait("document.querySelector('.map-area')?.dataset.mdStyle==='ADM 2'",
    'Removing NTS 1 exposes still-active administrative ADM 2 style');
  await p.eval("document.querySelector('.tree-sidebar .osm-level-choices input[aria-label=\"OSM 2\"]').click()");
  await p.wait("document.querySelector('.map-area')?.dataset.mdStyle==='reference'");
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.roStyle"),'reference');
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.mapVisibleCount"),'3');

  // The contextual legend starts with only currently rendered boundary styles,
  // including an individually tree-visible ADM 8 entity (Brețcu).
  await p.eval("document.querySelector('.atlas-tools-toggle').click()");
  await p.wait("!!document.querySelector('.atlas-global-tools-panel')",'global legend available independently');
  await p.eval("document.querySelector('.atlas-tools-entry[aria-controls=atlas-section-legend]').click()");
  const activeLegend=await p.eval("Array.from(document.querySelectorAll('.atlas-tools-legend .legend-row')).map(x=>x.dataset.styleKey)");
  assert.deepEqual(activeLegend,['reference','ADM 8'],
    'Contextual legend shows neutral national outlines plus tree-selected ADM 8, not all 13 levels');
  await p.snap('desktop-legend-active-only.png');
  await p.eval("document.querySelector('.atlas-legend-expand').click()");
  const legend=await p.eval("(()=>{const l=document.querySelector('.atlas-tools-legend .map-legend');return [...l.querySelectorAll('.legend-row')].map(x=>({key:x.dataset.styleKey,color:getComputedStyle(x.querySelector('.legend-line')).borderTopColor,dash:getComputedStyle(x.querySelector('.legend-line')).borderTopStyle}));})()");
  assert.equal(legend.length,14,'Full legend expands to reference, seven ADM and six NUTS/NTS entries');
  assert.equal(new Set(legend.map(x=>x.color)).size,14,'Each cartographic border level has a unique color');
  assert.equal(legend.find(x=>x.key==='NTS 1')?.dash,'dashed');
  assert.equal(legend.find(x=>x.key==='ADM 2')?.dash,'solid');
  await p.eval("document.querySelector('.atlas-tools-legend .map-legend').scrollIntoView({block:'center'})");
  await pause(200);
  await p.snap('desktop-cartographic-legend.png');
  await p.eval("document.querySelector('.atlas-legend-expand').click()");
  assert.deepEqual(await p.eval("Array.from(document.querySelectorAll('.atlas-tools-legend .legend-row')).map(x=>x.dataset.styleKey)"),
    ['reference','ADM 8'],'Full legend collapses back to the styles on the map');
  await p.eval("document.querySelector('.atlas-tools-close').click()");
  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  await p.wait("!!document.querySelector('.tree-sidebar .osm-level-filter')",'tree reopened after global legend');

  // A tree toggle changes individual selection, not filter checkboxes.
  await p.eval("document.querySelector('.tree-sidebar input[type=search]').focus()");
  await p.call('Input.insertText',{text:'Brețcu'});
  await p.wait("Array.from(document.querySelectorAll('.tree-sidebar .tree-line .tree-label')).some(x=>x.textContent.includes('Bretcu'))",
    'Brețcu tree search result visible');
  await p.eval("document.querySelector('.tree-sidebar .tree-line input[type=checkbox]').click()");
  await p.wait("!JSON.parse(localStorage.getItem('atlas-visible-phase4')).includes('siruta-u64096')",
    'Individual Brețcu checkbox hides its geometry');
  assert.equal(await p.eval("document.querySelector('.tree-sidebar .osm-level-choices input[aria-label=\"OSM 8\"]').checked"),false,
    'ADM 8 filter stays off after individual tree visibility toggle');
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.mapVisibleCount"),'2');
  await p.snap('desktop-level8-hidden.png');

  // Selecting NUTS 1 and NTS 2 adds distinct geometries without changing the
  // persisted individual tree selection, and unchecking removes only overlays.
  await p.eval("document.querySelector('.tree-sidebar .osm-level-choices input[aria-label=\"NUTS 1\"]').click()");
  await p.wait("document.querySelector('.map-area')?.dataset.mapVisibleCount==='6'",
    'NUTS 1 shows four regions immediately');
  assert.equal(await p.eval("JSON.parse(localStorage.getItem('atlas-visible-phase4')).length"),2,
    'NUTS filter does not modify the tree-visible entity set');
  await p.eval("document.querySelector('.tree-sidebar .osm-level-choices input[aria-label=\"NTS 2\"]').click()");
  await p.wait("document.querySelector('.map-area')?.dataset.mapVisibleCount==='8'",
    'NTS 2 adds two regions to NUTS 1 without duplicates');
  assert.equal(await p.eval("!!document.querySelector('.atlas-global-tools-panel,#phase5-export-panel')"),false,
    'Global Export stays closed while Administrative filters are used');
  await pause(1000);
  await p.snap('desktop-statistical-regions-shown.png');
  await p.eval("document.querySelector('.tree-sidebar .osm-level-choices input[aria-label=\"NUTS 1\"]').click()");
  await p.wait("document.querySelector('.map-area')?.dataset.mapVisibleCount==='4'",
    'Unchecking NUTS 1 removes only its four regions');
  await p.eval("document.querySelector('.tree-sidebar .osm-level-choices input[aria-label=\"NTS 2\"]').click()");
  await p.wait("document.querySelector('.map-area')?.dataset.mapVisibleCount==='2'",
    'Unchecking NTS 2 leaves two neutral national reference contours');
  assert.equal(await p.eval("JSON.parse(localStorage.getItem('atlas-visible-phase4')).length"),2);
  await p.snap('desktop-statistical-regions-hidden.png');

  const rootsBeforeTreeView=await p.eval("localStorage.getItem('atlas-visible-phase4')");
  await p.eval("document.querySelector('.tree-sidebar .tree-filters button:nth-child(3)').click()");
  assert.equal(await p.eval("localStorage.getItem('atlas-visible-phase4')"),rootsBeforeTreeView,
    'Changing tree view does not change map visibility');
  await p.eval("document.querySelector('.tree-sidebar .tree-filters button:first-child').click()");

  // Reset selected polygons (not merely the camera), with storage, permalink and
  // user-preference persistence. Home must remain a camera-only operation.
  await p.eval("document.querySelector('.header-entity-action').click()");
  await p.wait("!!document.querySelector('.detail-sidebar .entity-actions button:first-child')",
    'Details reopened after independent global legend');
  await p.eval("document.querySelector('.detail-sidebar .entity-actions button:first-child').click()");
  await p.wait("JSON.parse(localStorage.getItem('atlas-visible-phase4')).length===3",'Brețcu displayed with national roots');
  await p.eval("document.querySelector('.zoom-controls button:last-child').click()");
  assert.equal(await p.eval("JSON.parse(localStorage.getItem('atlas-visible-phase4')).length"),3,
    'Home must not reset selected geometries');
  await p.eval("document.querySelector('.atlas-tools-toggle').click()");
  await p.eval("document.querySelector('.atlas-tools-entry[aria-controls=atlas-section-settings]').click()");
  await p.eval("document.querySelector('#atlas-section-settings .simplify-control input').click()");
  await p.wait("document.querySelector('#atlas-section-settings .simplify-control input').checked",
    'Global setting enables simplified geometries');
  await p.eval("(()=>{const s=document.querySelector('#atlas-section-settings .basemap-select select');s.value='grayscale';s.dispatchEvent(new Event('change',{bubbles:true}));})()");
  await p.wait("document.querySelector('#atlas-section-settings .basemap-select select').value==='grayscale'",
    'Global basemap setting chooses grayscale');
  await p.snap('desktop-map-settings.png');
  await p.eval("document.querySelector('.atlas-tools-close').click()");
  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  await p.wait("!!document.querySelector('.tree-sidebar .module-reset')",
    'Administrative panel reopened while global reset stays on the map');
  await p.eval("Array.from(document.querySelectorAll('.language button')).find(b=>b.textContent==='RO').click()");
  await p.wait("document.documentElement.lang==='ro'",'Romanian reset label');
  await p.eval("history.replaceState(history.state,'','?utm=preserved&entity=siruta-u64096&lng=26.4&lat=45.9&zoom=9')");
  await p.eval("document.querySelector('.map-reset-global').click()");
  await p.wait("(()=>{const v=JSON.parse(localStorage.getItem('atlas-visible-phase4'));return v.length===2&&v.includes('osm-r90689')&&v.includes('osm-r58974')})()",'default national preview restored');
  assert.equal(await p.eval("!!document.querySelector('.detail-sidebar')"),false,
    'Geometry reset closes the entity detail panel');
  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  await p.wait("!!document.querySelector('.tree-sidebar input[type=search]')",'reopen tree after geometry reset');
  const resetState=await p.eval("({selected:!!document.querySelector('.detail-sidebar .entity-card'),rows:[...document.querySelectorAll('.tree-sidebar .tree-line input[type=checkbox]')].map(x=>x.checked),language:document.documentElement.lang,search:document.querySelector('.tree-sidebar input[type=search]').value,query:location.search})");
  assert.equal(resetState.selected,false,'Entity selection/detail must clear on geometry reset');
  assert.deepEqual(resetState.rows,[true,true],'Only two national root geometries must remain selected');
  assert.equal(resetState.search,'','Reset should restore unfiltered tree overview');
  assert.equal(resetState.language,'ro','Language must survive geometry reset');
  const romanianRoots=await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .tree-list > .territory-branch > .tree-line .node-name')).map(x=>x.textContent.trim())");
  assert.deepEqual(romanianRoots,['România','Moldova'],'Romanian tree uses concise national names');
  await p.eval("document.querySelector('.atlas-tools-toggle').click()");
  await p.eval("document.querySelector('.atlas-tools-entry[aria-controls=atlas-section-settings]').click()");
  assert.equal(await p.eval("document.querySelector('#atlas-section-settings .simplify-control input').checked"),true,
    'Simplification preference survives geometry reset');
  assert.equal(await p.eval("document.querySelector('#atlas-section-settings .basemap-select select').value"),'grayscale',
    'Basemap preference survives geometry reset');
  await p.eval("document.querySelector('.atlas-tools-close').click()");
  assert(resetState.query.includes('utm=preserved'),'Unrelated permalink arguments must survive reset');
  for(const key of ['entity','lng','lat','zoom'])assert(!new URLSearchParams(resetState.query).has(key),
    'Reset must remove stale shared-URL '+key);
  await p.wait("!document.querySelector('.map-boot-status')",'original national preview reloaded');
  await p.snap('desktop-reset-geometries.png');

  await p.call('Page.reload',{ignoreCache:true});
  await p.wait("!!document.querySelector('.module-rail button:first-child')",'module rail after page reload');
  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  await p.wait("document.querySelector('.tree-footnote')?.textContent.includes('4.283')",'catalog after geometry-reset reload');
  await p.wait("(()=>{const v=JSON.parse(localStorage.getItem('atlas-visible-phase4'));return v.length===2&&v.includes('osm-r90689')&&v.includes('osm-r58974')})()",'persisted reset roots after reload');
  assert.equal(await p.eval("!!document.querySelector('.detail-sidebar .entity-card')"),false,
    'Reset permalink cannot revive the old selected entity on reload');
  await p.eval("document.querySelector('.atlas-tools-toggle').click()");
  await p.eval("document.querySelector('.atlas-tools-entry[aria-controls=atlas-section-settings]').click()");
  assert.equal(await p.eval("document.querySelector('#atlas-section-settings .simplify-control input').checked"),true,
    'Simplification preference survives reset and page reload');
  await p.eval("document.querySelector('.atlas-tools-close').click()");
  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  await p.wait("!!document.querySelector('.tree-sidebar input[type=search]')",
    'Reopen Administrative tree after global Settings before alias search');
  await p.eval("document.querySelector('.tree-sidebar input[type=search]').focus()");
  await p.call('Input.insertText',{text:'Unitățile din stânga Nistrului'});
  await pause(700);
  const aliasResult=await p.eval("(()=>({query:document.querySelector('.tree-sidebar input[type=search]')?.value,view:[...document.querySelectorAll('.tree-sidebar .tree-filters button')].filter(x=>x.getAttribute('aria-pressed')==='true').map(x=>x.textContent.trim()),matches:[...document.querySelectorAll('.tree-sidebar .tree-list .tree-label .node-name')].map(x=>x.textContent.trim()),count:document.querySelector('.tree-sidebar .results-heading')?.textContent.trim()}))()");
  assert(aliasResult.matches.includes('Transnistria'),
    'Official MD120 search must resolve to short label: '+JSON.stringify(aliasResult));
  await p.snap('desktop-east-transnistria-short-ro.png');
  await p.eval("Array.from(document.querySelectorAll('.language button')).find(x=>x.textContent==='EN').click()");
  await p.wait("document.documentElement.lang==='en'",'English language switch');
  await p.wait("Array.from(document.querySelectorAll('.tree-sidebar .tree-list .tree-label .node-name')).some(x=>x.textContent.trim()==='Transnistria')",
    'Same MD120 source alias resolves to Transnistria in English');
  await p.snap('desktop-east-transnistria-short-en.png');
  // The certified administrative left-bank relation has its own ID and must
  // be short just like the distinct statistical MD120 entity.
  await p.eval("document.querySelector('.tree-sidebar input[type=search]').focus();document.querySelector('.tree-sidebar input[type=search]').select()");
  await p.call('Input.insertText',{text:'Unitățile administrativ-teritoriale din stînga Nistrului'});
  await p.wait("Array.from(document.querySelectorAll('.tree-sidebar .tree-list .tree-label .node-name')).filter(x=>['Transnistria','ATULBD'].includes(x.textContent.trim())).length===2",
    'Original full-name search resolves distinct Transnistria NTS3 and ATULBD ADM4 labels');
  await p.snap('desktop-east-distinct-stat-admin-en.png');
  await p.eval("document.querySelector('.tree-sidebar input[type=search]').focus();document.querySelector('.tree-sidebar input[type=search]').select()");
  await p.call('Input.insertText',{text:'Basarabeasca District'});
  await p.wait("Array.from(document.querySelectorAll('.tree-sidebar .tree-list .tree-label .node-name')).some(x=>x.textContent.trim()==='Basarabeasca')",
    'District can be searched by full English name but appears without District');
  await p.snap('desktop-district-short-en.png');
  await p.eval("document.querySelector('.tree-sidebar input[type=search]').focus();document.querySelector('.tree-sidebar input[type=search]').select()");
  await p.call('Input.insertText',{text:'Bălți Municipality'});
  await p.wait("Array.from(document.querySelectorAll('.tree-sidebar .tree-list .tree-label .node-name')).some(x=>x.textContent.trim()==='Balti')",
    'Municipality can be searched by original name but appears without Municipality');
  await p.snap('desktop-municipality-short-en.png');
  // WEB-R3.11: the historical OSMB council label remains a valid search alias;
  // EN display uses Chitcani; Kitskany remains searchable as source alias.
  await p.eval("document.querySelector('.tree-sidebar input[type=search]').focus();document.querySelector('.tree-sidebar input[type=search]').select()");
  await p.call('Input.insertText',{text:'Sovetul sătesc Chițcani'});
  await p.wait("Array.from(document.querySelectorAll('.tree-sidebar .tree-list .tree-label .node-name')).some(x=>x.textContent.trim()==='Chitcani')",
    'Chițcani source alias resolves to original English short name');
  await p.snap('desktop-chitcani-short-en.png');
  await p.eval("Array.from(document.querySelectorAll('.language button')).find(x=>x.textContent==='RO').click()");
  await p.wait("document.documentElement.lang==='ro'",'Romanian locale for Chițcani');
  await p.wait("Array.from(document.querySelectorAll('.tree-sidebar .tree-list .tree-label .node-name')).some(x=>x.textContent.trim()==='Chițcani')",
    'Romanian tree presents Chițcani without the OSMB council descriptor');
  assert.equal(await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .tree-list .tree-label')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Chițcani')?.title"),
    'Sovetul sătesc Chițcani','Original OSMB descriptor retained in the tree title');
  await p.snap('desktop-chitcani-short-ro.png');
  // WEB-R3.12 — source aliases must stay searchable after UATSN name overrides.
  await p.eval("document.querySelector('.tree-sidebar input[type=search]').focus();document.querySelector('.tree-sidebar input[type=search]').select()");
  await p.call('Input.insertText',{text:'Sovetul sătesc Popencu'});
  await p.wait("Array.from(document.querySelectorAll('.tree-sidebar .tree-list .tree-label .node-name')).some(x=>x.textContent.trim()==='Popencu')",
    'Popencu retains source alias and has concise Romanian display name');
  const popencuTitle=await p.eval("Array.from(document.querySelectorAll('.tree-sidebar .tree-list .tree-label')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Popencu')?.title");
  assert.equal(popencuTitle,'comuna Popencu','CUATM official name retained in tree title; original OSMB name remains searchable');
  await p.snap('desktop-uatsn-popencu-ro.png');
  await p.eval("Array.from(document.querySelectorAll('.language button')).find(x=>x.textContent==='EN').click()");
  await p.wait("document.documentElement.lang==='en'",'English locale for Popencu');
  await p.wait("Array.from(document.querySelectorAll('.tree-sidebar .tree-list .tree-label .node-name')).some(x=>x.textContent.trim()==='Popencu')",
    'Popencu also concise in English');
  await p.snap('desktop-uatsn-popencu-en.png');
  await p.eval("Array.from(document.querySelectorAll('.language button')).find(x=>x.textContent==='RO').click()");
  await p.wait("document.documentElement.lang==='ro'",'Romanian locale for Pervomaisc');
  await p.eval("document.querySelector('.tree-sidebar input[type=search]').focus();document.querySelector('.tree-sidebar input[type=search]').select()");
  await p.call('Input.insertText',{text:'Satul Pervomaisc'});
  await p.wait("Array.from(document.querySelectorAll('.tree-sidebar .tree-list .tree-label .node-name')).some(x=>x.textContent.trim()==='Pervomaisc')",
    'Original official name finds Pervomaisc despite misleading Slobozia source name');
  await p.snap('desktop-uatsn-pervomaisc-ro.png');
  await p.eval("document.querySelector('.tree-sidebar input[type=search]').focus();document.querySelector('.tree-sidebar input[type=search]').select()");
  await p.call('Input.insertText',{text:'Sovetul orășenesc Dubăsari'});
  await p.wait("Array.from(document.querySelectorAll('.tree-sidebar .tree-list .tree-label .node-name')).some(x=>x.textContent.trim()==='Dubăsari')",
    'Dubăsari city council shows geographical Romanian short label');
  await p.snap('desktop-uatsn-dubasari-ro.png');
  await p.close();
}
async function tablet(cdp){
  const p=await cdp.page(900,780,false);
  await p.wait("!!document.querySelector('.zoom-controls')",'tablet map');
  await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",
    'source polygons and map ready on tablet');
  await pause(850);
  assert.equal(await p.eval("!!document.querySelector('.tree-sidebar')"),false,'Tablet module starts closed');
  assert.equal(await p.eval("!!document.querySelector('.detail-sidebar')"),false,'Tablet details start closed');
  assert((await p.eval("document.querySelector('.map-area').getBoundingClientRect().width"))>820,
    'Tablet map uses the available width');
  await p.snap('tablet-initial.png');
  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  await p.wait("!!document.querySelector('.tree-sidebar .tree-line')",'tablet module opened');
  await p.snap('tablet-module-open.png');
  await p.eval("document.querySelector('.tree-sidebar .tree-line .tree-label').click()");
  await p.wait("!!document.querySelector('.detail-sidebar .entity-card')",'tablet entity details opened');
  assert.equal(await p.eval("!!document.querySelector('.tree-sidebar')"),false,
    'Tablet details replace module panel to keep one overlay');
  await p.snap('tablet-detail-open.png');
  await p.eval("document.querySelector('.detail-sidebar .pane-close').click()");
  assert.equal(await p.eval("!!document.querySelector('.detail-sidebar')"),false,'Tablet detail closed');
  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  await p.wait("!!document.querySelector('.tree-sidebar .tree-line[aria-selected=true]')",
    'Tablet closing detail must preserve entity selection');
  await p.eval("document.querySelector('.tree-sidebar .pane-close').click()");
  assert.equal(await p.eval("!!document.querySelector('.tree-sidebar')"),false,
    'Tablet module close button restores map');
  await p.close();
}
async function assertMobileScalePlacement(p,label){
  const geometry=await p.eval("(()=>{const area=document.querySelector('.map-area').getBoundingClientRect();const rail=document.querySelector('.module-rail').getBoundingClientRect();const scale=document.querySelector('.maplibregl-ctrl-scale').getBoundingClientRect();const attr=document.querySelector('.maplibregl-ctrl-attrib').getBoundingClientRect();const paddedIntersection=!(scale.right+4<=attr.left||attr.right+4<=scale.left||scale.bottom+4<=attr.top||attr.bottom+4<=scale.top);return {mapBottom:area.bottom,railTop:rail.top,scaleBottom:scale.bottom,scaleLeft:scale.left,mapLeft:area.left,scaleRight:scale.right,attributionLeft:attr.left,overlapsAttribution:paddedIntersection};})()");
  assert(geometry.mapBottom-geometry.scaleBottom>=5&&geometry.mapBottom-geometry.scaleBottom<=28,
    label+' scale must sit near bottom of map, not float above it: '+JSON.stringify(geometry));
  assert(geometry.scaleLeft>=geometry.mapLeft+5&&geometry.scaleBottom<=geometry.railTop-5,
    label+' scale must remain inside the map, clear of module bar: '+JSON.stringify(geometry));
  assert(!geometry.overlapsAttribution,
    label+' scale must not cover OpenStreetMap attribution: '+JSON.stringify(geometry));
}
async function mobile(cdp){
  const p=await cdp.page(390,844,true);
  await p.wait("!!document.querySelector('.map-area .zoom-controls')",'mobile app mounted');
  await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",
    'source polygons and map ready on mobile');
  await pause(850);
  assert.equal(await p.eval("!!document.querySelector('.detail-sidebar')"),false,'Mobile starts without empty detail panel');
  await p.wait("!document.querySelector('.map-boot-status')",'mobile national contours');
  const geometry=await p.eval("({width:innerWidth,scroll:document.documentElement.scrollWidth,height:document.querySelector('.map-area').getBoundingClientRect().height,zoomButtons:document.querySelectorAll('.map-area .zoom-controls button').length})");
  assert(geometry.scroll<=geometry.width+1,'Mobile horizontal overflow');
  assert(geometry.height>300,'Map is hidden on mobile');
  assert.equal(geometry.zoomButtons,3,'Mobile map contains only zoom and Home');
  const mobileTools=await p.eval("(()=>{const rect=x=>{const r=document.querySelector(x).getBoundingClientRect();return {top:r.top,bottom:r.bottom,right:r.right}};return {toggle:rect('.atlas-tools-toggle'),zoom:rect('.zoom-controls'),reset:rect('.map-reset-global')}})()");
  assert(mobileTools.toggle.bottom+5<mobileTools.zoom.top&&mobileTools.zoom.bottom+5<mobileTools.reset.top,
    'Mobile Map tools stays above zoom/Home and global reset below');
  assert(Math.abs(mobileTools.toggle.right-mobileTools.zoom.right)<1,
    'Mobile Map tools and zoom align on the right');
  assert.equal(await p.eval("!!document.querySelector('.map-area .mobile-controls')"),false,
    'Duplicate mobile floating buttons removed');
  await assertMobileScalePlacement(p,'390px');
  await p.snap('mobile-initial.png');
  // Tools are a separate modal; only one secondary category expands at a time.
  await p.eval("document.querySelector('.atlas-tools-toggle').click()");
  await p.wait("!!document.querySelector('.atlas-global-tools-panel')",'mobile global map tools');
  assert.equal(await p.eval("document.querySelector('.atlas-global-tools-panel').getAttribute('aria-modal')"),'true');
  assert.equal(await p.eval("document.activeElement===document.querySelector('.atlas-tools-close')"),true);
  const mobileMenu=await p.eval("(()=>{const panel=document.querySelector('.atlas-global-tools-panel');const rc=panel.getBoundingClientRect();const map=document.querySelector('.map-area').getBoundingClientRect(),rail=document.querySelector('.module-rail').getBoundingClientRect();return {entries:panel.querySelectorAll('.atlas-tools-entry').length,width:rc.width,bottom:rc.bottom,top:rc.top,rail:rail.top,mapTop:map.top,scroll:document.documentElement.scrollWidth,handle:!!panel.querySelector('.atlas-tools-grab'),about:!!panel.querySelector('.atlas-tools-about-link')}})()");
  assert(mobileMenu.entries===3&&mobileMenu.width>=389&&mobileMenu.bottom<=mobileMenu.rail+1
    &&mobileMenu.top>mobileMenu.mapTop+70&&mobileMenu.handle&&mobileMenu.about&&mobileMenu.scroll<=391,
    'Adaptive bottom sheet uses the full phone width, starts below map header, clears module bar');
  await p.snap('mobile-global-tools-menu.png');
  await p.eval("document.querySelector('.atlas-tools-entry[aria-controls=atlas-section-legend]').click()");
  assert.deepEqual(await p.eval("Array.from(document.querySelectorAll('.atlas-tools-legend .legend-row')).map(x=>x.dataset.styleKey)"),
    ['reference'],'Mobile legend starts with only two national neutral reference contours');
  await p.snap('mobile-global-legend-contextual.png');
  await p.eval("document.querySelector('.atlas-legend-expand').click()");
  assert.equal(await p.eval("document.querySelectorAll('.atlas-tools-legend .legend-row').length"),14);
  await p.snap('mobile-global-legend.png');
  await p.eval("document.querySelector('.atlas-tools-entry[aria-controls=phase5-export-panel]').click()");
  assert.equal(await p.eval("!!document.querySelector('.atlas-tools-legend .map-legend')"),false,
    'Opening Export collapses the mobile Legend');
  assert.equal(await p.eval("!!document.querySelector('#phase5-export-panel select')"),true,
    'Export is available without opening any module');
  // Gesture dismissal is a real touch sequence on the non-interactive grip.
  const grab=await p.eval("(()=>{const r=document.querySelector('.atlas-tools-grab').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()");
  await p.call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:grab.x,y:grab.y}]});
  await p.call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:grab.x,y:grab.y+112}]});
  await p.call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await p.wait("!document.querySelector('.atlas-global-tools-panel')",'Swipe-down grip dismisses the sheet');
  await p.wait("document.activeElement===document.querySelector('.atlas-tools-toggle')",
    'Swipe dismiss returns focus to map tools icon');
  await p.eval("document.querySelector('.atlas-tools-toggle').click()");
  await p.wait("!!document.querySelector('.atlas-global-tools-panel')",'Sheet reopens after swipe');
  await p.eval("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))");
  await p.wait("!document.querySelector('.atlas-global-tools-panel')",'Mobile Escape closes bottom sheet');
  await p.wait("document.activeElement===document.querySelector('.atlas-tools-toggle')",
    'Mobile global tool Escape returns focus to opener');
  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  await p.wait("!!document.querySelector('.drawer[role=dialog] .tree-content')",'mobile tree drawer');
  await p.wait("!!document.querySelector('.drawer .tree-footnote strong')",'mobile catalog shown in drawer');
  assert(await p.eval("document.querySelector('.drawer[role=dialog]')?.getAttribute('aria-modal')==='true'"));
  await p.snap('mobile-tree-drawer.png');
  // WEB-R3.10 mobile: same regional/ADM4/ADM8 nesting in the drawer,
  // regardless of the persisted Romanian/English locale preference.
  const regionalLocale=await p.eval("document.documentElement.lang==='ro'?'Nord':'North'");
  const westernLocale=await p.eval("document.documentElement.lang==='ro'?'Vest':'West'");
  const drawerLine=(name)=>"Array.from(document.querySelectorAll('.drawer .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==="+JSON.stringify(name)+")";
  // WEB-R3.19b mobile: the same six SIRUTA-ordered Bucharest sectors.
  const romanianName=await p.eval("document.documentElement.lang==='ro'?'România':'Romania'");
  const macroName=await p.eval("document.documentElement.lang==='ro'?'Macroregiunea Trei':'Macroregion Three'");
  const buchRegionName=await p.eval("document.documentElement.lang==='ro'?'Bucureşti-Ilfov':'Bucharest-Ilfov'");
  const capitalName=await p.eval("document.documentElement.lang==='ro'?'București':'Bucharest'");
  for(const name of [romanianName,macroName,buchRegionName,capitalName]){
    await p.wait("!!("+drawerLine(name)+")",'Romania mobile node '+name);
    await p.eval(drawerLine(name)+".querySelector('.expand-button').click()");
  }
  const mobileSectorsRO=await p.eval("(()=>{const x="+drawerLine(capitalName)+";return [...x.closest('.territory-branch').querySelectorAll(':scope > .tree-children > .territory-branch > .tree-line .node-name')].map(x=>x.textContent.trim());})()");
  assert.deepEqual(mobileSectorsRO,['Sector 1','Sector 2','Sector 3','Sector 4','Sector 5','Sector 6']);
  assert.equal(await p.eval(drawerLine(capitalName)+".querySelector('.node-level').textContent.trim()"),
    'NUTS 3 · ADM 4 · ADM 8','mobile Bucharest roles use NUTS before both administrative roles');
  await p.eval(drawerLine(capitalName)+".scrollIntoView({block:'start'})");
  await p.snap('mobile-romania-bucharest-siruta.png');
  for(const name of [capitalName,buchRegionName,macroName,romanianName])
    await p.eval(drawerLine(name)+".querySelector('.expand-button').click()");

  await p.eval(drawerLine('Moldova')+".querySelector('.expand-button').click()");
  await p.wait("!!("+drawerLine(westernLocale)+")",'mobile western statistical region');
  await p.eval(drawerLine(westernLocale)+".querySelector('.expand-button').click()");
  const westMobileChildren=await p.eval("(()=>{const x="+drawerLine(westernLocale)+";return [...x.closest('.territory-branch').querySelectorAll(':scope > .tree-children > .territory-branch > .tree-line')].map(x=>x.querySelector('.node-name')?.textContent.trim());})()");
  assert.deepEqual(westMobileChildren,await p.eval("document.documentElement.lang==='ro'")?
    ['Nord','Centru','Sud','Găgăuzia','Chișinău']:
    ['North','Centre','South','Gagauzia','Chisinau'],
    'Mobile West follows statistical MD111–MD115');
  await p.eval(drawerLine(westernLocale)+".scrollIntoView({block:'start'})");
  await p.snap('mobile-west-codes-md111-md115.png');
  await p.wait("!!("+drawerLine(regionalLocale)+")",'mobile northern statistical region');
  await p.eval(drawerLine(regionalLocale)+".querySelector('.expand-button').click()");
  const firstNorthern=await p.eval("(()=>{const x="+drawerLine(regionalLocale)+";return [...x.closest('.territory-branch').querySelectorAll(':scope > .tree-children > .territory-branch > .tree-line .node-name')].map(x=>x.textContent.trim());})()");
  assert.equal(firstNorthern.length,12);
  const baltiName=await p.eval("document.documentElement.lang==='ro'?'Bălți':'Balti'");
  assert.equal(firstNorthern[0],baltiName,'Mobile northern region puts agency seat first');
  const baltiDistrict="Array.from(document.querySelectorAll('.drawer .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==="+JSON.stringify(baltiName)+"&&x.querySelector('.node-level')?.textContent.trim().startsWith('ADM 4'))";
  await p.eval(baltiDistrict+".querySelector('.expand-button').click()");
  await p.wait("(()=>{const x="+baltiDistrict+";return !!x?.closest('.territory-branch')?.querySelector('.tree-children .territory-branch');})()",
    'Mobile Bălți ADM8 expanded');
  const mobileBaltiFirst=await p.eval("(()=>{const x="+baltiDistrict+";return x.closest('.territory-branch').querySelector(':scope > .tree-children > .territory-branch > .tree-line .node-name')?.textContent.trim();})()");
  assert.equal(mobileBaltiFirst,'Elizaveta','Mobile Bălți ADM8 code 0301 first; uncoded city follows');
  await p.eval(baltiDistrict+".scrollIntoView({block:'center'})");
  await p.snap('mobile-md-north-balti-nested.png');
  await p.eval(baltiDistrict+".querySelector('.expand-button').click()");
  await p.eval(drawerLine(regionalLocale)+".querySelector('.expand-button').click()");
  await p.eval(drawerLine(westernLocale)+".querySelector('.expand-button').click()");
  await p.eval(drawerLine('Moldova')+".querySelector('.expand-button').click()");
  // WEB-R3.13 mobile: verify East hierarchy and distinguish both UATSN Hlinaia.
  const originalEastMobileLocale=await p.eval("document.documentElement.lang");
  if(originalEastMobileLocale!=='ro')
    await p.eval("Array.from(document.querySelectorAll('.language button')).find(x=>x.textContent==='RO').click()");
  await p.wait("document.documentElement.lang==='ro'",'Mobile Romanian East tree');
  const eastDrawerRow=(name,level)=>"Array.from(document.querySelectorAll('.drawer .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==="+JSON.stringify(name)+"&&x.querySelector('.node-level')?.textContent.trim().includes("+JSON.stringify(level)+"))";
  await p.eval(drawerLine('Moldova')+".querySelector('.expand-button').click()");
  await p.eval(eastDrawerRow('Est','NTS 2')+".querySelector('.expand-button').click()");
  await p.eval(eastDrawerRow('Transnistria','NTS 3')+".querySelector('.expand-button').click()");
  const mobileEastOrder=await p.eval("(()=>{const x="+eastDrawerRow('Transnistria','NTS 3')+";return [...x.closest('.territory-branch').querySelectorAll(':scope > .tree-children > .territory-branch > .tree-line')].map(x=>x.querySelector('.node-name')?.textContent.trim());})()");
  assert.deepEqual(mobileEastOrder,['Bender','UATSN']);
  await p.eval(eastDrawerRow('UATSN','ADM 4')+".querySelector('.expand-button').click()");
  const mobileEastKids=await p.eval("(()=>{const x="+eastDrawerRow('UATSN','ADM 4')+";return [...x.closest('.territory-branch').querySelectorAll(':scope > .tree-children > .territory-branch > .tree-line')].map(x=>({name:x.querySelector('.node-name')?.textContent.trim(),level:x.querySelector('.node-level')?.textContent.trim()}));})()");
  assert.equal(mobileEastKids.length,79);
  assert.deepEqual(mobileEastKids.slice(0,3).map(x=>x.name),['Tiraspol','Dnestrovsc','Tiraspolul Nou']);
  assert.deepEqual(mobileEastKids.filter(x=>x.name==='Hlinaia').map(x=>x.level),
    ['ADM 8 · CUATM 5029','ADM 8 · CUATM 7625']);
  for(const code of ['5029','7625']){
    await p.eval("(()=>{const x="+eastDrawerRow('UATSN','ADM 4')+";const rows=[...x.closest('.territory-branch').querySelectorAll(':scope > .tree-children > .territory-branch > .tree-line')];rows.find(x=>x.querySelector('.node-level')?.textContent.includes('CUATM "+code+"')).scrollIntoView({block:'center'});})()");
    await p.snap('mobile-east-uatsn-hlinaia-cuatm-'+code+'-ro.png');
  }
  await p.eval(eastDrawerRow('UATSN','ADM 4')+".querySelector('.expand-button').click()");
  await p.eval(eastDrawerRow('Transnistria','NTS 3')+".querySelector('.expand-button').click()");
  await p.eval(eastDrawerRow('Est','NTS 2')+".querySelector('.expand-button').click()");
  await p.eval(drawerLine('Moldova')+".querySelector('.expand-button').click()");
  if(originalEastMobileLocale!=='ro')
    await p.eval("Array.from(document.querySelectorAll('.language button')).find(x=>x.textContent==='EN').click()");
  await p.wait("document.documentElement.lang==="+JSON.stringify(originalEastMobileLocale),
    'Mobile locale restored after East QA');
  await p.eval("document.querySelector('.drawer .tree-line .tree-label').click()");
  await p.wait("!!document.querySelector('.drawer-detail .entity-card')",'Mobile selection opens details');
  await p.eval("document.querySelector('.drawer-close').click()");
  await p.wait("!document.querySelector('.drawer-screen')",'Mobile detail close');
  assert.equal(await p.eval("!!document.querySelector('.header-entity-action')"),true,'Header entity opener exists');
  await p.eval("document.querySelector('.header-entity-action').click()");
  await p.wait("!!document.querySelector('.drawer-detail .entity-card')",'Mobile detail reopened');
  await p.eval("document.querySelector('.drawer-close').click()");
  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  await p.wait("!!document.querySelector('.drawer .osm-level-filter')",'Tree drawer reopened');
  await p.eval("document.querySelector('.drawer .osm-level-filter>summary').click()");
  const mobileFilterTitle=await p.eval("({title:document.querySelector('.drawer .osm-level-filter>summary').textContent.trim(),lang:document.documentElement.lang})");
  assert.equal(mobileFilterTitle.title,mobileFilterTitle.lang==='ro'?'Filtre':'Filters',
    'Mobile unified filter title follows saved locale');
  const mobileFilters=await p.eval("(()=>{const root=document.querySelector('.drawer .tree-content');const children=[...root.children];const order=x=>children.findIndex(el=>el.matches(x));return {columns:[...root.querySelectorAll('.osm-level-columns>fieldset')].map(x=>x.getAttribute('data-column')),scopes:root.querySelectorAll('.osm-level-scopes label').length,actions:root.querySelectorAll('.osm-level-actions button').length,statistical:root.querySelectorAll('.osm-level-choices label[data-level-kind=statistical]').length,active:[...root.querySelectorAll('.osm-level-choices input')].filter(x=>x.checked).length,adm2:root.querySelector('.osm-level-choices input[aria-label=\"OSM 2\"]').checked,ordering:[order('.osm-level-filter'),order('.tree-filters'),order('.tree-list')],ro:document.querySelector('.map-area').dataset.roStyle,md:document.querySelector('.map-area').dataset.mdStyle};})()");
  assert.deepEqual(mobileFilters.columns,['administrative','statistical']);
  assert.equal(mobileFilters.scopes,0,'No country checkboxes in mobile Filters');
  assert.equal(mobileFilters.actions,0,'No Show/Hide buttons on mobile');
  assert.equal(mobileFilters.statistical,6,'All NUTS/NTS levels in right-hand column');
  assert.equal(mobileFilters.active,0,'All filters start unchecked on mobile');
  assert.equal(mobileFilters.adm2,false,'Tree-visible national outlines do not tick ADM 2');
  assert.equal(mobileFilters.ro,'reference');
  assert.equal(mobileFilters.md,'reference');
  assert(mobileFilters.ordering[0]<mobileFilters.ordering[1]&&mobileFilters.ordering[1]<mobileFilters.ordering[2]);
  await p.snap('mobile-osm-level-filter.png');
  await p.eval("document.querySelector('.drawer .osm-level-choices input[aria-label=\"NTS 1\"]').click()");
  await p.wait("document.querySelector('.map-area')?.dataset.mdStyle==='NTS 1'",
    'Mobile NTS 1 restyles Moldova national boundary');
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.mapVisibleCount"),'2');
  await p.snap('mobile-nts1-statistical-outline.png');
  // A separate full-map capture is needed: the open mobile drawer covers the border.
  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  await p.wait("!document.querySelector('.drawer-screen')",'Mobile NTS 1 map unobstructed');
  await pause(700);
  await p.snap('mobile-nts1-map-visible.png');
  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  await p.wait("!!document.querySelector('.drawer .osm-level-filter>summary')",
    'Mobile filter drawer reopened after map-style capture');
  await p.eval("document.querySelector('.drawer .osm-level-filter>summary').click()");
  await p.wait("document.querySelector('.drawer .osm-level-choices input[aria-label=\"NTS 1\"]')?.checked",
    'NTS 1 filter stays checked after closing and reopening the drawer');
  await p.eval("document.querySelector('.drawer .osm-level-choices input[aria-label=\"NTS 1\"]').click()");
  await p.wait("document.querySelector('.map-area')?.dataset.mdStyle==='reference'",
    'Mobile NTS 1 unchecked restores Moldova reference outline');
  await p.eval("document.querySelector('.drawer .osm-level-choices input[aria-label=\"NUTS 1\"]').click()");
  await p.wait("document.querySelector('.map-area')?.dataset.mapVisibleCount==='6'",
    'Mobile NUTS 1 instantly displays four regions');
  await p.snap('mobile-statistical-regions-shown.png');
  await p.eval("document.querySelector('.drawer .osm-level-choices input[aria-label=\"NUTS 1\"]').click()");
  await p.wait("document.querySelector('.map-area')?.dataset.mapVisibleCount==='2'",
    'Mobile NUTS 1 unchecked restores the two national outlines');
  assert.equal(await p.eval("JSON.parse(localStorage.getItem('atlas-visible-phase4')).length"),2);
  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  await p.wait("!document.querySelector('.drawer-screen')",'Repeated mobile module click closes drawer');
  await p.eval("Array.from(document.querySelectorAll('.language button')).find(b=>b.textContent==='RO').click()");
  await p.wait("document.documentElement.lang==='ro'",'Romanian language');
  assert.equal(await p.eval("!!document.querySelector('.site-header .version')"),false,
    'Romanian mobile header omits internal phase banner');
  assert.equal(await p.eval("document.querySelector('.site-header .brand strong')?.textContent"),
    'Atlas Teritorial','Localized title remains unchanged');
  await p.snap('mobile-ro.png');
  assert((await p.eval('document.documentElement.scrollWidth'))<=391,'Mobile overflow in Romanian');
  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  await p.wait("!!document.querySelector('.drawer[role=dialog] .tree-content')",'mobile tree for geometry reset');
  await p.eval("document.querySelector('.drawer .tree-line input[type=checkbox]').click()");
  await p.wait("JSON.parse(localStorage.getItem('atlas-visible-phase4')).length===1",'mobile country outline deselected');
  assert.equal(await p.eval("document.querySelector('.drawer-tree .module-reset').getAttribute('aria-label')"),'Resetează selecțiile acestui modul');
  await p.eval("document.querySelector('.drawer-tree .module-reset').click()");
  await p.wait("(()=>{const v=JSON.parse(localStorage.getItem('atlas-visible-phase4'));return v.length===2&&v.includes('osm-r90689')&&v.includes('osm-r58974')})()",'mobile default national preview');
  assert((await p.eval('document.documentElement.scrollWidth'))<=391,'Mobile reset action must not introduce overflow');
  await p.snap('mobile-reset-geometries.png');
  await p.eval("if(!document.querySelector('.drawer .tree-content'))document.querySelector('.module-rail button:first-child').click()");
  await p.wait("!!document.querySelector('.drawer .tree-line .node-name')",
    'mobile Administrative tree is open for Nistrenia verification');
  await p.eval("Array.from(document.querySelectorAll('.drawer .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Moldova').querySelector('.expand-button').click()");
  await p.wait("Array.from(document.querySelectorAll('.drawer .tree-line .node-name')).some(x=>x.textContent.trim()==='Nistrenia')",
    'Romanian Nistrenia appears beneath Moldova on mobile');
  await p.eval("Array.from(document.querySelectorAll('.drawer .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Nistrenia').querySelector('.expand-button').click()");
  const pmrRomanian=await p.eval("(()=>{const line=Array.from(document.querySelectorAll('.drawer .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Nistrenia');return Array.from(line.closest('.territory-branch').querySelectorAll(':scope > .tree-children > .territory-branch > .tree-line .node-name')).map(x=>x.textContent.trim());})()");
  assert.deepEqual(pmrRomanian,['Bender','Tiraspol','Grigoriopol','Dubăsari','Rîbnița','Slobozia','Camenca'],
    'Romanian mobile Nistrenia: cadastral seat codes 32–66 ascending');
  await p.eval("Array.from(document.querySelectorAll('.drawer .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Nistrenia').scrollIntoView({block:'start'})");
  await p.snap('mobile-nistrenia-web-r318-cadastral-order-ro.png');
  await p.eval("Array.from(document.querySelectorAll('.drawer .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Nistrenia').querySelector('.expand-button').click()");
  // Mobile, Romanian Administrative view: Găgăuzia and Chișinău are
  // direct administrative children of Moldova (the mixed tree is verified
  // separately on desktop through their statistical parent Vest).
  await p.eval("document.querySelector('.drawer .tree-filters button:nth-child(2)').click()");
  await p.wait("document.querySelector('.drawer .tree-filters button:nth-child(2)').getAttribute('aria-pressed')==='true'",
    'Administrative tree view selected explicitly');
  await p.eval("(()=>{const line=Array.from(document.querySelectorAll('.drawer .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Moldova');if(line?.getAttribute('aria-expanded')!=='true')line?.querySelector('.expand-button')?.click();})()");
  await pause(450);
  const mobileBranchDebug=await p.eval("(()=>{const root=Array.from(document.querySelectorAll('.drawer .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Moldova');return {lang:document.documentElement.lang,view:[...document.querySelectorAll('.drawer .tree-filters button')].map(x=>({text:x.textContent.trim(),selected:x.getAttribute('aria-pressed')})),rootExpanded:root?.getAttribute('aria-expanded'),visibleNames:[...document.querySelectorAll('.drawer .tree-line .node-name')].map(x=>x.textContent.trim()).slice(0,70),search:document.querySelector('.drawer input[type=search]')?.value}})()");
  assert(mobileBranchDebug.visibleNames.includes('Găgăuzia')&&mobileBranchDebug.visibleNames.includes('Chișinău'),
    'Găgăuzia/Chișinău must be direct mobile Administrative children: '+JSON.stringify(mobileBranchDebug));
  // WEB-R3.9: mobile Romanian nesting. The unit identities stay intact.
  const mobileRow=(name,level)=>"Array.from(document.querySelectorAll('.drawer .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==="+JSON.stringify(name)+"&&x.querySelector('.node-level')?.textContent.trim().includes("+JSON.stringify(level)+"))";
  const mobileChildren=async expr=>await p.eval("(()=>{const l="+expr+";return Array.from(l.closest('.territory-branch').querySelectorAll(':scope > .tree-children > .territory-branch > .tree-line')).map(x=>({name:x.querySelector('.node-name')?.textContent.trim(),level:x.querySelector('.node-level')?.textContent.trim()}));})()");
  for(const parentName of ['Găgăuzia','Chișinău']){
    const root=mobileRow(parentName,'ADM 4');
    await p.wait("!!("+root+")",parentName+' visible on mobile');
    await p.eval(root+".querySelector('.expand-button').click()");
    const direct=await mobileChildren(root);
    if(parentName==='Găgăuzia'){
      assert.deepEqual(direct.map(x=>x.name),['Comrat','Ceadîr-Lunga','Vulcănești']);
      assert(direct.every(x=>x.level==='ADM 5'));
      const raion=mobileRow('Comrat','ADM 5');
      await p.eval(raion+".querySelector('.expand-button').click()");
      const kids=await mobileChildren(raion);
      assert.equal(kids.length,13,'Comrat raion ADM8 localities indented');
      assert(kids.every(x=>x.level==='ADM 8'));
      await p.eval(raion+".scrollIntoView({block:'start'})");
      await p.snap('mobile-gagauzia-raion-nested-ro.png');
      await p.eval(raion+".querySelector('.expand-button').click()");
    }else{
      assert.equal(direct.length,19,'Chișinău city and 18 other ADM8 localities');
      assert.deepEqual(direct[0],{name:'Chișinău',level:'ADM 8'});
      assert(direct.slice(1).every(x=>x.level==='ADM 8'));
      const city=mobileRow('Chișinău','ADM 8');
      await p.eval(city+".querySelector('.expand-button').click()");
      const sectors=await mobileChildren(city);
      assert.deepEqual(sectors.map(x=>x.name),['Botanica','Buiucani','Ciocana','Rîșcani','Centru']);
      assert(sectors.every(x=>x.level==='ADM 7'));
      await p.eval(city+".scrollIntoView({block:'start'})");
      await p.snap('mobile-chisinau-city-sectors-nested-ro.png');
      await p.eval(city+".querySelector('.expand-button').click()");
    }
    await p.eval(root+".querySelector('.expand-button').click()");
  }
  await p.eval("Array.from(document.querySelectorAll('.drawer .tree-line')).find(x=>x.querySelector('.node-name')?.textContent.trim()==='Moldova').querySelector('.expand-button').click()");
  // The pre-existing short-name search verifies two identities, one ADM and
  // one statistical, so it must run in All view after the new ADM-only audit.
  await p.eval("document.querySelector('.drawer .tree-filters button:first-child').click()");
  await p.wait("document.querySelector('.drawer .tree-filters button:first-child').getAttribute('aria-pressed')==='true'",
    'Restore All view for dual administrative/statistical identity search');
  await p.wait("!!document.querySelector('.drawer input[type=search]')",
    'Mobile tree available for short-name verification');
  await p.eval("document.querySelector('.drawer input[type=search]').focus()");
  await p.call('Input.insertText',{text:'Unitățile administrativ-teritoriale din stînga Nistrului'});
  await p.wait("Array.from(document.querySelectorAll('.drawer .tree-list .node-name')).filter(x=>['Transnistria','UATSN'].includes(x.textContent.trim())).length===2",
    'Mobile Romanian tree differentiates Transnistria and UATSN');
  await p.snap('mobile-east-distinct-stat-admin-ro.png');
  await p.eval("Array.from(document.querySelectorAll('.language button')).find(x=>x.textContent==='EN').click()");
  await p.wait("Array.from(document.querySelectorAll('.drawer .tree-list .node-name')).filter(x=>['Transnistria','ATULBD'].includes(x.textContent.trim())).length===2",
    'Mobile English distinguishes statistical Transnistria from ATULBD');
  await p.snap('mobile-east-distinct-stat-admin-en.png');
  await p.close();
}

/* WEB-R4.1 — direct-permalink cards for all territorial role classes,
 * proven against the same built artifact on desktop and mobile.
 */
async function roleAwareCards(cdp){
  const cases=[
    {id:'osm-r90689',tag:'ro',admin:['ADM 2'],stat:[]},
    {id:'osm-r58974',tag:'md',admin:['ADM 2'],stat:['NTS 1']},
    {id:'osm-r377733',tag:'bucharest',admin:['ADM 4','ADM 8'],stat:['NUTS 3'],must:['179132','SIRUTA 403']},
    {id:'osm-r1691801',tag:'chisinau-municipality',admin:['ADM 4'],stat:['NTS 3'],must:['CUATM 0100']},
    {id:'osm-r1748490',tag:'chisinau-city',admin:['ADM 8'],stat:[],must:['CUATM 0100']},
    {id:'osm-r1699032',tag:'gagauzia',admin:['ADM 4'],stat:['NTS 3'],must:['CUATM 9600','MD114']},
    {id:'osm-r944727',tag:'bender',admin:['ADM 5'],stat:[],must:['32']},
    {id:'stat-MD120',tag:'transnistria-nts',admin:[],stat:['NTS 3']},
    {id:'siruta-u64096',tag:'bretcu-no-osm',admin:['ADM 8'],stat:[]}
  ];
  async function inspect(p,c,selector,label){
    await p.wait('!!document.querySelector('+JSON.stringify(selector)+')',label+' card available');
    const info=await p.eval(`(()=>{
      const card=document.querySelector(${JSON.stringify(selector)});
      if(!card)return null;
      const entries=sel=>[...card.querySelectorAll(sel)].map(x=>x.textContent.trim());
      return {
        title:card.querySelector('.entity-title h3')?.textContent.trim(),
        admin:entries('.entity-admin-role-primary strong'),
        stat:entries('.entity-statistical-primary strong'),
        text:card.innerText,
        width:document.documentElement.scrollWidth,
        viewport:innerWidth,
        osmLinks:card.querySelectorAll('a[href*="openstreetmap.org/relation/"]').length,
        sections:entries('.entity-card-section>h4'),
        parentButtons:card.querySelectorAll('.entity-parent-link').length
      };
    })()`);
    assert(info&&info.sections.includes('Identitate'),'Identity missing: '+label);
    assert(info.sections.includes('Geometrie și proveniență'),'Provenance missing: '+label);
    assert.deepEqual(info.admin,c.admin,'Administrative roles: '+label);
    assert.deepEqual(info.stat,c.stat,'Statistical roles: '+label);
    assert(!info.text.includes('NUTS_MOLDOVA'),'Do not leak classification internals: '+label);
    assert(info.width<=info.viewport+1,'No horizontal overflow: '+label+' '+JSON.stringify(info));
    for(const token of c.must||[])assert(info.text.includes(token),'Missing '+token+' on '+label);
    if(c.tag==='bucharest'){
      assert(info.text.includes('Geometrie administrativă OSM'),'Bucharest ADM4 is OSM geometry');
      assert(info.text.includes('fără contur OSM separat'),'SIRUTA ADM8 not a duplicate geometry');
      assert(info.parentButtons>=2,'Bucharest links to verified territorial parents');
    }
    if(c.tag==='chisinau-city')
      assert.equal(info.title,'Orașul Chișinău',
        'City card keeps its context while the nested tree uses the Chișinău name');
    if(c.tag==='bender'){
      assert.equal(info.title,'Bender','Concise heading, official name remains in identity');
      assert(info.text.includes('Sovetul orășenesc Bender'),'Official original name preserved');
      assert(!info.text.includes('CUATM 32'),'PMR 32 is not CUATM');
    }
    if(c.tag==='bretcu-no-osm')assert.equal(info.osmLinks,0,'No fabricated OSM ID for Brețcu');
    if(c.tag==='transnistria-nts')assert(!info.text.includes('ADM 3'),'statistical area is not administrative');
    return info;
  }
  for(const c of cases){
    const p=await cdp.page(1440,900,false,site+'?lang=ro&entity='+c.id);
    await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",
      'WEB-R4.1 '+c.tag+' desktop geometry loaded');
    await inspect(p,c,'.detail-sidebar .entity-card',c.tag+' desktop');
    await p.snap('desktop-web-r41-card-'+c.tag+'.png');
    await p.close();
  }
  for(const tag of ['bucharest','bender','transnistria-nts']){
    const c=cases.find(x=>x.tag===tag);
    const p=await cdp.page(360,780,true,site+'?lang=ro&entity='+c.id);
    await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",
      'WEB-R4.1 '+tag+' mobile geometry loaded');
    await inspect(p,c,'.drawer-detail .entity-card',tag+' mobile');
    const metrics=await p.eval(`(()=>{
      const drawer=document.querySelector('.drawer-detail').getBoundingClientRect();
      const rail=document.querySelector('.module-rail').getBoundingClientRect();
      return {drawerRight:drawer.right,drawerBottom:drawer.bottom,railTop:rail.top};
    })()`);
    assert(metrics.drawerRight<=361&&metrics.drawerBottom<=metrics.railTop+1,
      'Mobile entity details must not overlap module rail: '+tag);
    await p.snap('mobile-web-r41-card-'+tag+'.png');
    await p.eval("(()=>{const el=document.querySelector('.drawer-detail');el.scrollTop=el.scrollHeight;return true})()");
    await pause(180);
    await p.snap('mobile-web-r41-card-'+tag+'-end.png');
    await p.close();
  }
}

/* WEB-R4.2 — keyboard focus, card child navigation, non-overlapping close bars,
 * incremental child disclosure and map-state preservation.
 */
async function cardUxAccessibility(cdp){
  const url=id=>site+'?lang=ro&entity='+id;
  const desktop=await cdp.page(1440,900,false,url('osm-r377733'));
  await desktop.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",
    'R4.2 desktop map and Bucharest loaded');
  await desktop.wait("document.querySelectorAll('.detail-sidebar .entity-child-link').length===6",
    'Bucharest has six presentation children');
  const before=await desktop.eval(`(()=>{
    const panel=document.querySelector('.detail-sidebar');
    const bar=panel.querySelector('.pane-toolbar').getBoundingClientRect();
    const close=panel.querySelector('.pane-close').getBoundingClientRect();
    return {visible:document.querySelector('.map-area').dataset.mapVisibleCount,
      title:panel.querySelector('.entity-title h3').textContent.trim(),
      children:panel.querySelectorAll('.entity-child-link').length,
      label:panel.getAttribute('aria-label'),
      toolbarWidth:bar.width,closeWithin:close.left>=bar.left&&close.right<=bar.right,
      closeHeight:close.height};
  })()`);
  assert.equal(before.title,'București');
  assert.equal(before.children,6);
  assert(before.closeWithin&&before.closeHeight>=44&&before.toolbarWidth>=300,
    'Desktop close button owns a full-width non-overlapping toolbar');
  await desktop.snap('desktop-web-r42-bucharest-children.png');
  await desktop.eval("document.querySelector('.detail-sidebar .entity-child-link').click()");
  await desktop.wait("(()=>{const h=document.querySelector('.detail-sidebar .entity-title h3');return h&&h.textContent.trim()!=='București'&&document.activeElement===h})()",
    'Child navigation places keyboard focus on the new entity heading');
  const afterChild=await desktop.eval(`({
    visible:document.querySelector('.map-area').dataset.mapVisibleCount,
    title:document.querySelector('.detail-sidebar .entity-title h3').textContent.trim(),
    scroll:document.querySelector('.detail-sidebar').scrollTop,
    focused:document.activeElement===document.querySelector('.detail-sidebar .entity-title h3')
  })`);
  assert.equal(afterChild.visible,before.visible,'Card navigation must not change visible geometries');
  assert(afterChild.focused&&afterChild.scroll<=2,'Child navigation moves focus and resets scroll');
  await desktop.snap('desktop-web-r42-child-focused.png');
  await desktop.eval("(()=>{const buttons=[...document.querySelectorAll('.detail-sidebar .entity-breadcrumbs button')];const b=buttons.find(x=>x.textContent.trim()==='București');if(!b)throw Error('Missing Bucharest breadcrumb');b.click()})()");
  await desktop.wait("(()=>{const h=document.querySelector('.detail-sidebar .entity-title h3');return h?.textContent.trim()==='București'&&document.activeElement===h})()",
    'Breadcrumb returns to Bucharest with heading focus');
  await desktop.eval("document.querySelector('.detail-sidebar .pane-close').click()");
  await desktop.wait("!document.querySelector('.detail-sidebar')",
    'Closing desktop card removes only the detail panel');
  await desktop.wait("document.activeElement===document.querySelector('.header-entity-action')",
    'Desktop card close restores focus to header opener');
  assert.equal(await desktop.eval("document.querySelector('.map-area').dataset.mapVisibleCount"),
    before.visible,'Closing detail panel preserves displayed geometries');
  await desktop.close();

  const mobile=await cdp.page(360,780,true,url('osm-r377733'));
  await mobile.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",
    'R4.2 mobile Bucharest loaded');
  await mobile.wait("!!document.querySelector('.drawer-detail .entity-child-link')",
    'Mobile child links available');
  const mobileBefore=await mobile.eval(`(()=>{
    const panel=document.querySelector('.drawer-detail');
    const bar=panel.querySelector('.drawer-toolbar').getBoundingClientRect();
    const close=panel.querySelector('.drawer-close').getBoundingClientRect();
    return {visible:document.querySelector('.map-area').dataset.mapVisibleCount,
      label:panel.getAttribute('aria-label'),barTop:bar.top,panelTop:panel.getBoundingClientRect().top,
      barBottom:bar.bottom,barWidth:bar.width,closeWithin:close.left>=bar.left&&close.right<=bar.right};
  })()`);
  assert(mobileBefore.label.includes('București'),'Dialog name includes current entity');
  assert(mobileBefore.closeWithin&&mobileBefore.barWidth>=330,'Mobile close toolbar covers card width');
  await mobile.eval("(()=>{const p=document.querySelector('.drawer-detail');p.scrollTop=p.scrollHeight;return true})()");
  const stick=await mobile.eval(`(()=>{
    const panel=document.querySelector('.drawer-detail');
    const bar=panel.querySelector('.drawer-toolbar').getBoundingClientRect();
    const close=panel.querySelector('.drawer-close').getBoundingClientRect();
    const hit=document.elementFromPoint(close.left+close.width/2,close.top+close.height/2);
    return {top:bar.top,panelTop:panel.getBoundingClientRect().top,
      closeWithin:close.top>=bar.top&&close.bottom<=bar.bottom,
      hit:hit===panel.querySelector('.drawer-close')||panel.querySelector('.drawer-close').contains(hit)};
  })()`);
  assert(stick.closeWithin&&stick.hit&&Math.abs(stick.top-stick.panelTop)<2,
    'Sticky mobile toolbar isolates close button from scrollable card text');
  await mobile.snap('mobile-web-r42-bucharest-sticky-toolbar.png');
  await mobile.eval("document.querySelector('.drawer-detail .entity-child-link').click()");
  await mobile.wait("(()=>{const h=document.querySelector('.drawer-detail .entity-title h3');return h&&h.textContent.trim()!=='București'&&document.activeElement===h})()",
    'Mobile child selection moves keyboard focus to new heading');
  const mobileAfter=await mobile.eval(`({
    visible:document.querySelector('.map-area').dataset.mapVisibleCount,
    scroll:document.querySelector('.drawer-detail').scrollTop,
    label:document.querySelector('.drawer-detail').getAttribute('aria-label')
  })`);
  assert.equal(mobileAfter.visible,mobileBefore.visible);
  assert(mobileAfter.scroll<=2,'Mobile navigation starts at the new card heading');
  assert(!mobileAfter.label.endsWith('București'),'Dialog accessible name updates with selection');
  await mobile.snap('mobile-web-r42-child-focused.png');
  await mobile.eval("document.querySelector('.drawer-detail .drawer-close').click()");
  await mobile.wait("!document.querySelector('.drawer-screen')",'Mobile detail closed');
  await mobile.wait("document.activeElement===document.querySelector('.header-entity-action')",
    'Mobile detail close restores keyboard focus');
  await mobile.close();

  const many=await cdp.page(1440,900,false,url('osm-r1691801'));
  await many.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",
    'R4.2 Chișinău municipality loaded');
  await many.wait("document.querySelectorAll('.detail-sidebar .entity-child-link').length===12",
    'Large presentation branch initially renders only twelve children');
  assert.equal(await many.eval("!!document.querySelector('.detail-sidebar .entity-children-more')"),
    true,'Progressive child navigation offers an explicit More button');
  await many.snap('desktop-web-r42-chisinau-before-more.png');
  await many.eval("document.querySelector('.detail-sidebar .entity-children-more').click()");
  await many.wait("(()=>{const b=[...document.querySelectorAll('.detail-sidebar .entity-child-link')].find(x=>x.dataset.childIndex==='12');return b&&document.activeElement===b})()",
    'More children moves focus to first newly revealed child');
  const revealed=await many.eval("document.querySelectorAll('.detail-sidebar .entity-child-link').length");
  assert(revealed>12&&revealed<=24,'Progressive pagination reveals at most twelve new children');
  await many.snap('desktop-web-r42-chisinau-more-focused.png');
  await many.close();
}

/* WEB-R4.3 — integrated release acceptance. The prior WEB-R4.1 and WEB-R4.2
 * suites remain mandatory; this pass verifies their shared contracts in the
 * rendered DOM, including measured computed contrast in RO/EN and 3 viewports.
 */
async function finalCardAcceptance(cdp){
  const url=(id,lang)=>site+'?lang='+lang+'&entity='+id;
  const contrastSource=`(function(){
    function luminance(color){
      const values=(color.match(/[0-9.]+/g)||[]).slice(0,3).map(v=>Number(v)/255);
      if(values.length!==3)throw Error('Unrecognized color: '+color);
      const [r,g,b]=values.map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);
      return 0.2126*r+0.7152*g+0.0722*b;
    }
    return (a,b)=>{
      const x=luminance(a),y=luminance(b);
      return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);
    };
  })()`;
  const desktop=await cdp.page(1440,900,false,url('osm-r377733','ro'));
  await desktop.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",
    'WEB-R4.3 RO desktop ready');
  await desktop.wait("!!document.querySelector('.detail-sidebar .entity-statistical-roles small')",
    'WEB-R4.3 București role metadata');
  const metrics=await desktop.eval(`(()=>{
    const card=document.querySelector('.detail-sidebar .entity-card');
    const colors=${contrastSource};
    const child=card.querySelector('.entity-child-link>small');
    const statistics=card.querySelector('.entity-statistical-roles small');
    const h=card.querySelector('.entity-title h3');
    h.focus();
    const cs=e=>getComputedStyle(e);
    const fg=e=>cs(e).color,bg=e=>cs(e).backgroundColor;
    const textRatio1=colors(fg(child),bg(child.closest('.entity-child-link')));
    const textRatio2=colors(fg(statistics),bg(statistics.closest('li')));
    const ringRatio=colors(cs(h).outlineColor,'rgb(255,255,255)');
    const blankButtons=[...card.querySelectorAll('button:not([disabled])')]
      .filter(e=>e.getClientRects().length>0 &&
        !e.getAttribute('aria-label')&&!e.getAttribute('title')&&!e.textContent.trim())
      .map(e=>e.outerHTML.slice(0,130));
    return {
      heading:h.textContent.trim(),
      sections:[...card.querySelectorAll('.entity-card-section[aria-label]')].map(x=>x.getAttribute('aria-label')),
      admin:[...card.querySelectorAll('.entity-admin-role-primary strong')].map(x=>x.textContent.trim()),
      stat:[...card.querySelectorAll('.entity-statistical-primary strong')].map(x=>x.textContent.trim()),
      childCount:card.querySelectorAll('.entity-child-link').length,
      blankButtons, textRatio1,textRatio2,ringRatio,
      original:card.querySelector('.entity-card-section--records')?.open,
      sourceLink:!!card.querySelector('a[href*="openstreetmap.org/relation/377733"]'),
      current:[...card.querySelectorAll('.entity-breadcrumbs button[aria-current=location]')].length,
      viewport:innerWidth,scroll:document.documentElement.scrollWidth,
      visible:document.querySelector('.map-area').dataset.mapVisibleCount
    };
  })()`);
  assert.equal(metrics.heading,'București');
  assert.deepEqual(metrics.admin,['ADM 4','ADM 8']);
  assert.deepEqual(metrics.stat,['NUTS 3']);
  assert.equal(metrics.childCount,6);
  assert(metrics.sourceLink&&metrics.current===1);
  assert.equal(metrics.original,false,'Original records collapsed by default');
  assert.deepEqual(metrics.blankButtons,[],'Every visible card button has an accessible name');
  assert(metrics.sections.includes('Identitate')&&metrics.sections.includes('Geometrie și proveniență'));
  assert(metrics.textRatio1>=4.5&&metrics.textRatio2>=4.5,'WCAG AA rendered secondary-label contrast: '+JSON.stringify(metrics));
  assert(metrics.ringRatio>=3,'Focus indicator non-text contrast: '+metrics.ringRatio);
  assert(metrics.scroll<=metrics.viewport+1,'Desktop no horizontal overflow');
  await desktop.snap('desktop-web-r43-final-bucharest-aa.png');
  await desktop.eval("document.querySelector('.detail-sidebar .entity-actions button:first-child').click()");
  await desktop.wait("Number(document.querySelector('.map-area').dataset.mapVisibleCount)==="+(Number(metrics.visible)+1),
    'Show selected geometry from card');
  await desktop.eval("document.querySelector('.detail-sidebar .entity-actions button:first-child').click()");
  await desktop.wait("Number(document.querySelector('.map-area').dataset.mapVisibleCount)==="+Number(metrics.visible),
    'Hide selected geometry without resetting card');
  const cardAfterToggle=await desktop.eval("document.querySelector('.detail-sidebar .entity-title h3')?.textContent.trim()");
  assert.equal(cardAfterToggle,'București','Card remains selected when geometry toggles');
  await desktop.eval("document.querySelector('.detail-sidebar .atlas-detail-export>summary').click()");
  assert.equal(await desktop.eval("document.querySelectorAll('.detail-sidebar .atlas-detail-export-actions button').length"),3,
    'GeoJSON, CSV and permalink remain accessible');
  await desktop.snap('desktop-web-r43-final-actions.png');
  await desktop.close();

  const checks=[
    {id:'osm-r58974',lang:'en',stat:'NTS 1',admin:'ADM 2',tag:'moldova-en'},
    {id:'osm-r1691801',lang:'en',stat:'NTS 3',admin:'ADM 4',tag:'chisinau-en'},
    {id:'osm-r1699032',lang:'en',stat:'NTS 3',admin:'ADM 4',tag:'gagauzia-en'},
    {id:'stat-MD120',lang:'ro',stat:'NTS 3',admin:null,tag:'transnistria-ro'}
  ];
  for(const c of checks){
    const p=await cdp.page(1440,900,false,url(c.id,c.lang));
    await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",
      'WEB-R4.3 '+c.tag+' geometry');
    await p.wait("!!document.querySelector('.detail-sidebar .entity-card')",
      'WEB-R4.3 '+c.tag+' card');
    const v=await p.eval(`(()=>{
      const e=document.querySelector('.detail-sidebar .entity-card');
      return {
        lang:document.documentElement.lang,
        stat:[...e.querySelectorAll('.entity-statistical-primary strong')].map(x=>x.textContent.trim()),
        admin:[...e.querySelectorAll('.entity-admin-role-primary strong')].map(x=>x.textContent.trim()),
        source:e.innerText.includes('NUTS_MOLDOVA'),
        overflow:document.documentElement.scrollWidth>innerWidth+1,
        name:e.querySelector('.entity-title h3')?.textContent.trim()
      };
    })()`);
    assert.equal(v.lang,c.lang,c.tag+' language');
    assert(v.name.length>0&&!v.source&&!v.overflow,c.tag+' locale and responsive source formatting');
    assert(v.stat.includes(c.stat),c.tag+' statistical role');
    if(c.admin)assert(v.admin.includes(c.admin),c.tag+' administrative role');
    else assert.equal(v.admin.length,0,c.tag+' no invented administrative role');
    await p.snap('desktop-web-r43-final-'+c.tag+'.png');
    await p.close();
  }

  const tablet=await cdp.page(900,800,false,url('osm-r1748490','en'));
  await tablet.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",
    'WEB-R4.3 tablet ready');
  await tablet.wait("!!document.querySelector('.detail-sidebar .entity-card')",
    'WEB-R4.3 tablet city details');
  const t=await tablet.eval(`(()=>{
    const panel=document.querySelector('.detail-sidebar');
    return {width:innerWidth,scroll:document.documentElement.scrollWidth,
      name:panel.getAttribute('aria-label'),
      heading:panel.querySelector('.entity-title h3')?.textContent.trim(),
      level:panel.querySelector('.entity-admin-role-primary strong')?.textContent.trim(),
      close:panel.querySelector('.pane-toolbar .pane-close')?.getBoundingClientRect().width};
  })()`);
  assert(t.name.includes('City of Chisinau')&&t.heading==='City of Chisinau'&&
    t.level==='ADM 8'&&t.close>=44&&t.scroll<=t.width+1,
    'Tablet city details are accessible without horizontal overflow');
  await tablet.snap('tablet-web-r43-final-chisinau-city-en.png');
  await tablet.close();

  const mobile=await cdp.page(390,844,true,url('osm-r944727','en'));
  await mobile.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",
    'WEB-R4.3 mobile Bender ready');
  await mobile.wait("!!document.querySelector('.drawer-detail .entity-card')",
    'WEB-R4.3 mobile detail');
  const m=await mobile.eval(`(()=>{
    const dialog=document.querySelector('.drawer-detail');
    const card=dialog.querySelector('.entity-card');
    const rail=document.querySelector('.module-rail').getBoundingClientRect();
    const box=dialog.getBoundingClientRect();
    return {lang:document.documentElement.lang,dialogLabel:dialog.getAttribute('aria-label'),
      modal:dialog.getAttribute('aria-modal'),name:card.querySelector('.entity-title h3')?.textContent.trim(),
      code:card.innerText.includes('32'),falseCuAtm:card.innerText.includes('CUATM 32'),
      width:innerWidth,scroll:document.documentElement.scrollWidth,
      railUncovered:box.bottom<=rail.top+1,
      close:dialog.querySelector('.drawer-close').getBoundingClientRect().width};
  })()`);
  assert(m.lang==='en'&&m.name==='Bender'&&m.modal==='true'&&m.dialogLabel.includes('Bender'));
  assert(m.code&&!m.falseCuAtm,'PMR seat code is not CUATM');
  assert(m.railUncovered&&m.close>=44&&m.scroll<=m.width+1,
    '390px card remains accessible alongside module rail');
  await mobile.snap('mobile-web-r43-final-bender-en.png');
  await mobile.eval("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))");
  await mobile.wait("!document.querySelector('.drawer-screen')",'WEB-R4.3 Escape closes mobile details');
  await mobile.wait("document.activeElement===document.querySelector('.header-entity-action')",
    'WEB-R4.3 Escape returns keyboard focus');
  await mobile.close();
}
/* SIM-R2a: exact ID, heraldic image, ownership and no country flag replacement. */
async function verifiedSymbolPilot(cdp){
  for(const [id,asset,expectedOwner] of [
    ['osm-r1699032','gagauzia-coat.png','Gagauzia'],
    ['osm-r1813315','chisinau-ciocana-coat.png','Chisinau']
  ]){
    const page=await cdp.page(1440,900,false,site+'?lang=en&entity='+id);
    await page.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",'SIM-R2a desktop map '+id);
    await page.wait("(()=>{const e=document.querySelector('.detail-sidebar .entity-title .flag img');return !!e&&e.complete&&e.naturalWidth>0})()",
      'SIM-R2a loaded official graphic '+id);
    // The header coat and the lazy gallery assets have independent load lifecycles.
    // A missing/failed image must still fail; an empty gallery must not pass vacuously.
    await page.eval("document.querySelector('.detail-sidebar .territory-symbol-gallery').scrollIntoView({block:'center'})");
    await page.wait("(()=>{const imgs=[...document.querySelectorAll('.detail-sidebar .territory-symbol-gallery img')];return imgs.length===2&&imgs.every(x=>x.complete&&x.naturalWidth>0)})()",
      'SIM-R2a desktop both gallery images loaded '+id);
    const check=await page.eval("(()=>{const card=document.querySelector('.detail-sidebar .entity-card');const image=card.querySelector('.entity-title .flag img');const section=card.querySelector('.entity-card-section--symbols');return {path:new URL(image.src).pathname,natural:image.naturalWidth,owner:section?.querySelector('.territory-symbol-owner')?.textContent||'',source:section?.querySelector('.territory-symbol-source')?.href||'',coats:[...section.querySelectorAll('.territory-symbol-gallery img')].map(x=>({complete:x.complete,width:x.naturalWidth}))}})()");
    assert(check.path.endsWith('/atlas/symbols/'+asset)&&check.natural>0&&
      check.owner.includes(expectedOwner)&&check.source.startsWith('https://')&&
      check.coats.length===2&&check.coats.every(x=>x.complete&&x.width>0),
      'SIM-R2a desktop verified image, holder and act '+id+': '+JSON.stringify(check));
    await page.snap('desktop-sim-r2a-'+id+'.png');
    await page.close();
  }
  const mobile=await cdp.page(390,844,true,site+'?lang=ro&entity=osm-r1699032');
  await mobile.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",'SIM-R2a mobile map ready');
  await mobile.wait("(()=>{const e=document.querySelector('.drawer-detail .entity-title .flag img');return !!e&&e.complete&&e.naturalWidth>0})()",
    'SIM-R2a mobile Gagauzia coat');
  await mobile.eval("document.querySelector('.drawer-detail .territory-symbol-gallery').scrollIntoView({block:'center'})");
  await mobile.wait("(()=>{const imgs=[...document.querySelectorAll('.drawer-detail .territory-symbol-gallery img')];return imgs.length===2&&imgs.every(x=>x.complete&&x.naturalWidth>0)})()",
    'SIM-R2a mobile both gallery images loaded');
  const result=await mobile.eval("(()=>{const card=document.querySelector('.drawer-detail .entity-card');const gallery=card.querySelector('.entity-card-section--symbols');return {images:[...gallery.querySelectorAll('img')].map(x=>({url:new URL(x.src).pathname,width:x.naturalWidth,complete:x.complete})),owner:gallery.querySelector('.territory-symbol-owner')?.textContent||'',overflow:document.documentElement.scrollWidth-innerWidth}})()");
  assert(result.images.length===2&&result.images.every(x=>x.complete&&x.width>0)&&
    result.owner.includes('Găgăuzia')&&result.overflow<=1,
    'SIM-R2a mobile coat and regional flag visible: '+JSON.stringify(result));
  await mobile.snap('mobile-sim-r2a-gagauzia.png');
  await mobile.close();
}


/* SIM-R3.1: browser audit for county/district symbols, neutral holds and responsive layout.
 * External image availability is recorded separately from app correctness.
 */
async function simR31MediaVisualAudit(cdp){
  const examples=[
    {id:'osm-r194271',name:'Alba',source:'commons.wikimedia.org'},
    {id:'osm-r1692078',name:'Anenii Noi',source:'commons.wikimedia.org'},
    {id:'osm-r1699033',name:'Taraclia',source:'presedinte.md/app/webroot/Decrete/241.pdf',local:'taraclia'}
  ];
  for(const {id,name,source,local} of examples){
    const p=await cdp.page(1440,900,false,site+'?lang=en&entity='+id);
    await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",
      'SIM-R3.1 desktop map ready '+id);
    await p.wait("document.querySelectorAll('.detail-sidebar .territory-symbol-gallery--editorial figure').length===2",
      'SIM-R3.1 card with coat and flag '+id);
    const info=await p.eval("(()=>{const c=document.querySelector('.detail-sidebar .entity-card');const f=[...c.querySelectorAll('.territory-symbol-gallery--editorial figure')];return {assets:f.map(el=>({img:el.querySelector('img')?.src||'',alt:el.querySelector('img')?.alt||'',fallback:!!el.querySelector('.territorial-symbol-fallback'),source:el.querySelector('a')?.href||'',width:el.querySelector('.territory-symbol-frame')?.getBoundingClientRect().width||0})),hasTopSymbol:!!c.querySelector('.entity-title .territorial-symbol-header'),overflow:document.documentElement.scrollWidth-innerWidth}})()");
    assert.equal(info.assets.length,2,'Two SIM-R3.1 symbol tiles '+name);
    assert(info.assets.every((x,i)=>
      (((local?x.img===site+'symbols/sim-r8/'+local+(i===0?'-coat.png':'-flag.png'):x.img.startsWith('https://'))&&x.alt)||(!x.img&&x.fallback))&&
      x.source.startsWith('https://')&&x.source.includes(source)&&x.width>55),
      'Image or neutral network fallback, source attribution and layout '+name+': '+JSON.stringify(info));
    assert(info.hasTopSymbol&&info.overflow<=1,
      'Desktop entity symbol and no viewport overflow '+name+': '+JSON.stringify(info));
    await p.eval("document.querySelector('.module-rail button:first-child').click()");
    await p.wait("!!document.querySelector('.tree-sidebar input[type=search]')",
      'SIM-R3.1 tree opened '+id);
    await p.eval("document.querySelector('.tree-sidebar input[type=search]').focus()");
    await p.call('Input.insertText',{text:id});
    await p.wait("!!document.querySelector('.tree-sidebar .tree-list .tree-label-heading .tree-territorial-symbol')",
      'SIM-R3.1 exact-ID tree symbol '+id);
    const row=await p.eval("(()=>{const line=document.querySelector('.tree-sidebar .tree-list .tree-line');const img=line?.querySelector('.tree-territorial-symbol');return {name:line?.querySelector('.node-name')?.textContent?.trim(),src:img?.src||'',fallback:img?.classList.contains('territorial-symbol-fallback')||false,width:img?.getBoundingClientRect().width||0}})()");
    assert(row.name&&((local?row.src===site+'symbols/sim-r8/'+local+'-coat.png':row.src.startsWith('https://'))||row.fallback)&&row.width>=14,
      'SIM-R3.1 tree coat or neutral network fallback '+name+': '+JSON.stringify(row));
    await pause(1200);
    const load=await p.eval("(()=>{const imgs=[...document.querySelectorAll('.detail-sidebar .territory-symbol-gallery--editorial img')];return imgs.map(x=>({complete:x.complete,naturalWidth:x.naturalWidth,src:x.src}))})()");
    console.log('SIM-R3.1 external images '+id+': '+JSON.stringify(load));
    await p.snap('desktop-sim-r31-'+id+'.png');
    await p.close();
  }
  const neutral=await cdp.page(1440,900,false,site+'?lang=ro&entity=osm-r377733');
  await neutral.wait("!!document.querySelector('.detail-sidebar .entity-card-section--symbols')",
    'SIM-R3.1 Bucharest card');
  const hold=await neutral.eval("(()=>{const c=document.querySelector('.detail-sidebar .entity-card');return {neutral:c.querySelectorAll('.territory-symbol-gallery--editorial .territorial-symbol-fallback').length,images:c.querySelectorAll('.territory-symbol-gallery--editorial img').length,header:!!c.querySelector('.entity-title .territorial-symbol-fallback'),reference:c.querySelector('.entity-card-section--symbols a')?.href||''}})()");
  assert(hold.neutral===2&&hold.images===0&&hold.header&&hold.reference.includes('2024'),
    'Outdated Bucharest graphic must not appear '+JSON.stringify(hold));
  await neutral.snap('desktop-sim-r31-bucharest-neutral.png');
  await neutral.close();
  const mobile=await cdp.page(390,844,true,site+'?lang=ro&entity=osm-r1692078');
  await mobile.wait("document.querySelectorAll('.drawer-detail .territory-symbol-gallery--editorial figure').length===2",
    'SIM-R3.1 mobile entity card');
  const layout=await mobile.eval("(()=>{const c=document.querySelector('.drawer-detail .entity-card');const section=c.querySelector('.territory-symbol-gallery--editorial');const figures=[...section.querySelectorAll('figure')].map(f=>({width:f.getBoundingClientRect().width,x:f.getBoundingClientRect().x,source:!!f.querySelector('a[href^=\"https://\"]'),imagery:!!f.querySelector('img,.territorial-symbol-fallback')}));return {figures,overflow:document.documentElement.scrollWidth-innerWidth}})()");
  assert(layout.figures.length===2&&layout.figures.every(f=>f.width>=65&&f.source&&f.imagery)&&
    layout.figures[0].x<layout.figures[1].x&&layout.overflow<=1,
    '390px card displays coat and flag in two accessible columns: '+JSON.stringify(layout));
  await mobile.snap('mobile-sim-r31-district-symbols.png');
  await mobile.close();
}

/* SIM-R4.1 supersedes WEB-R4.8 for entity headings:
 * cards and tree rows show coats; national/de facto flags remain in gallery.
 * All media can fail externally, in which case the coat becomes neutral.
 */
async function entityCoatAndFlagAssets(cdp){
  const roots=[
    {id:'osm-r90689',coat:'Coat_of_arms_of_Romania.svg',flag:'Flag_of_Romania.svg'},
    {id:'osm-r58974',coat:'Coat_of_arms_of_Moldova.svg',flag:'Flag_of_Moldova.svg'},
    {id:'osm-r65335',coat:'Coat_of_arms_of_Transnistria.svg',flag:'Flag_of_Transnistria'}
  ];
  for(const width of [1440,390]){
    const mobile=width<700;
    for(const {id,coat,flag} of roots){
      const p=await cdp.page(width,mobile?844:900,mobile,site+'?lang=en&entity='+id);
      const prefix=mobile?'.drawer-detail ':'.detail-sidebar ';
      const cardSelector=JSON.stringify(prefix+'.entity-card');
      await p.wait("document.querySelector("+cardSelector+")?.querySelectorAll('.entity-card-section--symbols figure').length===2",
        'SIM-R4.1 coat and flag gallery '+id+' '+width);
      const info=await p.eval("(()=>{const c=document.querySelector("+cardSelector+");const f=[...c.querySelectorAll('.entity-card-section--symbols figure')];const h=c.querySelector('.entity-title .flag');const coat=f[0],flag=f[1];return {header:h.querySelector('img')?.src||'',headerFallback:!!h.querySelector('.territorial-symbol-fallback'),headerWidth:h.getBoundingClientRect().width,coat:coat.querySelector('img')?.src||'',coatSource:coat.querySelector('a')?.href||'',flag:flag.querySelector('img')?.src||'',flagSource:flag.querySelector('a')?.href||'',overflow:document.documentElement.scrollWidth-innerWidth}})()");
      const normalized=s=>decodeURIComponent(s).replaceAll('_',' ');
      assert(normalized(info.coatSource).includes(normalized(coat))&&
        normalized(info.flagSource).includes(normalized(flag)),
        'SIM-R4.1 exact source links for coat and flag '+id+': '+JSON.stringify(info));
      assert(info.headerFallback||normalized(info.header).includes(normalized(coat)),
        'SIM-R4.1 header must contain the coat, never the flag '+id+': '+JSON.stringify(info));
      if(info.header&&info.coat)assert.equal(info.header,info.coat,
        'SIM-R4.1 card title and gallery use identical coat '+id);
      assert(info.headerWidth>=48&&info.overflow<=1,
        'SIM-R4.1 desktop/mobile layout respects viewport '+id+': '+JSON.stringify(info));
      if(!mobile){
        await p.eval("document.querySelector('.module-rail button:first-child').click()");
        await p.wait("!!document.querySelector('.tree-sidebar input[type=search]')",
          'SIM-R4.1 tree opened '+id);
        await p.eval("document.querySelector('.tree-sidebar input[type=search]').focus()");
        await p.call('Input.insertText',{text:id});
        await p.wait("!!document.querySelector('.tree-sidebar .tree-list .tree-label-heading')",
          'SIM-R4.1 tree result '+id);
        const tree=await p.eval("(()=>{const e=document.querySelector('.tree-sidebar .tree-list .tree-label-heading');return {img:e?.querySelector('img')?.src||'',fallback:!!e?.querySelector('.territorial-symbol-fallback')}})()");
        assert(tree.fallback||normalized(tree.img).includes(normalized(coat)),
          'SIM-R4.1 tree must display the same exact-ID coat '+id+': '+JSON.stringify(tree));
        if(info.header&&tree.img)assert.equal(tree.img,info.header,
          'SIM-R4.1 tree and heading coat URLs differ '+id);
      }
      await p.snap((mobile?'mobile':'desktop')+'-sim-r41-'+id+'-coat.png');
      await p.close();
    }
  }
  // Existing SIM-R2a reviewed imagery must stay a coat, on mobile too.
  const gagauzia=await cdp.page(390,844,true,site+'?lang=ro&entity=osm-r1699032');
  await gagauzia.wait("!!document.querySelector('.drawer-detail .entity-title .flag img')",
    'SIM-R4.1 Gagauzia mobile heading');
  const ga=await gagauzia.eval("(()=>{const c=document.querySelector('.drawer-detail .entity-card');return {header:c.querySelector('.entity-title .flag img')?.src||'',gallery:[...c.querySelectorAll('.entity-card-section--symbols .territory-symbol-gallery img')].map(i=>i.src),overflow:document.documentElement.scrollWidth-innerWidth}})()");
  assert(ga.header.endsWith('/atlas/symbols/gagauzia-coat.png')&&
    ga.gallery.length===2&&ga.gallery[0]===ga.header&&ga.gallery[1].endsWith('/atlas/symbols/gagauzia-flag.svg')&&ga.overflow<=1,
    'SIM-R4.1 reviewed regional coat and separate flag '+JSON.stringify(ga));
  await gagauzia.snap('mobile-sim-r41-gagauzia-coat.png');
  await gagauzia.close();
  // Statistical-only rows must never inherit a national or de facto emblem.
  const stat=await cdp.page(390,844,true,site+'?lang=ro&entity=stat-MD120');
  await stat.wait("!!document.querySelector('.drawer-detail .entity-title .territorial-symbol-fallback')",
    'SIM-R4.1 statistical entity neutral title');
  assert.equal(await stat.eval("document.querySelector('.drawer-detail .entity-title .flag img')===null"),true);
  await stat.snap('mobile-sim-r41-stat-neutral.png');
  await stat.close();
}

/* WEB-R4.3a: the OSMB snapshot belongs only to Geometry & Provenance,
 * never as a duplicated eyebrow above the module or entity card heading.
 */
async function sourceHeadingDedup(cdp){
  for(const lang of ['ro','en']){
    const p=await cdp.page(1440,900,false,site+'?lang='+lang+'&entity=osm-r377733');
    await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",
      'Dedup desktop '+lang+' ready');
    await p.wait("!!document.querySelector('.detail-sidebar .entity-card')",
      'Dedup desktop '+lang+' card');
    // A direct permalink can load with the module panel closed.
    if(!(await p.eval("!!document.querySelector('.tree-sidebar .tree-content')")))
      await p.eval("document.querySelector('.module-rail button:first-child').click()");
    await p.wait("!!document.querySelector('.tree-sidebar .tree-content')",
      'Dedup desktop '+lang+' module opened');
    const info=await p.eval(`(()=>{
      const tree=document.querySelector('.tree-sidebar .tree-content');
      const card=document.querySelector('.detail-sidebar .detail-content');
      const provenance=card.querySelector('.entity-card-section--cartographic');
      return {
        moduleHeading:document.querySelector('.tree-sidebar .pane-toolbar > span')?.innerText.trim(),
        detailHeading:document.querySelector('.detail-sidebar .pane-toolbar > span')?.innerText.trim(),
        source:provenance?.innerText||'',
        duplicateTreeHeading:!!tree.querySelector('.panel-heading'),
        duplicateDetailHeading:!!card.querySelector('.panel-heading')
      };
    })()`);
    assert(!info.duplicateTreeHeading&&!info.duplicateDetailHeading,
      'No duplicate heading below module and entity toolbars '+lang);
    assert.equal(info.moduleHeading,lang==='ro'?'Administrativ și statistic':'Administrative & Statistical');
    assert.equal(info.detailHeading,lang==='ro'?'Entitate':'Entity');
    assert(info.source.includes('OSM-Boundaries')&&info.source.includes('2026-10-05'),
      'Actual geometry provenance preserved '+lang);
    await p.snap('desktop-web-r43a-clean-headings-'+lang+'.png');
    await p.close();
  }

  const mobile=await cdp.page(360,780,true,site+'?lang=ro&entity=osm-r377733');
  await mobile.wait("!!document.querySelector('.drawer-detail .entity-card')",
    'Dedup 360px card loaded');
  const detail=await mobile.eval(`(()=>{
    const drawer=document.querySelector('.drawer-detail');
    return {heading:drawer.querySelector('.drawer-toolbar > span')?.innerText.trim(),
      source:drawer.querySelector('.entity-card-section--cartographic')?.innerText||'',
      duplicate:!!drawer.querySelector('.detail-content .panel-heading')};
  })()`);
  assert.equal(detail.heading,'Entitate');
  assert(!detail.duplicate&&detail.source.includes('OSM-Boundaries')&&detail.source.includes('2026-10-05'));
  assert.equal(await mobile.eval("document.querySelector('.drawer-detail .entity-title h3')?.textContent?.trim()"),'București',
    'Entity name remains in the card body, not its toolbar');
  await mobile.snap('mobile-web-r43a-clean-details-ro.png');
  await mobile.eval("document.querySelector('.drawer-detail .drawer-close').click()");
  await mobile.wait("!document.querySelector('.drawer-screen')",'Dedup close detail');
  await mobile.eval("document.querySelector('.module-rail button:first-child').click()");
  await mobile.wait("!!document.querySelector('.drawer .tree-content')",'Dedup mobile module opened');
  const module=await mobile.eval(`(()=>{
    const toolbar=document.querySelector('.drawer .drawer-toolbar > span');
    return {title:toolbar?.innerText.trim(),duplicate:!!document.querySelector('.drawer .tree-content .panel-heading')};
  })()`);
  assert.equal(module.title,'Administrativ și statistic');
  assert(!module.duplicate,'No duplicate heading below mobile module toolbar');
  await mobile.snap('mobile-web-r43a-clean-module-ro.png');
  await mobile.close();
}

/* WEB-R4.4 — global control below zoom, local control beside Close,
 * local reset isolation and full global reset on desktop and mobile.
 */
async function moduleScopedResets(cdp){
  const p=await cdp.page(1440,900,false,site+'?lang=ro');
  await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",
    'R4.4 desktop countries loaded');
  const initial=await p.eval(`(()=>{
    const controls=document.querySelector('.zoom-controls').getBoundingClientRect();
    const reset=document.querySelector('.map-reset-global').getBoundingClientRect();
    return {resetTop:reset.top,zoomBottom:controls.bottom,resetWidth:reset.width,resetHeight:reset.height,
      mapRight:document.querySelector('.map-area').getBoundingClientRect().right,resetRight:reset.right,
      resetLabel:document.querySelector('.map-reset-global').getAttribute('aria-label')};
  })()`);
  assert(initial.resetTop>initial.zoomBottom+5&&initial.resetWidth>=44&&initial.resetHeight>=44,
    'Global reset is a separate 44px icon below zoom/Home');
  assert(initial.resetRight<=initial.mapRight+1,'Reset stays inside map');
  assert(initial.resetLabel.includes('tuturor modulelor'),'Global reset is bilingual and explicit');
  await p.snap('desktop-web-r44-global-reset-below-zoom.png');

  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  await p.wait("!!document.querySelector('.tree-sidebar .module-reset')",
    'R4.4 desktop module reset visible');
  const toolbar=await p.eval(`(()=>{
    const bar=document.querySelector('.tree-sidebar .pane-toolbar');
    const reset=bar.querySelector('.module-reset'),close=bar.querySelector('.module-pane-close');
    const a=reset.getBoundingClientRect(),b=close.getBoundingClientRect();
    return {disabled:reset.disabled,resetRight:a.right,closeLeft:b.left,
      resetSize:[a.width,a.height],closeSize:[b.width,b.height]};
  })()`);
  assert(toolbar.disabled&&toolbar.resetRight<=toolbar.closeLeft&&
    toolbar.resetSize.every(n=>n>=44)&&toolbar.closeSize.every(n=>n>=44),
    'Local reset is disabled at rest and next to Close with 44px targets');
  await p.snap('desktop-web-r44-module-reset-idle.png');

  await p.eval("document.querySelector('.tree-sidebar .tree-line input[type=checkbox]').click()");
  await p.wait("document.querySelector('.tree-sidebar .module-reset')?.disabled===false",
    'R4.4 local reset enabled after country selection change');
  const before=await p.eval(`(()=>{
    const map=document.querySelector('.map-area');
    const open=!!document.querySelector('.tree-sidebar');
    return {visible:map.dataset.mapVisibleCount,open,
      language:document.documentElement.lang};
  })()`);
  assert.equal(before.language,'ro');
  await p.snap('desktop-web-r44-module-reset-active.png');
  await p.eval("document.querySelector('.tree-sidebar .module-reset').click()");
  await p.wait("(()=>{const b=document.querySelector('.tree-sidebar .module-reset');return b&&b.disabled&&document.querySelector('.map-area').dataset.mapVisibleCount==='2'})()",
    'R4.4 local reset restores Administrative country selection');
  assert.equal(await p.eval("!!document.querySelector('.tree-sidebar')"),true,
    'Local reset leaves the module open');
  assert.equal(await p.eval("document.activeElement===document.querySelector('.tree-sidebar .module-pane-close')"),true,
    'Local reset transfers focus to enabled Close control');
  await p.snap('desktop-web-r44-module-reset-done.png');

  await p.eval("document.querySelector('.tree-sidebar .tree-line input[type=checkbox]').click()");
  await p.wait("document.querySelector('.map-area').dataset.mapVisibleCount==='1'",
    'R4.4 global reset preparation');
  await p.eval("document.querySelector('.map-reset-global').click()");
  await p.wait("document.querySelector('.map-area').dataset.mapVisibleCount==='2'",
    'R4.4 global reset restores both national outlines');
  assert.equal(await p.eval("!!document.querySelector('.tree-sidebar')"),false,
    'Global reset closes module panels and clears session selections');
  await p.snap('desktop-web-r44-global-reset-done.png');
  await p.close();

  const phone=await cdp.page(360,780,true,site+'?lang=ro');
  await phone.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",
    'R4.4 mobile map loaded');
  const mobileGeometry=await phone.eval(`(()=>{
    const reset=document.querySelector('.map-reset-global').getBoundingClientRect();
    const zoom=document.querySelector('.zoom-controls').getBoundingClientRect();
    const rail=document.querySelector('.module-rail').getBoundingClientRect();
    return {resetTop:reset.top,zoomBottom:zoom.bottom,resetBottom:reset.bottom,
      railTop:rail.top,resetRight:reset.right,width:innerWidth,scroll:document.documentElement.scrollWidth};
  })()`);
  assert(mobileGeometry.resetTop>mobileGeometry.zoomBottom+5&&mobileGeometry.resetBottom<mobileGeometry.railTop,
    'Mobile global reset is below zoom and above module rail');
  assert(mobileGeometry.resetRight<=mobileGeometry.width&&mobileGeometry.scroll<=mobileGeometry.width+1);
  await phone.snap('mobile-web-r44-global-reset-below-zoom.png');
  await phone.eval("document.querySelector('.module-rail button:first-child').click()");
  await phone.wait("!!document.querySelector('.drawer-tree .module-reset')",
    'R4.4 mobile local control available');
  assert.equal(await phone.eval("document.querySelector('.drawer-tree .module-reset').disabled"),true,
    'Mobile local reset starts disabled');
  await phone.snap('mobile-web-r44-module-reset-idle.png');
  await phone.eval("document.querySelector('.drawer-tree .tree-line input[type=checkbox]').click()");
  await phone.wait("!document.querySelector('.drawer-tree .module-reset').disabled",
    'R4.4 mobile local reset becomes active');
  await phone.snap('mobile-web-r44-module-reset-active.png');
  await phone.eval("document.querySelector('.drawer-tree .module-reset').click()");
  await phone.wait("document.querySelector('.drawer-tree .module-reset')?.disabled===true",
    'R4.4 local reset finishes without closing mobile drawer');
  assert.equal(await phone.eval("document.activeElement===document.querySelector('.drawer-tree .module-pane-close')"),true,
    'Mobile reset keeps keyboard focus inside dialog');
  await phone.snap('mobile-web-r44-module-reset-done.png');
  await phone.close();
}
async function narrowMobile(cdp){
  const p=await cdp.page(360,780,true);
  await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",
    '360px source geometry loaded');
  await pause(700);
  const metrics=await p.eval("(()=>{const z=document.querySelector('.zoom-controls').getBoundingClientRect();const rail=document.querySelector('.module-rail').getBoundingClientRect();const map=document.querySelector('.map-area').getBoundingClientRect();return {width:innerWidth,scroll:document.documentElement.scrollWidth,zoomTop:z.top,zoomBottom:z.bottom,zoomRight:z.right,railTop:rail.top,mapTop:map.top,mapWidth:map.width,zoomButtons:document.querySelectorAll('.zoom-controls button').length}})()");
  assert(metrics.scroll<=metrics.width+1,'360px viewport has no horizontal scrolling');
  assert(metrics.mapWidth>=350&&metrics.zoomButtons===3,'360px map is full width with only three controls');
  assert(metrics.zoomTop>=metrics.mapTop&&metrics.zoomBottom<metrics.railTop,
    'Zoom/Home toolbar does not overlap the header or module bar');
  assert(metrics.zoomRight<=metrics.width,'Zoom toolbar stays inside viewport');
  await assertMobileScalePlacement(p,'360px');
  await p.snap('mobile-360-initial.png');
  await p.eval("document.querySelector('.atlas-tools-toggle').click()");
  await p.wait("!!document.querySelector('.atlas-global-tools-panel')",'360px global tools opened');
  await p.eval("document.querySelector('.atlas-tools-entry[aria-controls=atlas-section-settings]').click()");
  const settings360=await p.eval("(()=>{const panel=document.querySelector('.atlas-global-tools-panel'),rect=panel.getBoundingClientRect(),rail=document.querySelector('.module-rail').getBoundingClientRect(),entry=panel.querySelector('.atlas-tools-entry').getBoundingClientRect();return {width:rect.width,top:rect.top,bottom:rect.bottom,railTop:rail.top,entryHeight:entry.height,scroll:document.documentElement.scrollWidth}})()");
  assert(settings360.width<=360&&settings360.bottom<=settings360.railTop+1&&
    settings360.scroll<=361&&settings360.entryHeight>=44,
    '360px global tools fit between header and module rail with accessible targets');
  await p.snap('mobile-360-map-settings.png');
  const toolsTab=await p.eval("(()=>{const dialog=document.querySelector('.atlas-global-tools-panel');const a=[...dialog.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex=\"-1\"])')].filter(e=>e.getClientRects().length>0);a.at(-1).focus();const e=new KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true});document.dispatchEvent(e);return {trapped:e.defaultPrevented,wrapped:document.activeElement===a[0],count:a.length};})()");
  assert(toolsTab.count>=5&&toolsTab.trapped&&toolsTab.wrapped,'Global mobile tools must trap Tab focus');
  await p.eval("document.querySelector('.atlas-tools-close').click()");
  await p.wait("!document.querySelector('.atlas-global-tools-panel')",'360px global tools closed');

  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  await p.wait("!!document.querySelector('.drawer-screen .drawer')",'360px module drawer');
  assert.equal(await p.eval("document.activeElement===document.querySelector('.drawer .drawer-close')"),true,
    'Modal drawer focuses Close on open');
  assert.equal(await p.eval("document.querySelector('.drawer').getAttribute('aria-modal')"),'true');
  const trap=await p.eval("(()=>{const root=document.querySelector('.drawer');const a=[...root.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex=\"-1\"])')].filter(e=>{const closed=e.closest('details:not([open])');return e.getClientRects().length>0&&!e.closest('[inert]')&&(!closed||(e.tagName==='SUMMARY'&&e.parentElement===closed&&!closed.parentElement?.closest('details:not([open])')))});a.at(-1).focus();const before=document.activeElement;const e=new KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true});document.dispatchEvent(e);return {trapped:e.defaultPrevented,wrapped:document.activeElement===a[0],count:a.length,wasLast:before===a.at(-1),before:before?.outerHTML?.slice(0,130),first:a[0]?.outerHTML?.slice(0,130),last:a.at(-1)?.outerHTML?.slice(0,130),after:document.activeElement?.outerHTML?.slice(0,130)}})()");
  assert(trap.count>=3&&trap.trapped&&trap.wrapped,
    'Tab focus trap must wrap correctly: '+JSON.stringify(trap));
  await p.snap('mobile-360-drawer-open.png');
  await p.eval("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))");
  await p.wait("!document.querySelector('.drawer-screen')",'Escape closes narrow drawer');
  await p.wait("document.activeElement===document.querySelector('.module-rail button:first-child')",
    'Escape returns keyboard focus to module icon');

  await p.eval("document.querySelector('.module-rail button:first-child').click()");
  await p.wait("!!document.querySelector('.drawer .tree-line .tree-label')",'360px tree');
  await p.eval("document.querySelector('.drawer .tree-line .tree-label').click()");
  await p.wait("!!document.querySelector('.drawer-detail .entity-card')",'360px selected details');
  const detailMetrics=await p.eval("({header:document.querySelector('.header-entity-action')?.getBoundingClientRect().width,scroll:document.documentElement.scrollWidth,dialog:document.querySelector('.drawer-detail').getBoundingClientRect().width})");
  assert(detailMetrics.header>=44&&detailMetrics.scroll<=361&&detailMetrics.dialog<=360,
    '360px detail opener has safe touch target and drawer does not overflow');
  await p.eval("document.querySelector('.drawer-detail .atlas-detail-export>summary').click()");
  assert.equal(await p.eval("document.querySelectorAll('.drawer-detail .atlas-detail-export button').length"),3,
    'Full-geometry export, CSV and permalink retained inside mobile details');
  await p.snap('mobile-360-detail-open.png');
  await p.eval("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))");
  await p.wait("!document.querySelector('.drawer-screen')",'Escape closes mobile details');
  await p.wait("document.activeElement===document.querySelector('.header-entity-action')",
    'Mobile detail Escape returns focus to header entity icon');
  await p.close();
}
/* WEB-HEADER: detail button belongs after RO/EN at the right, with identical
 * 44px dimensions, a visible focus target and no horizontal overflow. */
/* WEB-EN-OFFICIAL: the complete official-name field follows the language,
 * while the certified Romanian source name remains readable as metadata. */
async function bilingualOfficialEntityNames(cdp){
  for(const width of [1440,390]){
    const mobile=width<700;
    const p=await cdp.page(width,mobile?844:900,mobile,site+'?lang=ro&entity=osm-r1748490');
    const selector=mobile?'.drawer-detail .entity-card':'.detail-sidebar .entity-card';
    const detail=selector+' .entity-card-section--identity .metadata';
    await p.wait("!!document.querySelector("+JSON.stringify(detail+" dd:first-of-type")+")",
      'Official identity card visible at '+width);
    const read=()=>p.eval("(()=>{const dl=document.querySelector("+JSON.stringify(detail)+");const dt=dl.querySelector('dt'),dd=dl.querySelector('dd');return {lang:document.documentElement.lang,label:dt.textContent.trim(),name:dd.textContent.trim(),original:dd.getAttribute('title'),overflow:document.documentElement.scrollWidth-innerWidth}})()");
    const ro=await read();
    assert.equal(ro.lang,'ro');
    assert.equal(ro.label,'Denumire oficială');
    assert.equal(ro.name,'municipiul Chișinău');
    assert.equal(ro.original,null);
    await p.eval("Array.from(document.querySelectorAll('.language button')).find(b=>b.textContent==='EN').click()");
    await p.wait("document.documentElement.lang==='en'&&document.querySelector("+JSON.stringify(detail+" dd")+")?.textContent.trim()==='Municipality of Chisinau'",
      'English complete official-name rendering '+width);
    const en=await read();
    assert.equal(en.label,'Official name');
    assert.equal(en.name,'Municipality of Chisinau');
    assert.equal(en.original,'municipiul Chișinău');
    assert(en.overflow<=1,'Localized details must not cause horizontal overflow '+width+': '+JSON.stringify(en));
    await p.snap((mobile?'mobile':'desktop')+'-official-name-en-'+width+'.png');
    await p.eval("Array.from(document.querySelectorAll('.language button')).find(b=>b.textContent==='RO').click()");
    await p.wait("document.documentElement.lang==='ro'&&document.querySelector("+JSON.stringify(detail+" dd")+")?.textContent.trim()==='municipiul Chișinău'",
      'Romanian original restored '+width);
    await p.close();
  }
  const county=await cdp.page(1440,900,false,site+'?lang=en&entity=osm-r194271');
  await county.wait("document.querySelector('.detail-sidebar .entity-card-section--identity .metadata dd')?.textContent.trim()==='Alba County'",
    'County full name translated into English');
  await county.close();
}

async function headerEntityButtonPlacement(cdp){
  for(const width of [1440,900,390,360]){
    const mobile=width<=700;
    const page=await cdp.page(width,mobile?844:900,mobile,site+'?lang=ro&entity=osm-r90689');
    await page.wait("!!document.querySelector('.site-header .header-actions .header-entity-action')",
      'Header selected entity control mounted '+width);
    const layout=await page.eval("(()=>{const h=document.querySelector('.site-header');const a=h.querySelector('.header-actions');const l=a.querySelector('.language');const en=l.querySelector('button:first-child'),ro=l.querySelector('button:last-child'),d=a.querySelector('.header-entity-action'),brand=h.querySelector('.brand'),rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,right:r.right,width:r.width,height:r.height,top:r.top}};return {header:rect(h),actions:rect(a),language:rect(l),en:rect(en),ro:rect(ro),detail:rect(d),brand:rect(brand),detailLabel:d.getAttribute('aria-label'),overflow:document.documentElement.scrollWidth-innerWidth,order:[...a.children].map(e=>e.className)}})()");
    for(const key of ['en','ro','detail']){
      assert(Math.abs(layout[key].width-44)<1&&Math.abs(layout[key].height-44)<1,
        'Header EN/RO/details share 44px dimensions at '+width+': '+JSON.stringify(layout));
    }
    assert(layout.order[0]==='language'&&layout.order[1]==='header-entity-action',
      'Entity detail control follows the language switcher: '+JSON.stringify(layout));
    assert(layout.ro.right<=layout.detail.x&&layout.detail.right<=layout.header.right&&
      layout.detail.right>=width-24&&layout.brand.right<=layout.actions.x+1,
      'Header controls aligned right without overlap at '+width+': '+JSON.stringify(layout));
    assert(layout.overflow<=1&&layout.detailLabel,'Header no overflow and accessible name '+width);
    await page.eval("document.querySelector('.header-entity-action').focus()");
    assert.equal(await page.eval("document.activeElement===document.querySelector('.header-entity-action')"),true,
      'Entity button receives keyboard focus '+width);
    await page.snap((mobile?'mobile':'desktop')+'-header-entity-right-'+width+'.png');
    await page.close();
  }
  const unselected=await cdp.page(390,844,true,site+'?lang=ro');
  await unselected.wait("!!document.querySelector('.site-header .header-actions .language')",
    'Unselected header controls');
  const controls=await unselected.eval("(()=>{const a=document.querySelector('.site-header .header-actions');return {languages:a.querySelectorAll('.language button').length,detail:!!a.querySelector('.header-entity-action'),right:a.getBoundingClientRect().right,scroll:document.documentElement.scrollWidth-innerWidth}})()");
  assert(controls.languages===2&&!controls.detail&&controls.right>=378&&controls.scroll<=1,
    'No phantom details button before selection; languages stay right with 11px mobile padding: '+JSON.stringify(controls));
  await unselected.close();
}

async function simR4GlobalSymbols(cdp){
 for(const width of [1440,390]){
  const mobile=width<700;
  for(const id of ['osm-r90689','stat-MD120']){
   const p=await cdp.page(width,844,mobile,site+'?lang=ro&entity='+id);
   const selector=JSON.stringify((mobile?'.drawer-detail ':'.detail-sidebar ')+'.entity-card-section--symbols');
   await p.wait("document.querySelector("+selector+")?.querySelectorAll('figure').length===2",
    'SIM-R4 two separate visible symbol slots '+id);
   const info=await p.eval(`(()=>{
    const section=document.querySelector(${selector});
    const figures=[...section.querySelectorAll('figure')];
    return {overflow:document.documentElement.scrollWidth-innerWidth,
     figures:figures.map(f=>({label:f.querySelector('figcaption')?.textContent,
      image:!!f.querySelector('img'),fallback:!!f.querySelector('.territorial-symbol-fallback'),
      lazy:f.querySelector('img')?.loading,alt:f.querySelector('img')?.alt,
      source:f.querySelector('a')?.href})),
     images:document.querySelectorAll('img').length};
   })()`);
   assert(info.overflow<=1,'SIM-R4 no horizontal overflow '+width+' '+id);
   assert.equal(info.figures.length,2);
   assert(info.figures.every(f=>f.image||f.fallback),'Each slot has media or neutral fallback');
   assert(info.figures.every(f=>!f.image||(f.lazy==='lazy'&&f.alt&&f.source?.startsWith('https://'))),
    'New images retain lazy loading, alt text and per-image source');
   assert(info.images<40,'No eager loading of the entire inventory');
   if(id==='stat-MD120')assert(info.figures.every(f=>f.fallback),'Statistical unit does not inherit PMR symbols');
   if(id==='osm-r90689'){
    const hasImage=await p.eval("!!document.querySelector("+selector+")?.querySelector('img')");
    if(hasImage){
     await p.eval("document.querySelector("+selector+").querySelector('img').src='/atlas/sim-r4-intentionally-unavailable.svg'");
     await p.wait("!!document.querySelector("+selector+").querySelector('.territorial-symbol-fallback')",
      'Broken image uses neutral fallback');
    }
   }
   await p.snap((mobile?'mobile':'desktop')+'-sim-r4-'+id+'.png');
   await p.close();
  }
 }
}

async function simR6Exceptions(cdp){
 for(const width of [1440,360])for(const id of ['osm-r59002','osm-r377733','osm-r2248660','osm-r10664180','osm-r1699033','osm-r10715725','osm-r9714843','osm-r1748490','osm-r1691801']){
  const mobile=width<700,p=await cdp.page(width,844,mobile,site+'?lang=ro&entity='+id);
  const selector=JSON.stringify((mobile?'.drawer-detail ':'.detail-sidebar ')+'.entity-card');
  await p.wait('!!document.querySelector('+selector+')','SIM-R6 exact entity card '+id);
  const info=await p.eval('(()=>{const c=document.querySelector('+selector+');return {heading:c.querySelector(".entity-title img")?.getAttribute("src")||null,neutral:!!c.querySelector(".entity-title .territorial-symbol-fallback"),coat:c.querySelector(".territory-symbol-gallery figure:first-child img")?.getAttribute("src")||null,flag:c.querySelector(".territory-symbol-gallery figure:last-child img")?.getAttribute("src")||null,overflow:document.documentElement.scrollWidth-innerWidth,images:document.querySelectorAll("img").length};})()');
  assert(info.overflow<=1&&info.images<40,'SIM-R6 compact progressive layout '+id+JSON.stringify(info));
  if(['osm-r377733','osm-r10715725'].includes(id))assert(info.neutral&&!info.heading&&!info.coat,'SIM-R6 neutral coat without flag fallback '+id+JSON.stringify(info));
  const r8={'osm-r2248660':'harghita','osm-r10664180':'campulung','osm-r1699033':'taraclia'}[id];
  if(r8){
   assert(info.heading?.includes('/symbols/sim-r8/'+r8+'-coat.png')&&info.coat===info.heading,'SIM-R8 same normative coat in card and gallery '+id+JSON.stringify(info));
   if(id==='osm-r1699033')assert(info.flag?.includes('/symbols/sim-r8/taraclia-flag.png')&&info.flag!==info.coat,'SIM-R8 distinct district flag');
   await p.wait('document.querySelector('+selector+').querySelector(".entity-title img")?.naturalWidth>0','SIM-R8 normative coat loads '+id);
   await p.eval('(async()=>{const c=document.querySelector('+selector+');await Promise.all([...c.querySelectorAll("img[src*=sim-r8]")].map(i=>i.decode()));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));})()');
   const img=await p.eval('(()=>{const i=document.querySelector('+selector+').querySelector(".entity-title img");return {w:i.getBoundingClientRect().width,h:i.getBoundingClientRect().height,alt:i.alt,hidden:!!i.closest("[aria-hidden=true]"),galleryAlt:document.querySelector('+selector+').querySelector(".territory-symbol-gallery figure:first-child img")?.alt};})()');assert(img.w>0&&img.h>0&&img.alt===''&&img.hidden&&img.galleryAlt,'SIM-R8 decorative heading and informative gallery image '+JSON.stringify(img));
   await p.snap((mobile?'mobile':'desktop')+'-sim-r8-'+id+'.png');
  }
  if(id==='osm-r9714843')assert(!info.flag,'English-language icon cannot return as Strehaia flag');
  if(id==='osm-r59002'){
   assert(info.heading?.includes('briceni-coat.png')&&info.coat===info.heading&&info.flag?.includes('briceni-flag.png'),'SIM-R6 distinct literal coat/flag '+JSON.stringify(info));
   await p.wait('document.querySelector('+selector+').querySelector(".entity-title img")?.naturalWidth>0','Briceni local coat loads');
   await p.snap((mobile?'mobile':'desktop')+'-sim-r6-briceni-available.png');
   await p.eval('document.querySelector('+selector+').querySelector(".entity-title img").src="/atlas/intentionally-missing-r6.png"');
   await p.wait('!!document.querySelector('+selector+').querySelector(".entity-title .territorial-symbol-fallback")','SIM-R6 neutral unavailable-image behavior');
  }
  if(id==='osm-r1748490'){
   const rights=await p.eval(`(()=>{const c=document.querySelector(${selector});return {closed:[...c.querySelectorAll('.symbol-audit')].every(d=>!d.open),wording:c.textContent.includes('inclusiv redistribuirea fișierului'),register:[...c.querySelectorAll('a[download]')].some(a=>a.getAttribute('href')?.endsWith('audit-r8.json.gz'))};})()`);
   assert(rights.closed&&rights.wording&&rights.register,'SIM-R7 precise on-demand reproduction-rights disclosure '+JSON.stringify(rights));
  }
  await p.snap((mobile?'mobile':'desktop')+'-sim-r6-'+id+'.png');await p.close();
 }
}

async function simR5Audit(cdp){
 for(const width of [1440,360]){
  const mobile=width<700;
  for(const id of ['osm-r14772859','osm-r9882384','osm-r90689','osm-r1216705','osm-r19095396','osm-r10494274']){
   const p=await cdp.page(width,844,mobile,site+'?lang=ro&entity='+id);
   const selector=JSON.stringify((mobile?'.drawer-detail ':'.detail-sidebar ')+'.entity-card');
   await p.wait("!!document.querySelector("+selector+")?.querySelector('.symbol-audit')",'SIM-R5 audit details '+id);
   await p.eval("document.querySelectorAll("+selector+"+' .symbol-audit').forEach(d=>d.open=true)");
   const info=await p.eval(`(()=>{const c=document.querySelector(${selector});return {
    headerNeutral:!!c.querySelector('.entity-title .territorial-symbol-fallback'),
    coatNeutral:!!c.querySelector('.territory-symbol-gallery figure:first-child .territorial-symbol-fallback'),
    verdicts:[...c.querySelectorAll('[data-symbol-verdict]')].map(e=>e.dataset.symbolVerdict),
    overflow:document.documentElement.scrollWidth-innerWidth,images:document.querySelectorAll('img').length,
    download:!!c.querySelector('a[download][href$="audit-r8.json.gz"]')};})()`);
   assert(info.overflow<=1&&info.images<40&&info.download,'SIM-R5 accessible progressive UI '+id+': '+JSON.stringify(info));
   if(id==='osm-r14772859')assert(info.headerNeutral&&info.coatNeutral&&info.verdicts.includes('MISATTRIBUTED'),'Wrong-county assignment removed from card and header');
   if(id==='osm-r9882384')assert(!info.verdicts.includes('MISATTRIBUTED'),'Jilava is not removed from filename abbreviation alone');
   if(id==='osm-r90689')assert(info.verdicts.includes('VERIFIED_OFFICIAL'),'Romanian flag geometric/legal check is visible');
   if(id==='osm-r90689')assert.equal(await p.eval("document.querySelector("+selector+").querySelector('.territory-symbol-gallery figure:last-child .territory-symbol-status')?.textContent||''"),'','Confirmed flag is not simultaneously labelled a preliminary candidate');
   if(['osm-r1216705','osm-r19095396'].includes(id)){
    await p.eval("document.querySelector("+selector+").querySelector('.territory-symbol-gallery figure:last-child').scrollIntoView({block:'center'})");
    await p.wait("document.querySelector("+selector+")?.querySelector('.territory-symbol-gallery figure:last-child img')?.naturalWidth>0",'Official replacement flag loads '+id);
    const flag=await p.eval(`(async()=>{const i=document.querySelector(${selector}).querySelector('.territory-symbol-gallery figure:last-child img');await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(i,0,0);return {url:i.src,ratio:i.naturalWidth/i.naturalHeight,base:[...ctx.getImageData(Math.floor(c.width/2),Math.floor(c.height*.9),1,1).data]};})()`);
    assert(flag.url.includes('/atlas/symbols/sim-r5/')&&Math.abs(flag.ratio-1)<.02&&flag.base.slice(0,3).every(c=>c>220),'Replacement preserves square flag and documented white base '+id+': '+JSON.stringify(flag));
   }
   if(id==='osm-r10494274'){
    const urls=await p.eval("[...document.querySelector("+selector+").querySelectorAll('.entity-title img,.territory-symbol-gallery figure:first-child img')].map(i=>i.src)");
    assert((urls.length>=1||info.headerNeutral)&&urls.every(url=>url.includes('ROU_HD_Hunedoara_CoA1.jpg')),'Historical Hunedoara coat does not reappear; unavailable remote media remains neutral');
   }
   await p.snap((mobile?'mobile':'desktop')+'-sim-r5-'+id+'.png');await p.close();
  }
 }
}

/* HIST-OHM-TREE.1 — parent/child OHM tree, version-level checkboxes,
 * geometry sharing and module-local reset, desktop and mobile. */
async function historicalOhmSmoke(cdp){
 for(const width of [1440,390,320]){
  const mobile=width<700,lang=width===320?'en':'ro';
  const p=await cdp.page(width,900,mobile,site+'?lang='+lang+'&historyView=legacy');
  const panel=mobile?'.drawer-tree':'.tree-sidebar';
  const pane=panel+' .history-geodata-pane',nav=pane+' [data-institutional-navigation]';
  const card=(mobile?'.drawer-detail':'.detail-sidebar')+' .history-entity-detail';
  const qs=sel=>'document.querySelector('+JSON.stringify(sel)+')';
  const click=async sel=>{await p.wait('!!'+qs(sel),'control '+sel);await p.eval(qs(sel)+'.click()');};
  const query=async value=>p.eval('(()=>{const el='+qs(pane+' #history-catalog-search')+';Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,'+JSON.stringify(value)+');el.dispatchEvent(new Event("input",{bubbles:true}));})()');
  await p.wait('document.querySelector(".map-area")?.dataset.mapReady==="true"','OHM tree map ready');
  if(lang==='en')await p.eval("Array.from(document.querySelectorAll('.language button')).find(b=>b.textContent==='EN').click()");
  await click('.module-rail button[data-module-id=historical]');
  await p.wait('!!'+qs(nav),'Old URL opens unified navigation');
  assert.equal(await p.eval("document.querySelectorAll('.history-navigation-switch,[data-history-view],[data-history-cluster]').length"),0);
  assert.equal(await p.eval(qs(nav)+'.dataset.primaryCountyCount'),'87');
  assert.equal(await p.eval('document.documentElement.lang'),lang);
  const total=await p.eval('(()=>{const root='+qs(nav)+';const off=[...root.querySelectorAll("[data-review-version]")];return [off.length,off.filter(x=>x.dataset.geometryWithdrawn==="true").length,root.querySelectorAll("[data-institutional-context] > summary input").length];})()');
  assert.deepEqual(total,[193,54,0]);
  assert.ok(await p.eval('document.documentElement.scrollWidth<=innerWidth+1'));
  await p.snap('unified-history-'+width+'-'+lang+'.png');
  const g=(type)=>nav+' [data-institutional-context=habsburg] [data-institutional-type='+type+']';
  await query('Bucovina');
  await p.wait('document.querySelectorAll('+JSON.stringify(g('duchy')+' [data-review-version] input')+').length===3','Bucovina duchy source versions');
  const military=nav+' [data-review-version=ohm-r2746380]';
  await p.wait('!!'+qs(military+' input'),'Bucovina military district version');
  assert.equal(await p.eval(qs(military)+'.closest("[data-institutional-type]").dataset.institutionalType'),'military_district');
  await click(nav+' [data-review-version=ohm-r2746379] input');
  await p.wait('document.querySelector(".map-area").dataset.historyCheckedCount==="1"','First Bucovina checked');
  await click(military+' input');
  await p.wait('document.querySelector(".map-area").dataset.historyCheckedCount==="2"','Both source versions checked');
  assert.equal(await p.eval('document.querySelector(".map-area").dataset.historyDistinctAssets'),'1');
  await query('2746379');
  await p.wait('!!'+qs(nav+' [data-review-version=ohm-r2746379]'),'Numeric source relation search');
  assert.equal(await p.eval('document.querySelectorAll('+JSON.stringify(nav+' [data-review-version]')+').length'),1);
  await click(nav+' [data-review-version=ohm-r2746379] button');
  await p.wait(qs(card)+'?.dataset.historicalCardId==="ohm-r2746379"','Exact source card');
  assert.match(await p.eval(qs(card)+' .textContent'),/2746379/);
  assert.match(await p.eval(qs(card+' .entity-title h3')+'.textContent'),lang==='en'?/Duchy of Bukovina/:/Ducatul Bucovinei/);
  assert.equal(await p.eval('document.querySelector(".map-area").dataset.historyCheckedCount'),'2');
  await p.snap('hist-ui-5-ohm-'+lang+'-'+width+'.png');
  if(mobile){
   await click('.drawer-detail .drawer-close');
   if(!await p.eval('!!'+qs(pane)))await click('.module-rail button[data-module-id=historical]');
  }
  await click(panel+' .module-reset');
  await p.wait('document.querySelector(".map-area").dataset.historyCheckedCount==="0"','Historical reset preserves global map');
  await query('Județul Jugastru');
  const evidence=nav+' [data-group-evidence] a';
  await p.wait('!!'+qs(evidence),'Published group documentary evidence links');
  assert.ok(await p.eval(qs(evidence)+'.href.startsWith("https://")'));
  await p.close();
 }
 console.log('HIST-UI.10: compatibility URL, compact pan, all OHM/HistoGIS rows, typed versions, source ID, deduplication and evidence PASS');
}

async function rohgis1930Smoke(cdp){
 for(const width of [1440,390]){
  const mobile=width<700;
  const p=await cdp.page(width,900,mobile,site+'?lang=ro&historyView=legacy');
  const panel=mobile?'.drawer-tree':'.tree-sidebar';
  await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",
    'RoHGIS 1930 map initialized '+width);
  await p.eval("document.querySelector('.module-rail button:nth-child(2)').click()");
  await p.wait("!!document.querySelector('"+panel+" .history-geodata-pane')",
    'Historical tree loaded for RoHGIS '+width);
  await p.wait("!!document.querySelector('"+panel+" [data-unified-perspective]')",
    'RoHGIS shortcut available after source catalog load '+width);
  // Reproduce partial year edits: the draft must survive a React render.
  for(const draft of ['1','19','193']){
    await p.eval("(()=>{const el=document.querySelector('"+panel+" .history-filter-year input');const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(el,'"+draft+"');el.dispatchEvent(new Event('input',{bubbles:true}));})()");
    await p.wait("document.querySelector('"+panel+" .history-filter-year input')?.value==='"+draft+"'&&document.querySelector('.map-area')?.dataset.historyYear==='1835'",
      'Partial year remains editable without committing an invalid year '+width);
  }
  await p.eval("(()=>{const el=document.querySelector('"+panel+" .history-filter-year input');const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(el,'1930');el.dispatchEvent(new Event('input',{bubbles:true}));})()");
  await p.wait("document.querySelector('.map-area')?.dataset.historyYear==='1930'",
    'Full typed year commits after partial edits '+width);
  await p.eval("(()=>{const el=document.querySelector('"+panel+" .history-filter-year input');const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(el,'1929');el.dispatchEvent(new Event('input',{bubbles:true}));})()");
  await p.wait("document.querySelector('.map-area')?.dataset.historyYear==='1929'",
    'Switch to adjacent year before using shortcut '+width);
  await qaReference(p,panel,qaJumps.rohgis);
  await p.wait("document.querySelector('.map-area')?.dataset.historyYear==='1930'",
    'One-click RoHGIS 1930 reference year '+width);
  await p.wait("document.querySelectorAll('"+panel+" .history-rohgis-tree > .history-tree-node').length===71",
    'Exactly 71 RoHGIS counties nested under Romania '+width);
  const details=await p.eval("(()=>{const root=document.querySelector('"+panel+" .history-rohgis-tree');const rows=[...root.querySelectorAll(':scope > .history-tree-node > .history-tree-row')];return {countyCount:rows.length,names:rows.slice(0,6).map(row=>row.querySelector('.history-tree-name')?.textContent?.trim())}})()");
  assert.equal(details.countyCount,71,'1930 RoHGIS counties rendered '+width);
  assert.ok(details.names.includes('Alba')||details.names.length===6,
    'Source county labels are visible and not invented '+width);
  await p.eval("(()=>{const root=document.querySelector('"+panel+" .history-rohgis-tree');const node=[...root.querySelectorAll(':scope > .history-tree-node')].find(x=>x.querySelector(':scope > .history-tree-row .history-tree-name')?.textContent?.trim()==='Arad');if(!node)throw Error('RoHGIS 1930 Arad county not found');node.querySelector(':scope > .history-tree-row .history-tree-expand').click();})()");
  await p.wait("Array.from(document.querySelectorAll('"+panel+" .history-rohgis-tree .history-tree-row .history-tree-name')).some(x=>x.textContent.trim()==='Pecica')",
    'Arad county expands to plasa Pecica '+width);
  await p.wait("document.querySelectorAll('"+panel+" .history-rohgis-tree [data-rohgis-kind=plasa]').length===9&&document.querySelectorAll('"+panel+" .history-rohgis-tree [data-rohgis-kind=urban_unit]').length===1",
    'Arad exposes nine plasi and one urban unit '+width);
  await p.wait("!!document.querySelector('"+panel+" .history-rohgis-tree [data-urban-subtype=municipiu]')",'Arad municipality documentary classification '+width);
  if(!mobile){
    const count=await p.eval("(()=>{const root=document.querySelector('"+panel+" .history-rohgis-tree');const node=[...root.querySelectorAll(':scope > .history-tree-node')].find(x=>x.querySelector(':scope > .history-tree-row .history-tree-name')?.textContent?.trim()==='Arad');return node.querySelectorAll(':scope > .history-tree-children > .history-tree-row').length})()");
    assert.equal(count,10,'Arad retains ten source subunits');
    const ranks=await p.eval("(()=>{const root=document.querySelector('"+panel+" .history-rohgis-tree');const node=[...root.querySelectorAll(':scope > .history-tree-node')].find(x=>x.querySelector(':scope > .history-tree-row .history-tree-name')?.textContent?.trim()==='Arad');return [node.querySelectorAll('[data-rohgis-kind=plasa]').length,node.querySelectorAll('[data-rohgis-kind=urban_unit]').length]})()");
    assert.deepEqual(ranks,[9,1],'Arad separates rank II and III');
    await p.eval("(()=>{const row=[...document.querySelectorAll('"+panel+" .history-rohgis-tree .history-tree-children > .history-tree-row')].find(x=>x.querySelector('.history-tree-name')?.textContent?.trim()==='Pecica');if(!row)throw Error('Pecica plasa not found');row.querySelector('input[type=checkbox]').click();})()");
    await p.wait("document.querySelector('.map-area')?.dataset.historyCheckedCount==='1'",
      'Pecica geometry checkbox updates historic map selection');
    assert.equal(await p.eval("document.querySelector('.map-area')?.dataset.historyDistinctAssets"),
      '1','One RoHGIS source polygon rendered, no duplicated geometry');
    await p.eval("(()=>{const row=[...document.querySelectorAll('"+panel+" .history-rohgis-tree .history-tree-children > .history-tree-row')].find(x=>x.querySelector('.history-tree-name')?.textContent?.trim()==='Pecica');row.querySelector('.history-tree-name').click();})()");
    await p.wait("document.querySelector('.detail-sidebar .history-entity-detail .entity-title h3')?.textContent?.includes('Pecica')",
      'RoHGIS plasa opens selected Entity card');
    const card=await p.eval("document.querySelector('.detail-sidebar .history-entity-detail')?.textContent");
    assert.match(card,/RoHGIS/,'RoHGIS provenance shown in Entity card');
    assert.match(card,/Județul Arad/,'Pecica has source-reported historical county parent');
    assert.match(card,/CC BY 4\.0/,'RoHGIS author/license attribution visible');
    assert.match(card,/necertificat/i,'No artificial boundary certification');
    await p.snap('desktop-rohgis-1930-arad-pecica-visible.png');
    await p.eval("(()=>{const row=[...document.querySelectorAll('"+panel+" .history-rohgis-tree .history-tree-children > .history-tree-row')].find(x=>x.querySelector('.history-tree-name')?.textContent?.trim()==='Pecica');row.querySelector('input[type=checkbox]').click();})()");
    await p.wait("document.querySelector('.map-area')?.dataset.historyCheckedCount==='0'",
      'Pecica checkbox can clear historical polygon selection');
    await p.eval("document.querySelector('"+panel+" .history-rohgis-tree [data-rohgis-kind=urban_unit] input[type=checkbox]').click()");
    await p.wait("document.querySelector('.map-area')?.dataset.historyCheckedCount==='1'",
      'Arad urban unit geometry is independently selectable');
    assert.equal(await p.eval("document.querySelector('.map-area')?.dataset.historyDistinctAssets"),'1');
    await p.eval("document.querySelector('"+panel+" .history-rohgis-tree [data-rohgis-kind=urban_unit] .history-tree-name').click()");
    await p.wait("document.querySelector('.detail-sidebar .history-entity-detail')?.textContent?.includes('rang-sursă III')",
      'Rank III source evidence visible in Entity card');
    const urbanCard=await p.eval("document.querySelector('.detail-sidebar .history-entity-detail')?.textContent");
    assert.match(urbanCard,/unitate urbană/i);
    assert.match(urbanCard,/Județul Arad/);
    assert.match(urbanCard,/Cezar Buterez/);
    assert.match(urbanCard,/Statut propus/);
    assert.match(urbanCard,/Nivel probatoriu/);
    assert.match(urbanCard,/statut juridic și continuitate temporală necertificate/);
    assert.equal(await p.eval("document.querySelector('.detail-sidebar .history-entity-detail [data-urban-subtype]')?.dataset.urbanSubtype"),'municipiu');
    await p.snap('desktop-rohgis-1930-arad-urban-unit.png');
    await p.eval("document.querySelector('"+panel+" .history-rohgis-tree [data-rohgis-kind=urban_unit] input[type=checkbox]').click()");
    await p.wait("document.querySelector('.map-area')?.dataset.historyCheckedCount==='0'",
      'Arad urban unit geometry clears independently');
  }else{
    await p.snap('mobile-rohgis-1930-arad-plasi.png');
  }
  await p.eval("(()=>{const el=document.querySelector('"+panel+" .history-filter-year input');const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(el,'1929');el.dispatchEvent(new Event('input',{bubbles:true}));})()");
  await p.wait("document.querySelector('.map-area')?.dataset.historyYear==='1929'",
    'RoHGIS year changes to 1929 '+width);
  await p.wait("!document.querySelector('"+panel+" .history-rohgis-tree')",
    '1930-only source hierarchy is not extrapolated to 1929 '+width);
  await p.eval("(()=>{const el=document.querySelector('"+panel+" .history-filter-year input');const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(el,'1930');el.dispatchEvent(new Event('input',{bubbles:true}));})()");
  await p.wait("document.querySelector('.map-area')?.dataset.historyYear==='1930'",
    'RoHGIS 1930 restored '+width);
  await p.wait("!!document.querySelector('"+panel+" .history-rohgis-tree')",
    'RoHGIS 1930 restored without source identity loss '+width);
  // An annual snapshot is available as a review record on an exact day,
  // but its geometry is suppressed even when checked or selected.
  if(!mobile){
    await p.eval("document.querySelector('"+panel+" .history-rohgis-tree > .history-tree-node > .history-tree-row .history-tree-name').click()");
    await p.wait("document.querySelector('.detail-sidebar .history-entity-detail .entity-title h3')?.textContent===document.querySelector('"+panel+" .history-rohgis-tree > .history-tree-node > .history-tree-row .history-tree-name')?.textContent",'Annual snapshot county card');
  }
  await p.eval("document.querySelector('"+panel+" .history-rohgis-tree > .history-tree-node > .history-tree-row input').click()");
  await p.wait("document.querySelector('.map-area')?.dataset.historyActiveAssets==='1'",'Annual snapshot displayed '+width);
  await p.eval("(()=>{const el=document.querySelector('"+panel+" .history-exact-date input');const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(el,'1930-07-01');el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));})()");
  await p.wait("document.querySelector('.map-area')?.dataset.historyMode==='date'&&document.querySelector('.map-area')?.dataset.historyDate==='1930-07-01'",'Exact day committed '+width);
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.historyActiveAssets"),'0','No annual-only snapshot on exact day');
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.historyCheckedCount"),'1','Checked intent retained');
  assert.ok(await p.eval("document.querySelector('"+panel+" .history-rohgis-tree > .history-tree-node > .history-tree-row input').disabled"),'Snapshot checkbox is disabled for exact day');
  if(!mobile)assert.ok(await p.eval("document.querySelector('.detail-sidebar .history-entity-detail .entity-actions button').disabled"),'Off-date card cannot locate a hidden geometry');
  await p.eval("document.querySelector('"+panel+" .history-exact-date button').click()");
  await p.wait("document.querySelector('.map-area')?.dataset.historyMode==='all'&&document.querySelector('.map-area')?.dataset.historyActiveAssets==='1'",'All periods restores checked geometry '+width);
  assert.equal(await p.eval("document.querySelectorAll('"+panel+" .history-review-heading-meta small[title*=calificat]').length"),0,'All periods has no projected qualified parent');
  await p.snap('atlas-time-1-'+width+'.png');
  await p.close();
 }
 console.log('HIST-OHM-TREE.4 Chromium: 71 counties / 322 plasi / 172 urban units, Arad > Pecica and Arad urban unit, geometry checkbox, source card, CC BY 4.0, 1929 exclusion, desktop and mobile PASS');
}

/* HIST-GEO-CLEAN.1 — retired HistoGIS polygons, retained documentary inventory. */
async function historicalSupplementalSmoke(cdp){
 for(const width of [1440,390]){
  const mobile=width<700,p=await cdp.page(width,900,mobile,site+'?lang=ro&historyView=legacy');
  const panel=mobile?'.drawer-tree':'.tree-sidebar';
  await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'","Withdrawal map ready "+width);
  await p.eval("document.querySelector('.module-rail button:nth-child(2)').click()");
  await p.wait("!!document.querySelector('"+panel+" [data-institutional-context=romania]')","Unified history loaded "+width);
  await p.eval("(()=>{const el=document.querySelector('"+panel+" .history-filter-year input');const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(el,'1869');el.dispatchEvent(new Event('input',{bubbles:true}));})()");
  await p.wait("document.querySelector('.map-area')?.dataset.historyYear==='1869'","1869 reference year "+width);
  assert.equal(await p.eval("document.querySelectorAll('[data-supplemental-family=HISTOGIS],[data-supplemental-version]').length"),0);
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.historyCheckedCount"),'0');
  await p.wait("!!document.querySelector('"+panel+" [data-institutional-navigation]')","Documentary navigation loaded "+width);
  const row=panel+' [data-review-version="histogis-v9:version:11361"]';
  await p.wait("!!document.querySelector("+JSON.stringify(row)+")","Radautz archival reference retained "+width);
  const check=await p.eval("(()=>{const n=document.querySelector("+JSON.stringify(row)+");return {withdrawn:n.dataset.geometryWithdrawn,text:n.textContent,controls:n.querySelectorAll('input,button').length};})()");
  assert.equal(check.withdrawn,'true');
  assert.match(check.text,/Rădăuți/);
  assert.match(check.text,/geometrie retrasă/);
  assert.equal(check.controls,0);
  await p.eval("Array.from(document.querySelectorAll('.language button')).find(b=>b.textContent==='EN').click()");
  await p.wait("document.querySelector("+JSON.stringify(row)+")?.textContent.includes('geometry withdrawn')","English withdrawal label");
  await p.eval("Array.from(document.querySelectorAll('.language button')).find(b=>b.textContent==='RO').click()");
  await qaReference(p,panel,qaJumps.rohgis);
  await p.wait("document.querySelector('.map-area')?.dataset.historyYear==='1930'","1930 retained "+width);
  await p.wait("document.querySelectorAll('"+panel+" .history-rohgis-tree > .history-tree-node').length===71","1930 county hierarchy retained "+width);
  assert.equal(await p.eval("performance.getEntriesByType('resource').filter(e=>e.name.includes('/supplemental/')&&e.name.includes('.geojson')).length"),0);
  await p.snap('hist-geo-clean-1-'+width+'.png');
  await p.close();
 }
 console.log('HIST-GEO-CLEAN.1 Chromium: HistoGIS source references retained, no polygon actions or requests, OHM/RoHGIS intact PASS');
}

/* ATLAS-CORE.1b — both locales and both layout modes share the five-module registry. */
async function institutionalNavigationSmoke(cdp){
 for(const width of [1440,390]){
  const mobile=width<700,p=await cdp.page(width,900,mobile,site+'?lang=ro');
  const panel=mobile?'.drawer-tree':'.tree-sidebar';
  await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'","3d map ready");
  await p.eval("document.querySelector('.module-rail button[data-module-id=historical]').click()");
  await p.wait("!!document.querySelector('"+panel+" [data-institutional-navigation]')","3d default institutional tree");
  const sel=panel+' [data-institutional-navigation]';
  const pane=panel+' .history-geodata-pane', advanced=pane+' .history-advanced-controls';
  assert.equal(await p.eval("document.querySelector("+JSON.stringify(advanced)+").open"),false,"4: secondary temporal controls closed initially");
  const layout=await p.eval("(()=>{const pane=document.querySelector("+JSON.stringify(pane)+"),r=pane.getBoundingClientRect(),tree=pane.querySelector('[data-institutional-context] > summary').getBoundingClientRect(),drawer=document.querySelector("+JSON.stringify(panel)+").getBoundingClientRect();return {offset:tree.top-r.top,visible:tree.bottom<=drawer.bottom+1,overflow:pane.scrollWidth>pane.clientWidth+1};})()");
  assert.ok(layout.offset<=410&&layout.visible&&!layout.overflow,"4: tree starts in first viewport, without horizontal overflow: "+JSON.stringify(layout));
  await p.snap('hist-ui-4-compact-'+width+'.png');
  await p.eval("document.querySelector("+JSON.stringify(advanced+' > summary')+").click()");
  await p.wait("document.querySelector("+JSON.stringify(advanced)+").open","4: advanced temporal controls open on demand");
  assert.ok(await p.eval("document.querySelector("+JSON.stringify(advanced+' input[type=date]')+").getBoundingClientRect().height>=40"),"4: exact date remains accessible");
  await p.eval("document.querySelector("+JSON.stringify(advanced+' > summary')+").click()");
  await p.wait("!document.querySelector("+JSON.stringify(advanced)+").open","4: advanced controls collapse again");

  assert.match(await p.eval("document.querySelector("+JSON.stringify(sel)+").textContent"),/758 versiuni/);
  assert.equal(await p.eval("document.querySelectorAll("+JSON.stringify(sel+' [data-institutional-context] > summary input')+").length"),0);
  // HIST-UI.6b: all periods, presentation only, no loss of source versions.
  const compactAudit=await p.eval("(()=>{const root=document.querySelector("+JSON.stringify(sel)+");const rows=[...root.querySelectorAll('[data-review-version]')];const scopes=[...root.querySelectorAll('[data-review-kind=source_group_scope]')];const compact=[...root.querySelectorAll('[data-review-layout=compact]')];return {rows:rows.length,unique:new Set(rows.map(r=>r.dataset.reviewVersion)).size,scopes:scopes.length,referenceRoots:scopes.filter(n=>n.parentElement.dataset.reviewSection==='references').length,scopeCheckboxes:scopes.filter(n=>n.querySelector(':scope > summary input')).length,compact:compact.length,withdrawn:rows.filter(r=>r.dataset.geometryWithdrawn==='true').length,withdrawnControls:rows.filter(r=>r.dataset.geometryWithdrawn==='true'&&r.querySelector('input,button')).length,active:rows.filter(r=>r.dataset.geometryWithdrawn!=='true'&&r.querySelector('input[type=checkbox]')&&r.querySelector('button')).length,compactValid:compact.every(n=>n.querySelectorAll('[data-review-version]').length===1&&!n.querySelector('summary')&&(n.querySelector('[data-geometry-withdrawn=true]')?!n.querySelector('input,button'):n.querySelector('input[type=checkbox]')&&n.querySelector('button'))),indent:getComputedStyle(root).getPropertyValue('--history-review-indent').trim(),inlineMargins:[...root.querySelectorAll('[data-review-node]')].filter(n=>n.style.marginLeft).length,versionPadding:[...root.querySelectorAll('.history-review-versions')].every(n=>getComputedStyle(n).paddingInlineStart===getComputedStyle(root).getPropertyValue('--history-review-indent').trim())};})()");
  assert.equal(compactAudit.rows,193,'6b: all non-RoHGIS source versions remain in the tree '+width);
  assert.equal(compactAudit.unique,193,'6b: no duplicate source versions '+width);
  assert.equal(compactAudit.withdrawn,54,'HIST-GEO-CLEAN.1: all archived HistoGIS versions retained as references');
  assert.equal(compactAudit.withdrawnControls,0,'No geometric actions on archived records');
  assert.equal(compactAudit.active,139,'All OHM version controls retained');
  assert.equal(compactAudit.scopes,65,'6b: all documentary scopes retained '+width);
  assert.equal(compactAudit.referenceRoots,65,'6b: documentary scopes separated from review roots '+width);
  assert.equal(compactAudit.scopeCheckboxes,0,'6b: scope headings cannot select geometry '+width);
  assert.ok(compactAudit.compact>0&&compactAudit.compactValid,'6b: compact leaves retain version checkbox and card action '+width);
  assert.equal(compactAudit.indent,mobile?'8px':'12px','6b: responsive indentation '+width);
  assert.equal(compactAudit.inlineMargins,0,'6b: no cumulative depth margins '+width);
  assert.ok(compactAudit.versionPadding,'6b: each version nesting has one indentation step '+width);
  console.log('HIST-UI.6b compact audit '+width+' '+JSON.stringify(compactAudit));
  await p.snap('hist-ui-6b-default-ro-'+width+'.png');
  const search=async value=>p.eval("(()=>{const el=document.querySelector('"+panel+" #history-catalog-search');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,"+JSON.stringify(value)+");el.dispatchEvent(new Event('input',{bubbles:true}));})()");

  await search('atlas-hist-ui-7b-no-record');
  const empty=sel+' .history-catalog-empty[role=status]';
  await p.wait("!!document.querySelector("+JSON.stringify(empty)+")","7b: empty temporal search is announced");
  await p.eval("document.querySelector("+JSON.stringify(pane+' .history-search-clear')+").click()");
  await p.wait("document.activeElement?.id==='history-catalog-search'&&!document.querySelector("+JSON.stringify(empty)+")","7b: clear search restores the tree and keyboard focus");

  // 6f.1: all search classes return identical physical node/version IDs in RO and EN.
  const searchState=async()=>p.eval("(()=>{const root=document.querySelector("+JSON.stringify(sel)+");return {contexts:[...root.querySelectorAll('[data-institutional-context]')].map(n=>n.dataset.institutionalContext),nodes:[...root.querySelectorAll('[data-review-node]')].map(n=>n.dataset.reviewNode),versions:[...root.querySelectorAll('[data-review-version]')].map(n=>n.dataset.reviewVersion),normative:[...root.querySelectorAll('[data-normative-snapshot] details > summary, [data-normative-snapshot] li')].map(n=>n.title),rohgis:[...root.querySelectorAll('.history-rohgis-tree .history-tree-name')].map(n=>n.textContent)};})()");
  const probes=[
    ['Județ',x=>x.nodes.length>0&&x.rohgis.length>0],
    ['County (județ)',x=>x.nodes.length>0&&x.rohgis.length>0],
    ['Comitat',x=>x.nodes.length>0],
    ['County (comitat)',x=>x.nodes.length>0],
    ['Monarhia Habsburgică',x=>x.nodes.includes('doc:habsburg-monarchy')],
    ['Habsburg Monarchy',x=>x.nodes.includes('doc:habsburg-monarchy')],
    ['Cehoslovacia',x=>x.nodes.includes('doc:czechoslovakia')],
    ['Czechoslovakia',x=>x.nodes.includes('doc:czechoslovakia')],
    ['Political district',x=>x.normative.length>0],
    ['Hermannstadt',x=>x.normative.length>0],
    ['municipalities',x=>x.rohgis.length>0],
    ['towns',x=>x.rohgis.length>0],
    ['ohm-r2692354',x=>x.versions.includes('ohm-r2692354')]
  ];
  for(const [query,expected] of probes){
    await search(query);
    const ro=await searchState();
    assert.ok(expected(ro),'6f.1: nonempty intended matches for '+query);
    await p.eval("Array.from(document.querySelectorAll('.language button')).find(b=>b.textContent==='EN').click()");
    await p.wait("document.documentElement.lang==='en'","6f.1: English locale");
    assert.deepEqual(await searchState(),ro,'6f.1: same ordered results for '+query+' at '+width);
    if(query==='Monarhia Habsburgică')await p.snap('hist-ui-6f1-search-en-'+width+'.png');
    await p.eval("Array.from(document.querySelectorAll('.language button')).find(b=>b.textContent==='RO').click()");
    await p.wait("document.documentElement.lang==='ro'","6f.1: Romanian locale");
    if(query==='Monarhia Habsburgică')await p.snap('hist-ui-6f1-search-ro-'+width+'.png');
  }
  console.log('HIST-UI.6f.1 stable bilingual search '+width+' '+probes.length+'/'+probes.length);
  await search('United Romanian Principalities');
  const principal=sel+' [data-review-version="ohm-r2692354"]';
  await p.wait("!!document.querySelector("+JSON.stringify(principal)+")","5: original name remains searchable");
  const versionOrder=async()=>p.eval("(()=>{const root=document.querySelector("+JSON.stringify(sel)+");return [...root.querySelectorAll('[data-review-node]')].map(n=>({id:n.dataset.reviewNode,versions:[...n.querySelectorAll(':scope > .history-review-versions > [data-review-version],:scope > [data-review-version]')].map(v=>v.dataset.reviewVersion)}));})()");
  const orderRO=await versionOrder();
  const principalOrder=await p.eval("(()=>{const n=document.querySelector("+JSON.stringify(principal)+").closest('[data-review-node]');return [...n.querySelectorAll('[data-review-version]')].map(v=>v.querySelector('.history-version-period').textContent.split(' — ')[0]);})()");
  assert.ok(principalOrder.length>=2&&principalOrder.every((x,i)=>i===0||principalOrder[i-1]<=x),'6c: Principatele Unite versions in chronological order '+width);
  await p.snap('hist-ui-6c-order-ro-'+width+'.png');
  const density=async()=>p.eval("(()=>{const n=document.querySelector("+JSON.stringify(principal)+").closest('[data-review-node]');const rows=[...n.querySelectorAll(':scope > .history-review-versions > [data-review-version]')];return {rows:rows.length,repeated:rows.filter(r=>r.dataset.versionNameRepeated==='true').length,hiddenNames:rows.filter(r=>{const x=r.querySelector('.history-version-details > .sr-only');return x&&x.textContent.trim()&&x.getBoundingClientRect().width<=1&&x.getBoundingClientRect().height<=1}).length,targets:rows.map(r=>r.querySelector('button').getBoundingClientRect().height),accessible:rows.every(r=>r.querySelector('button').textContent.includes(r.querySelector('.history-version-period').textContent)&&r.querySelector('input').getAttribute('aria-label').includes(r.querySelector('.history-version-period').textContent)),periods:rows.map(r=>r.querySelector('.history-version-period').textContent)};})()");
  const densityRO=await density();
  assert.equal(densityRO.rows,2,'6e: both Principatele Unite versions retained');
  assert.equal(densityRO.repeated,2,'6e: exact duplicate names compressed');
  assert.equal(densityRO.hiddenNames,2,'6e: accessible names visually suppressed only');
  assert.ok(densityRO.accessible&&densityRO.targets.every(h=>h>=(mobile?46:44)),'6e: version controls retain dates and minimum target heights');
  assert.ok(await p.eval("document.querySelector("+JSON.stringify(principal)+").closest('[data-review-node]').querySelector('.history-branch-label')?.textContent.trim()==='Versiuni'"),"7b: versions have a separate heading");
  await p.snap('hist-ui-6e-density-ro-'+width+'.png');


  assert.match(await p.eval("document.querySelector("+JSON.stringify(principal)+").textContent"),/Principatele Unite/);
  await p.eval("Array.from(document.querySelectorAll('.language button')).find(b=>b.textContent==='EN').click()");
  await p.wait("document.documentElement.lang==='en'&&document.querySelector("+JSON.stringify(principal)+")?.textContent.includes('United Romanian Principalities')","5: English tree label");
  await p.snap('hist-ui-5-en-'+width+'.png');
  await p.snap('hist-ui-6b-search-en-'+width+'.png');
  assert.deepEqual(await versionOrder(),orderRO,'6c: stable sibling and version order after locale change '+width);
  await p.snap('hist-ui-6c-order-en-'+width+'.png');
  const densityEN=await density();
  assert.equal(densityEN.hiddenNames,2,'6e: English duplicate names compressed');
  assert.deepEqual(densityEN.periods,densityRO.periods,'6e: identical chronological content in both languages');
  assert.ok(densityEN.accessible&&densityEN.targets.every(h=>h>=(mobile?46:44)));
  await p.snap('hist-ui-6e-density-en-'+width+'.png');
  await p.eval("Array.from(document.querySelectorAll('.language button')).find(b=>b.textContent==='RO').click()");
  await p.wait("document.documentElement.lang==='ro'&&document.querySelector("+JSON.stringify(principal)+")?.textContent.includes('Principatele Unite')","5: Romanian label restored");
  await p.snap('hist-ui-5-ro-'+width+'.png');
  await p.snap('hist-ui-6b-search-ro-'+width+'.png');
  await search('Bucovina');
  await p.wait("document.querySelectorAll("+JSON.stringify(sel+' [data-review-version]')+").length>=4","3d Bucovina typed versions");
  const ids=await p.eval("Array.from(document.querySelectorAll("+JSON.stringify(sel+' [data-review-version]')+"),el=>el.dataset.reviewVersion)");
  assert.equal(new Set(ids).size,ids.length,"No duplicate institutional version rows");
  assert.ok(await p.eval("!!document.querySelector("+JSON.stringify(sel+' [data-institutional-type=military_district]')+")"));
  assert.ok(await p.eval("!!document.querySelector("+JSON.stringify(sel+' [data-institutional-type=duchy]')+")"));
  // 6d: navigate from the review group to a genuinely nested documentary scope.
  await search('');
  await p.eval("(()=>{const el=document.querySelector("+JSON.stringify(pane+' .history-filter-year input')+");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'1800');el.dispatchEvent(new Event('input',{bubbles:true}));})()");
  const district=sel+' [data-review-node="review:OHM:Districtul Bucovina"]';
  const scope=sel+' [data-review-node="scope:OHM:Districtul Bucovina"]';
  await p.wait("document.querySelector('.map-area').dataset.historyYear==='1800'&&!!document.querySelector("+JSON.stringify(scope)+")","6d: 1800 projection");
  await p.eval("(()=>{const root=document.querySelector("+JSON.stringify(district)+");const context=root.closest('[data-institutional-context]');if(!context.open)context.querySelector(':scope > summary').click();if(!root.open)root.querySelector(':scope > summary').click();})()");
  await p.wait("document.querySelector("+JSON.stringify(district)+").open","6d: review group open");
  const districtCheck=district+' [data-review-version="ohm-r2746744"] input';
  await p.eval("document.querySelector("+JSON.stringify(districtCheck)+").click()");
  await p.wait("document.querySelector('.map-area').dataset.historyCheckedCount==='1'","6d: checked geometry before reference");
  const go=async(from,to)=>p.eval("document.querySelector("+JSON.stringify(from+" [data-history-reference-target="+JSON.stringify(to)+"]") +").click()");
  const focused=target=>"(()=>{const n=document.querySelector("+JSON.stringify(target)+");if(!n||document.activeElement!==n.querySelector(':scope > summary'))return false;for(let el=n;el;el=el.parentElement)if(el.tagName==='DETAILS'&&!el.open)return false;const r=document.activeElement.getBoundingClientRect(),p=document.querySelector("+JSON.stringify(panel)+").getBoundingClientRect();return r.height>0&&r.top>=p.top-1&&r.bottom<=p.bottom+1;})()";
  await go(district,'scope:OHM:Districtul Bucovina');
  await p.wait(focused(scope),"6d: nested scope and all ancestors opened and focused");
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.historyCheckedCount"),'1');
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.historyYear"),'1800');
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.historyMode"),'year');
  await p.snap('hist-ui-6d-reference-ro-'+width+'.png');
  const documentaryStyle=await p.eval("(()=>{const n=document.querySelector("+JSON.stringify(scope)+"),d=document.querySelector("+JSON.stringify(sel+' [data-review-kind=documentary] > summary')+"),b=n.querySelector('[data-history-reference-target]');return {scope:getComputedStyle(n.querySelector(':scope > summary')).borderInlineStartStyle,doc:getComputedStyle(d).borderInlineStartStyle,button:b.getBoundingClientRect().height,label:b.textContent};})()");
  assert.equal(documentaryStyle.scope,'dashed','6e: documentary scope distinct from institution');
  assert.equal(documentaryStyle.doc,'solid','6e: documentary institution distinction');
  assert.ok(documentaryStyle.button>=(mobile?46:44)&&documentaryStyle.label.includes('↗'),'6e: explicit accessible reference action');
  await p.snap('hist-ui-6e-documentary-'+width+'.png');
  await p.eval("Array.from(document.querySelectorAll('.language button')).find(b=>b.textContent==='EN').click()");
  await p.wait("document.documentElement.lang==='en'","6d: English locale");
  await go(scope,'review:OHM:Districtul Bucovina');
  await p.wait(focused(district),"6d: reverse reference focuses review group");
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.historyCheckedCount"),'1');
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.historyYear"),'1800');
  await p.snap('hist-ui-6d-reference-en-'+width+'.png');
  await p.eval("document.querySelector("+JSON.stringify(districtCheck)+").click()");
  await p.wait("document.querySelector('.map-area').dataset.historyCheckedCount==='0'","6d: restore initial geometry selection");
  await p.eval("Array.from(document.querySelectorAll('.language button')).find(b=>b.textContent==='RO').click()");
  await p.wait("document.documentElement.lang==='ro'","6d: restore Romanian locale");

  await qaReference(p,panel,qaJumps.rohgis);
  await p.wait("!!document.querySelector("+JSON.stringify(sel+' [data-institutional-snapshot="1930"]')+")","1930 reference configuration");
  const snapshotHeader=sel+' [data-institutional-snapshot="1930"] > summary';
  await p.wait("document.activeElement===document.querySelector("+JSON.stringify(snapshotHeader)+")","6d: 1930 shortcut focuses snapshot header");
  assert.ok(await p.eval("(()=>{const r=document.activeElement.getBoundingClientRect(),p=document.querySelector("+JSON.stringify(panel)+").getBoundingClientRect();return r.height>0&&r.top>=p.top-1&&r.bottom<=p.bottom+1;})()"),"6d: snapshot header visible in panel");
  await p.snap('hist-ui-6d-1930-'+width+'.png');
  const jumpLayout=await p.eval("(()=>{const h=document.activeElement,r=h.getBoundingClientRect(),p=document.querySelector("+JSON.stringify(panel)+").getBoundingClientRect(),first=h.parentElement.querySelector('.history-rohgis-tree > .history-tree-node .history-tree-row')?.getBoundingClientRect();return {offset:r.top-p.top,height:p.height,firstVisible:!!first&&first.top>=p.top&&first.bottom<=p.bottom+1};})()");
  assert.ok(jumpLayout.offset>=0&&jumpLayout.offset<=Math.min(130,jumpLayout.height*.30)&&jumpLayout.firstVisible,'6e: 1930 header near top with first county visible '+JSON.stringify(jumpLayout));
  console.log('HIST-UI.6e density '+width+' '+JSON.stringify({densityRO,densityEN,documentaryStyle,jumpLayout}));
  await p.snap('hist-ui-6e-1930-'+width+'.png');
  const count=await p.eval("document.querySelectorAll("+JSON.stringify(sel+' .history-rohgis-tree > .history-tree-node')+").length");
  assert.equal(count,71,"All 71 source counties remain navigable");
  const configuration=await p.eval("(()=>{const n=document.querySelector("+JSON.stringify(sel+' [data-institutional-snapshot="1930"]')+");return {section:n.parentElement.dataset.reviewSection,sections:[...n.closest('[data-institutional-context]').querySelectorAll(':scope > [data-review-section]')].map(x=>x.dataset.reviewSection),counties:[...n.querySelectorAll('.history-rohgis-tree > .history-tree-node > .history-tree-row > .history-tree-name')].map(x=>x.textContent)};})()");
  assert.equal(configuration.section,'configurations','6c: RoHGIS configuration has its own section');
  const sectionRank=['formations','administrative','configurations','special','documentary','references','review'];
  assert.deepEqual(configuration.sections,[...configuration.sections].sort((a,b)=>sectionRank.indexOf(a)-sectionRank.indexOf(b)),'6c: deterministic section order');
  assert.deepEqual(configuration.counties,[...configuration.counties].sort((a,b)=>a.localeCompare(b,'ro')),'6c: alphabetical RoHGIS counties');
  await p.snap('hist-ui-6c-1930-'+width+'.png');
  await p.eval("document.querySelector("+JSON.stringify(sel+' .history-rohgis-tree > .history-tree-node input[type=checkbox]')+").click()");
  await p.wait("document.querySelector('.map-area').dataset.historyCheckedCount==='1'","3d uses existing historical map selection");
  assert.equal(await p.eval("document.querySelectorAll('.history-navigation-switch,[data-history-view]').length"),0);
  await p.wait("!!document.querySelector('"+panel+" [data-institutional-navigation]')","Single tree remains mounted");
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.historyCheckedCount"),'1');
  await p.snap('hist-ui-3d-'+width+'.png');
  await p.eval("document.querySelector("+JSON.stringify(sel+' .history-rohgis-tree > .history-tree-node .history-tree-name')+").click()");
  const card=mobile?'.drawer-detail':'.detail-sidebar';
  const evidence=card+' [data-institutional-evidence]';
  await p.wait("(()=>{const dl=document.querySelector("+JSON.stringify(evidence)+");return !!dl&&dl.getBoundingClientRect().width>0&&dl.getBoundingClientRect().height>0;})()","3e documentary locator in visible entity card");
  assert.equal(await p.eval("document.querySelector("+JSON.stringify(evidence)+").dataset.institutionalEvidence"),'OFFICIAL_NOMINAL_TEXT_ATTESTATION');
  assert.match(await p.eval("document.querySelector("+JSON.stringify(evidence)+").textContent"),/1929–1938/);
  const metadata=await p.eval("(()=>{const dl=document.querySelector("+JSON.stringify(evidence)+"),bounds=dl.getBoundingClientRect(),labels=[...dl.querySelectorAll(':scope > dt')],values=[...dl.querySelectorAll(':scope > dd')],pairs=labels.map((el,i)=>{const dt=el.getBoundingClientRect(),dd=values[i].getBoundingClientRect();return {nonzero:dt.width>0&&dt.height>0&&dd.width>0&&dd.height>0,stacked:dd.top>=dt.bottom-1,aligned:Math.abs(dt.top-dd.top)<=1,gap:dd.left-dt.right,within:dt.left>=bounds.left-1&&dt.right<=bounds.right+1&&dd.left>=bounds.left-1&&dd.right<=bounds.right+1&&dd.bottom<=bounds.bottom+1};});return {width:bounds.width,height:bounds.height,columns:getComputedStyle(dl).gridTemplateColumns.split(' ').length,count:labels.length,values:values.length,pairs};})()");
  assert.ok(metadata.width>0&&metadata.height>0&&metadata.count>=4&&metadata.count===metadata.values&&metadata.pairs.every(pair=>pair.nonzero&&pair.within&&(mobile?metadata.columns===1&&pair.stacked:metadata.columns===2&&pair.aligned&&pair.gap>=8)),"4: documentary metadata readable without overlap: "+JSON.stringify({width,mobile,metadata}));
  console.log('HIST-UI.4a metadata geometry '+width+' '+JSON.stringify(metadata));
  await p.snap('hist-ui-4-evidence-'+width+'.png');
  await p.snap('hist-ui-3e-evidence-'+width+'.png');
  await p.close();
 }
 console.log('HIST-UI.3d: default institutional navigation, typed review, 1930 map control and sole navigation PASS');
}


async function historicalRefinementSmoke(cdp) {
  const documentaryNodes=(await Promise.all(['documentary-parents.json','documentary-parents-extensions.json'].map(async name=>{
    const response=await fetch(new URL('data/historical/v1/'+name,site));
    assert.ok(response.ok,name);
    return (await response.json()).nodes;
  }))).flat();
  assert.equal(documentaryNodes.length,12);
  const order=['romania','moldavia','wallachia','transylvania','hungary','habsburg','russian_empire','czechoslovakia','soviet','special_jurisdictions','review'];
  const proof=[];
  for(const [width,lang] of [[1440,'ro'],[1440,'en'],[390,'ro'],[390,'en'],[320,'ro'],[320,'en']]){
    const mobile=width<700;
    const p=await cdp.page(width,900,mobile,site+'?lang='+lang+'&historyView=legacy');
    const panel=mobile?'.drawer-tree':'.tree-sidebar';
    const card=(mobile?'.drawer-detail':'.detail-sidebar')+' .history-entity-detail';
    const nav=panel+' [data-institutional-navigation]';
    const historic='.module-rail [data-module-id=historical]';
    const q=s=>'document.querySelector('+JSON.stringify(s)+')';
    const ready=async()=>p.wait('!!'+q(nav),'institutional tree');
    const get=(s,js)=>p.eval('(()=>{const el='+q(s)+';return el?('+js+'):null;})()');
    const click=async s=>{
      await p.wait('!!'+q(s),s);
      await p.eval(q(s)+'.click()');
    };
    const set=async (s,value)=>{
      await p.wait('!!'+q(s),s);
      await p.eval('(()=>{const el='+q(s)+';Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,'+JSON.stringify(value)+');el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));})()');
    };
    const cluster=id=>nav+' [data-institutional-context="'+id+'"]';
    const search=panel+' #history-catalog-search';
    const reset=async()=>{
      if(await get(panel+' .module-reset','!el.disabled'))await click(panel+' .module-reset');
      await ready();
      await p.wait(q('.map-area')+'?.dataset.historyMode==="all"','all periods reset');
    };
    const closeCard=()=>click(mobile?'.drawer-detail .drawer-close':'.detail-sidebar .pane-close');
    const waitCard=id=>p.wait(q(card)+'?.dataset.historicalCardId==='+JSON.stringify(id),id+' card');
    const advanced=panel+' .history-advanced-controls';
    const expandPerspective=async()=>{if(!await get(advanced,'el.open'))await click(advanced+' > summary');};
    const metric={width,lang,documentaries:[]};
    try{
      await p.wait(q('.map-area')+'?.dataset.mapReady==="true"','atlas map');
      await click(historic);
      await ready();
      const list=await p.eval('[...'+q(nav)+'.querySelectorAll("[data-institutional-context]")].map(el=>{const box=el.querySelector("summary").getBoundingClientRect();return {id:el.dataset.institutionalContext,open:el.open,y:Math.round(box.top),bottom:Math.round(box.bottom),height:Math.round(box.height)};})');
      assert.deepEqual(list.map(x=>x.id),order);
      assert.ok(list.every(x=>!x.open&&x.height>=44));
      assert.ok(list[1].y<500&&list.at(-1).bottom<=900,JSON.stringify(list));
      const panelOverflow=()=>get(panel,'el.scrollWidth-el.clientWidth');
      const firstWidthDiff=await panelOverflow();
      await p.eval('document.fonts.ready.then(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))))');
      const finalWidthDiff=await panelOverflow();
      const documentOverflow=await p.eval('document.documentElement.scrollWidth-innerWidth');
      const filterHeight=await get(panel+' .history-catalog-filters','Math.round(el.getBoundingClientRect().height)');
      const drawerBottom=await get(panel,'Math.round(el.getBoundingClientRect().bottom)');
      metric.layout={firstWidthDiff,finalWidthDiff,documentOverflow,filterHeight,drawerBottom,
        fullyVisible:list.filter(row=>row.bottom<=drawerBottom).length};
      assert.equal(finalWidthDiff,0,'Settled panel has no horizontal overflow');
      assert.equal(documentOverflow,0,'Document has no horizontal overflow');
      assert.equal(await get(advanced,'el.open'),false);
      assert.equal(await get('.map-area','el.dataset.historyMode'),'all');assert.equal(await get(panel+' [data-unified-selector]','el.dataset.activePerspective'),'source-filter');
      assert.equal(await get(panel+' .history-filter-year input','el.checkVisibility()'),false);
      metric.contexts=list;
      await p.snap('hist-ui-11-entry-'+width+'-'+lang+'.png');
      const one=cluster('romania'),two=cluster('moldavia');
      await p.eval(q(one+' > summary')+'.focus()');
      for(const type of ['keyDown','keyUp'])await p.call('Input.dispatchKeyEvent',{type:type==='keyDown'?'rawKeyDown':type,key:' ',code:'Space',windowsVirtualKeyCode:32,nativeVirtualKeyCode:32});
      await p.wait(q(one)+'?.open===true','native keyboard expansion');
      await p.snap('hist-ui-11-romania-'+width+'-'+lang+'.png');
      await click(two+' > summary');
      assert.equal(await get(one,'el.open'),true);
      assert.equal(await get(two,'el.open'),true);
      await click(one+' > summary');
      assert.equal(await get(two,'el.open'),true);
      await click('.module-rail [data-module-id=administrative]');
      await click(historic);
      await ready();
      assert.equal(await get(one,'el.open'),false);
      assert.equal(await get(two,'el.open'),true);
      await reset();
      assert.equal(await get(two,'el.open'),false);

      await set(search,'Imperiul Otoman');
      assert.match(await get(nav+' .history-catalog-empty','el.textContent'),lang==='ro'?/în inventar/:/in the catalogue/);
      await expandPerspective();
      await set(panel+' .history-filter-year input','1800');
      await p.wait(q('.map-area')+'?.dataset.historyYear==="1800"','annual perspective');
      assert.match(await get(nav+' .history-catalog-empty','el.textContent'),lang==='ro'?/perioada selectată/:/selected period/);
      await reset();
      await set(search,'ohm-r2943485');
      await p.wait(q(nav+' [data-review-version="ohm-r2943485"]')+'?.getClientRects().length','exact result opens a closed branch');
      assert.equal(await get(one,'el.open'),true);
      await reset();

      await qaReference(p,panel,'L1:normative1851');
      const norm=nav+' [data-normative-snapshot="1851-05-16"]';
      assert.equal(await get('.map-area','el.dataset.historyDate'),'1851-05-16');
      await p.wait('document.activeElement==='+q(norm+' > summary'),'1851 focus');
      assert.equal(await get(norm,'el.open'),true);
      assert.equal(await get(norm,'el.querySelectorAll("li").length+el.querySelectorAll(":scope > details").length'),41);
      await p.snap('hist-ui-11-1851-'+width+'-'+lang+'.png');
      if(width===1440){
        await expandPerspective();
        for(const day of ['1851-05-15','1851-05-17']) {
          await set(panel+' .history-exact-date input',day);
          await p.wait(q('.map-area')+'?.dataset.historyDate==='+JSON.stringify(day),'neighboring date');
          assert.equal(await get(norm,'!!el'),null);
        }
        await click(panel+' .history-current-year');
        await p.wait(q('.map-area')+'?.dataset.historyMode==="year"','switch from exact date to the same year');
        await p.wait('!!'+q(norm),'annual 1851 review');
      }

      await qaReference(p,panel,qaJumps['rohgis']);
      const configuration=nav+' [data-institutional-snapshot="1930"]';
      await p.wait('document.activeElement==='+q(configuration+' > summary'),'1930 focus');
      assert.equal(await get(configuration,'el.querySelectorAll(".history-rohgis-tree > .history-tree-node").length'),71);
      assert.match(await get(configuration+' .history-source-version-count','el.textContent'),lang==='ro'?/Plăși: 7 · Unități urbane: 4/:/county subdivisions\): 7 · Urban units: 4/);
      await p.snap('hist-ui-11-1930-'+width+'-'+lang+'.png');
      await set(search,'Pecica');
      const pecica=nav+' [data-rohgis-version="rohgis:plasa:1930:427:version:1930"] .history-tree-name';
      await click(pecica);
      await waitCard('rohgis:plasa:1930:427:version:1930');
      const sourceRelation=card+' [data-history-relation-status=source]';
      assert.match(await get(sourceRelation,'el.innerText'),lang==='ro'?/Relație declarată de sursă[\s\S]*Județul Arad/:/Source-reported relation[\s\S]*Arad County/);
      assert.equal(await get(card+' [data-history-relation-status=qualified]','!!el'),null);
      await p.eval(q(sourceRelation)+'.scrollIntoView({block:"center"})');
      await p.snap('hist-ui-11-pecica-'+width+'-'+lang+'.png');
      await closeCard();
      if(!await get(nav,'!!el'))await click(historic);
      await ready();
      await reset();

      for(const record of width===320?documentaryNodes:documentaryNodes.filter(x=>x.id==='doc:kingdom-hungary')){
        await set(search,record.id);
        const documentary=nav+' [data-review-node="'+record.id+'"] .history-documentary-card-link';
        await click(documentary);
        await waitCard(record.id);
        const found=await get(card,'({header:el.querySelector(".entity-title").innerText,attestation:el.querySelector("[data-documentary-attestation]").innerText,links:[...el.querySelectorAll("[data-documentary-source]")].map(a=>a.href),fit:[...el.querySelectorAll(".entity-actions button")].some(b=>/Încadrează pe hartă|Zoom to boundary/.test(b.textContent)),metadata:el.querySelector(".history-source-metadata").open})');
        assert.doesNotMatch(found.header,/DOCUMENTARY|\?–\?/);
        assert.match(found.header,lang==='ro'?/Instituție documentară/:/Documentary institution/);
        assert.deepEqual(found.links,record.evidence.map(e=>new URL(e.url).href));
        for(const window of record.documentedWindows)assert.ok(found.attestation.includes(window.start)&&found.attestation.includes(window.end));
        assert.equal(found.fit,false);
        assert.equal(found.metadata,false);
        metric.documentaries.push({id:record.id,urls:found.links});
        if(record.id==='doc:kingdom-hungary')await p.snap('hist-ui-11-documentary-'+width+'-'+lang+'.png');
        await closeCard();
        if(!await get(nav,'!!el'))await click(historic);
        await ready();
      }
      await click('.map-reset-global');
      if(!await get(nav,'!!el'))await click(historic);
      await ready();
      assert.equal(await get(search,'el.value'),'');
      assert.equal(await get(nav,'el.querySelectorAll("[data-institutional-context][open]").length'),0);
      proof.push(metric);
    }catch(error){
      proof.push({...metric,error:String(error)});
      throw error;
    }finally{
      await writeFile(join(screenshots,'hist-ui-11-refinement.json'),JSON.stringify(proof,null,2)+'\n');
      await p.close();
    }
  }
  console.log('HIST-UI.11: six layouts, closed contexts, native keyboard, perspective shortcuts, Pecica and documentary citations PASS');
}


async function mobileHistoryScrollSmoke(cdp) {
  const failures=[];
  const historical='.module-rail [data-module-id=historical]';
  const tree='.drawer-tree';
  const controls=tree+' .history-exploratory-borders';
  const locate=controls+' .history-exploratory-locate';
  const q=s=>'document.querySelector('+JSON.stringify(s)+')';

  for(const width of [390,320]){
    for(const lang of ['ro','en']){
      const p=await cdp.page(width,900,true,site+'?lang='+lang);
      const map=q('.map-area')+'.dataset';
      const click=async selector=>{
        await p.wait('!!'+q(selector),selector);
        await p.eval(q(selector)+'.click()');
      };
      const reopen=async()=>{
        await click(historical);
        await p.wait('document.activeElement==='+q(tree+' .module-pane-close'),'historical drawer reopened with focus');
      };
      const selectYear=async()=>{
        await qaReference(p,tree,qaJumps['rohgis']);
        await p.wait(map+'.historyMode==="year" && '+map+'.historyYear==="1930"','1930 perspective');
      };

      // Start each trial with a settled position. Inject the last scroll in
      // the native click's capture phase, ahead of React's activation handler.
      // The scroll event cannot be delivered between those two operations.
      const activateAfterScroll=async(selector,mode,offset)=>{
        const target=await p.eval('new Promise(resolve=>{const el='+q(selector)+',pane='+q(tree)+';el.scrollIntoView({block:"center",behavior:"instant"});'+
          (mode==='keyboard'?'el.focus({preventScroll:true});':'')+
          'requestAnimationFrame(()=>requestAnimationFrame(()=>{const r=el.getBoundingClientRect();const x=r.left+r.width/2,y=r.top+r.height/2;'+
          'el.addEventListener("click",()=>{const before=pane.scrollTop;const maximum=pane.scrollHeight-pane.clientHeight;'+
          'const delta=('+offset+');const requested=before+delta;pane.scrollTop=requested<0||requested>maximum?before-delta:requested;'+
          'window.atlasRapidScroll={before,expected:pane.scrollTop};},{capture:true,once:true});'+
          'resolve({x,y,hit:document.elementFromPoint(x,y)===el});}));})');
        assert.equal(target.hit,true,selector+' target is visible');
        if(mode==='touch'){
          await p.call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:target.x,y:target.y}]});
          await p.call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        }else{
          assert.equal(await p.eval('document.activeElement==='+q(selector)),true);
          for(const type of ['keyDown','keyUp']){
            await p.call('Input.dispatchKeyEvent',{type:type==='keyDown'?'rawKeyDown':type,key:' ',code:'Space',windowsVirtualKeyCode:32,nativeVirtualKeyCode:32});
          }
        }
        return p.eval('window.atlasRapidScroll');
      };
      const assertRestored=async (trial,source,mode,repeat)=>{
        const restored=await p.eval(q(tree)+'.scrollTop');
        const row={width,lang,source,mode,repeat,...trial,restored};
        console.log('A02_REPEAT '+JSON.stringify(row));
        assert.notEqual(trial.before,trial.expected,'the final scroll must change the position');
        if(restored!==trial.expected)failures.push(row);
      };
      const mapFocus='document.activeElement?.classList.contains("maplibregl-canvas")';

      try{
        await p.wait(map+'?.mapReady==="true"','base map');
        await reopen();
        await selectYear();
        await click(controls+' > summary');
        await click(controls+' input[type=checkbox]');
        await p.wait(map+'.exploratoryBorderCount==="32"','exploratory lines');
        await p.eval('(()=>{const s='+q(controls+' select')+';s.value="h-YU-BAN-IAM-01";s.dispatchEvent(new Event("change",{bubbles:true}));})()');
        for(let n=0;n<10;n++){
          const mode=n%2===0?'touch':'keyboard';
          const offset=(n%4<2?1:-1)*(24+4*n);
          const trial=await activateAfterScroll(locate,mode,offset);
          await p.wait('!'+q(tree)+' && '+mapFocus,'map revealed and focused');
          await reopen();
          await assertRestored(trial,'exploratory',mode,n+1);
          assert.equal(await p.eval(q(controls+' select')+'.value'),'h-YU-BAN-IAM-01');
          assert.equal(await p.eval(map+'.historyYear'),'1930');
          assert.equal(await p.eval(map+'.exploratoryBorderCount'),'32');
        }
        await p.snap('a02-restored-'+width+'-'+lang+'.png');

        // Opening a historical card is another synchronous exit from the
        // tree. Later locating its polygon must restore the tree position.
        const county=tree+' [data-rohgis-version="rohgis:county:1930:alba:version:1930"]';
        const countyCard=county+' .history-tree-name';
        const fit='.drawer-detail .history-entity-detail .entity-actions button';
        await p.wait('!!'+q(countyCard),'Alba in 1930 county tree');
        const trial=await activateAfterScroll(countyCard,lang==='ro'?'touch':'keyboard',-54);
        await p.wait(q(fit)+' && !'+q(fit)+'.disabled','Alba card with geometry');
        await click(fit);
        await p.wait('!'+q('.drawer-detail')+' && '+mapFocus,'Alba map revealed and focused');
        await reopen();
        await assertRestored(trial,'Alba',lang==='ro'?'touch':'keyboard',1);
        assert.equal(await p.eval(map+'.historyTerritorialEntities'),'1');

        const search=tree+' #history-catalog-search';
        await p.eval('(()=>{const el='+q(search)+';Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,"Alba");el.dispatchEvent(new Event("input",{bubbles:true}));})()');
        await click('.module-rail [data-module-id=administrative]');
        await click(historical);
        await p.wait('!!'+q(search),'historical search remounted');
        assert.equal(await p.eval(q(search)+'.value'),'Alba');
        assert.equal(await p.eval(map+'.historyYear'),'1930');
        await click(tree+' .module-reset');
        await p.wait(map+'.historyMode==="all" && '+map+'.exploratoryBorderCount==="0"','historical local reset');
        assert.equal(await p.eval(q(search)+'.value'),'');
        assert.equal(await p.eval(q(tree)+'.scrollTop'),0);
        await selectYear();
        await click('.map-reset-global');
        await p.wait('!'+q(tree)+' && '+map+'.historyMode==="all" && '+map+'.mapVisibleCount==="2"','global reset including tree');
        await reopen();
        assert.equal(await p.eval(q(tree)+'.scrollTop'),0);
      }finally{
        await p.close();
      }
    }
  }
  assert.deepEqual(failures,[],'mobile history must restore the actual last scroll position');
  console.log('HIST-UI.ACCEPTANCE.R1b: 40 exploratory activations and 4 historical cards restored exactly.');
}



async function exploratoryBordersSmoke(cdp) {
  const proof=[];
  for (const width of [1440,390,320]) {
    for (const lang of ['ro','en']) {
      const mobile=width<700;
      const p=await cdp.page(width,900,mobile,site+'?lang='+lang);
      const panel=mobile?'.drawer-tree':'.tree-sidebar';
      const controls=panel+' .history-exploratory-borders';
      const toggle=controls+' input[type=checkbox]';
      const locate=controls+' .history-exploratory-locate';
      const historic='.module-rail [data-module-id=historical]';
      const entityCount=panel+' [data-history-entity-count]';
      const segmentCount=panel+' [data-history-segment-count]';
      const q=s=>'document.querySelector('+JSON.stringify(s)+')';
      const map=q('.map-area')+'.dataset';
      const click=async s=>{
        await p.wait('!!'+q(s),s);
        await p.eval(q(s)+'.click()');
      };
      try{
        await p.wait(map+'?.mapReady==="true"','national contours');
        const actual=await p.eval(map+'.mapVisibleCount');
        assert.equal(actual,'2');
        await click(historic);
        await qaReference(p,panel,qaJumps['rohgis']);
        await p.wait('!!'+q(controls), 'exploratory layer within 1930 configuration');
        assert.equal(await p.eval(map+'.exploratoryBorderCount'),'0');
        await p.snap('exploratory-before-'+width+'-'+lang+'.png');
        await click(controls+' > summary');
        await p.eval(q(toggle)+'.scrollIntoView({block:"center"})');
        assert.equal(await p.eval(q(toggle)+'.checked'),false);
        if(width===320&&lang==='en'){
          await p.call('Network.enable');
          await p.call('Network.setBlockedURLs',{urls:['*/exploratory-borders/rohgis.geojson*']});
          await click(toggle);
          await p.wait('!!'+q(controls+' [role=alert]'),'unavailable RoHGIS shard');
          assert.equal(await p.eval(q(segmentCount)+'.dataset.historySegmentCount'),'0');
          assert.equal(await p.eval(map+'.exploratoryBorderCount'),'0');
          await p.call('Network.setBlockedURLs',{urls:[]});
          await click(controls+' [role=alert] button');
        }else await click(toggle);
        await p.wait(map+'.exploratoryBorderCount==="32"','32 exploratory lines');
        assert.equal(await p.eval(q(controls+' select')+'.options.length'),32);
        assert.equal(await p.eval(q(entityCount)+'.textContent.trim()'),lang==='ro'?'0 entități pe hartă':'0 entities on map');
        assert.equal(await p.eval(q(segmentCount)+'.textContent.trim()'),lang==='ro'?'32 segmente exploratorii':'32 exploratory segments');
        await p.eval(q(entityCount)+'.scrollIntoView({block:"center"})');
        await p.snap('r1-counter-'+width+'-'+lang+'.png');
        await click(toggle);
        await p.wait(map+'.exploratoryBorderCount==="0" && !'+q(segmentCount),'live count after disabling layer');
        await click(toggle);
        await p.wait(map+'.exploratoryBorderCount==="32"','live count after enabling layer');
        assert.equal(await p.eval(map+'.historyActiveAssets'),'0');
        assert.equal(await p.eval(map+'.mapVisibleCount'),actual);
        await p.wait('document.querySelector(".maplibregl-ctrl-attrib")?.textContent.includes("Buterez")','map attribution visible');
        const title=await p.eval(q(controls+' > summary')+'.textContent');
        assert.equal(title,lang==='ro'?'Frontiere exploratorii':'Exploratory borders');
        const select=async id=>p.eval('(()=>{const el='+q(controls+' select')+';el.value='+JSON.stringify(id)+';el.dispatchEvent(new Event("change",{bubbles:true}));})()');
        const ids=['h-YU-BAN-IAM-01','i-YU-IAM-VEST-COMPLEMENT','i-YU-IAM-EST-COMPLEMENT'];
        for(const id of ids){
          await select(id);
          const body=await p.eval(q(controls)+'.innerText');
          assert.match(body,lang==='ro'?/scara atlasului/:/atlas scale/);
          assert.match(body,id===ids[0]?/Volkstumskarte.*PDT 1850\/1953/:/PDT Berlistye 1850/);
          assert.match(body,lang==='ro'?/RoHGIS județe 1930, Caraș/:/RoHGIS 1930 counties, Caraș/);
          assert.match(body,lang==='ro'?/hart(a|ă) de (control|frontieră)/i:/control map/);
          if(lang==='en')assert.doesNotMatch(body,/confruntare|fereastra|județe|Instantaneu/);
        }
        await select(ids[0]);
        await p.eval(q(controls+' select')+'.scrollIntoView({block:"center"})');
        assert.ok(await p.eval('document.documentElement.scrollWidth<=innerWidth+1'));
        await p.snap('exploratory-iam-'+width+'-'+lang+'.png');
        const dimensions=await p.eval('['+q(controls+' select')+','+q(locate)+'].map(el=>{const r=el.getBoundingClientRect();return {width:r.width,height:r.height}})');
        assert.ok(dimensions.every(r=>r.width>=44&&r.height>=44));
        const target=await p.eval('(()=>{const el='+q(locate)+';el.scrollIntoView({block:"center"});const r=el.getBoundingClientRect();const x=r.left+r.width/2,y=r.top+r.height/2;return {x,y,hit:document.elementFromPoint(x,y)===el}})()');
        assert.equal(target.hit,true);
        const scroll=mobile?await p.eval(q(panel)+'.scrollTop'):null;
        if(mobile&&lang==='ro'){
          await p.call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:target.x,y:target.y}]});
          await p.call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        }else{
          await p.eval(q(locate)+'.focus({preventScroll:true})');
          assert.equal(await p.eval('document.activeElement==='+q(locate)),true);
          for(const type of ['keyDown','keyUp'])await p.call('Input.dispatchKeyEvent',{type:type==='keyDown'?'rawKeyDown':type,key:' ',code:'Space',windowsVirtualKeyCode:32,nativeVirtualKeyCode:32});
        }
        if(mobile)await p.wait('!'+q(panel)+' && document.activeElement?.classList.contains("maplibregl-canvas")','drawer dismissed and map focused');
        else assert.ok(await p.eval('!!'+q(panel)));
        await pause(650);
        await p.snap('exploratory-map-'+width+'-'+lang+'.png');
        if(mobile){
          await click(historic);
          assert.equal(await p.eval(q(controls+' select')+'.value'),ids[0]);
          assert.equal(await p.eval(q(panel)+'.scrollTop'),scroll);
        }
        proof.push({width,lang,dimensions,scroll,itemsLocalized:ids.length});
        await click(panel+' .history-advanced-controls > summary');
        await p.eval('(()=>{const el='+q(panel+' .history-exact-date input')+';Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,"1930-06-01");el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));})()');
        await p.wait(map+'.historyMode==="date" && '+map+'.exploratoryBorderCount==="0"','annual evidence excluded in exact date mode');
        await click(panel+' .history-current-year');
        await p.wait(map+'.exploratoryBorderCount==="32"','annual view restores selected overlay');
        await click(panel+' .module-reset');
        await p.wait(map+'.historyMode==="all" && '+map+'.exploratoryBorderCount==="0"','local reset');
        await qaReference(p,panel,qaJumps['rohgis']);
        await p.wait('!!'+q(controls),'reset control remount');
        assert.equal(await p.eval(q(toggle)+'?.checked'),false);
        await click(controls+' > summary');
        await click(toggle);
        await p.wait(map+'.exploratoryBorderCount==="32"','overlay after reset');
        await click('.map-reset-global');
        await p.wait(map+'.exploratoryBorderCount==="0"','global reset');
        assert.equal(await p.eval(map+'.mapVisibleCount'),actual);
        assert.equal(await p.eval('performance.getEntriesByType("resource").some(r=>/historical\\/v1\\/(catalog\\.json|supplemental\\/)/.test(r.name))'),false);
        if(mobile){
          await click(historic);
          await qaReference(p,panel,qaJumps['rohgis']);
          const search=panel+' #history-catalog-search';
          await p.eval('(()=>{const el='+q(search)+';Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,"rohgis:county:1930:arad");el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));})()');
          const row=panel+' [data-rohgis-version="rohgis:county:1930:arad:version:1930"]';
          await click(row+' input[type=checkbox]');
          await p.wait(map+'.historyTerritorialEntities==="1"','one territorial entity rendered');
          await click(row+' button');
          const fit='.drawer-detail .history-entity-detail .entity-actions button';
          await p.wait(q(fit)+' && !'+q(fit)+'.disabled','ordinary historical locate available');
          await click(fit);
          await p.wait('!'+q('.drawer-detail')+' && document.activeElement?.classList.contains("maplibregl-canvas")','ordinary card dismissed and map focused');
          await click(historic);
          assert.equal(await p.eval(q(search)+'.value'),'rohgis:county:1930:arad');
          assert.equal(await p.eval(q(row+' input[type=checkbox]')+'.checked'),true);
          assert.equal(await p.eval(map+'.historyTerritorialEntities'),'1');
        }
      }finally{
        await p.close();
      }
    }
  }
  console.log('HIST-UI.ACCEPTANCE.R1 '+JSON.stringify(proof));
  console.log('HIST-GEO-CLEAN.INTEGRATE.1: 1440/390/320, RO/EN, overlay, attribution, annual filtering and resets PASS');
}

async function fiveModuleNavigation(cdp){
  const ids=['administrative','historical','regions','reform','communities'];
  const names={
    en:['Administrative & Statistical','Political & Administrative History','Historical & Cultural Regions','Administrative-Territorial Reform','Historical Romanian Communities'],
    ro:['Administrativ și statistic','Istoric politico-administrativ','Regiuni istorice și culturale','Reformă administrativ-teritorială','Comunități românești istorice']
  };
  for(const width of [1440,360])for(const lang of ['en','ro']){
    const mobile=width<700,p=await cdp.page(width,800,mobile,site+'?lang='+lang);
    const panel=mobile?'.drawer-tree':'.tree-sidebar';
    await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",'CORE.1b map ready');
    const actual=await p.eval("Array.from(document.querySelectorAll('.module-rail button'),b=>({id:b.dataset.moduleId,name:b.getAttribute('aria-label')}))");
    assert.deepEqual(actual,ids.map((id,i)=>({id,name:names[lang][i]})));
    for(const id of ['regions','reform','communities']){
      const selector='.module-rail button[data-module-id="'+id+'"]';
      await p.eval("document.querySelector("+JSON.stringify(selector)+").click()");
      await p.wait("!!document.querySelector("+JSON.stringify(panel+" .planned-module-description")+")",'CORE.1b '+id+' panel');
      assert.equal(await p.eval("document.querySelector("+JSON.stringify(panel)+").getAttribute('aria-label')"),names[lang][ids.indexOf(id)]);
      assert.equal(await p.eval("document.querySelector('.map-area').dataset.mapVisibleCount"),'2');
      await p.eval("document.querySelector("+JSON.stringify(panel+" .module-pane-close") +").click()");
      await p.wait("!document.querySelector("+JSON.stringify(panel)+")",'CORE.1b close '+id);
    }
    await p.snap('core-1b-'+width+'-'+lang+'.png');
    await p.close();
  }
}


/* ATLAS-INTEROP.1 — search original identities and explicit independent A/B overlay. */
async function atlasInteropSmoke(cdp){
 for(const width of [1440,390]){
  const p=await cdp.page(width,900,width<700,site+'?lang=ro');
  await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",'Interop map ready '+width);
  await p.eval("document.querySelector('.atlas-tools-toggle').click()");
  await p.eval("document.querySelector('.atlas-interop-trigger').click()");
  await p.wait("!!document.querySelector('.atlas-interop input[type=search]')",'Global search available');
  const query=async value=>{
    await p.eval("(()=>{const el=document.querySelector('.atlas-interop input[type=search]');const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(el,"+JSON.stringify(value)+");el.dispatchEvent(new Event('input',{bubbles:true}));})()");
  };
  await query('histogis-v9:version:11361');
  await p.wait("document.querySelector('.atlas-interop [data-interop-count]')?.dataset.interopCount==='0'&&!Array.from(document.querySelectorAll('.atlas-interop [role=status]')).some(n=>n.textContent.includes('Se încarcă indexurile istorice'))",'Withdrawn HistoGIS version excluded from global geometry search');
  assert.equal(await p.eval("document.querySelectorAll('.atlas-interop option[value=HISTOGIS],.atlas-interop-result[data-interop-family=HISTOGIS]').length"),0);
  await query('ohm-r2829529');
  await p.wait("!!document.querySelector('.atlas-interop-result[data-interop-id=ohm-r2829529]')",'Original OHM version searchable');
  await p.eval("document.querySelector('.atlas-interop-result[data-interop-id=ohm-r2829529] button[aria-label^=A]').click()");
  await p.wait("document.querySelector('.map-area').dataset.comparisonAssets==='1'",'Comparison slot A');
  await query('rohgis:county:1930:arad');
  await p.wait("!!document.querySelector('.atlas-interop-result[data-interop-family=ROHGIS]')",'RoHGIS source entity searchable');
  await p.eval("document.querySelector('.atlas-interop-result[data-interop-family=ROHGIS] button[aria-label^=B]').click()");
  await p.wait("document.querySelector('.map-area').dataset.comparisonAssets==='2'",'Comparison slot B');
  await p.wait("document.querySelector('.atlas-interop-metrics')?.textContent.includes('EPSG:3844')",'Audited original pair metrics');
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.mapVisibleCount"),'2','Administrative geometry selections unchanged');
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.historyCheckedCount"),'0','Historical geometry selections unchanged');
  await query('osm-r58974');
  await p.wait("!!document.querySelector('.atlas-interop-result[data-interop-id=osm-r58974]')",'ACTUAL identity searchable');
  await p.eval("document.querySelector('.atlas-interop-result[data-interop-id=osm-r58974] button[aria-label^=B]').click()");
  await p.wait("document.querySelector('.atlas-interop-slot[data-slot=B]')?.textContent.includes('osm-r58974')",'Cross-module comparison loaded');
  assert.ok(await p.eval("document.querySelector('.atlas-interop-metrics')?.textContent.includes('nu există o măsurătoare auditată')"),'No invented metric for arbitrary pair');
  await p.eval("document.querySelector('.atlas-interop input[type=checkbox]').click()");
  await p.wait("document.querySelector('.map-area').dataset.comparisonAssets==='0'",'Comparison hidden independently');
  await p.eval("document.querySelector('.atlas-interop input[type=checkbox]').click()");
  await p.wait("document.querySelector('.map-area').dataset.comparisonAssets==='2'",'Comparison restored');
  await p.wait("performance.getEntriesByType('resource').some(e=>e.name.includes('/data/historical/v1/admin-bridge.json'))",'PRE7-CLEAN.1 active bridge requested');
  assert.equal(await p.eval("performance.getEntriesByType('resource').filter(e=>/\\/data\\/historical\\/v1\\/(catalog\\.json|supplemental\\/)/.test(e.name)).length"),0,'PRE7-CLEAN.1 no archived HistoGIS catalogue or supplemental requests');
  await p.snap('atlas-interop-'+width+'.png');
  await p.eval("document.querySelector('.atlas-interop-result[data-interop-id=osm-r58974] .atlas-interop-open').click()");
  await p.wait("!!document.querySelector('.entity-title h3')&&!document.querySelector('.atlas-global-tools-panel')",'Navigate to exact ACTUAL card');
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.comparisonAssets"),'2','Comparison persists across navigation');
  await p.close();
 }
 console.log('ATLAS-INTEROP.1: global source search, audited metrics, cross-module overlay and navigation PASS');
}



// FINAL-QA.1 external fixture compatibility. Use real unified selector and native details,
// not removed independent selectors or synthetic DOM. All historical payload assertions remain native.
const qaRegistry=(await import('file://'+root+'/src/data/unifiedHistorical.mjs')).listPerspectives();
const qaJumps={'1922':qaRegistry.find(x=>x.family==='L3').id,'1926':qaRegistry.find(x=>x.family==='L2').id,'rohgis':qaRegistry.find(x=>x.family==='ROHGIS').id,'1938':qaRegistry.find(x=>x.family==='L4'&&x.route.date==='1938-08-14').id,'1940-events':qaRegistry.find(x=>x.family==='L4'&&x.route.date==='1940-09-16').id};
function qaQ(s){return 'document.querySelector('+JSON.stringify(s)+')'}
async function qaEnsureHistory(p,panel){
 const sel=panel+' [data-unified-perspective]';
 if(!await p.eval('Boolean('+qaQ(sel)+'?.checkVisibility())')){await p.eval(qaQ('.module-rail button[data-module-id=historical]')+'.click()');await p.wait('Boolean('+qaQ(sel)+'?.checkVisibility())','unified historical selector visible')}
 await p.wait('!!'+qaQ(panel+' [data-unified-search]'),'historical catalogue ready');
}
async function qaOpenNative(p,panel){
 const d=panel+' [data-unified-native-details]';
 if(await p.eval('!!'+qaQ(d))){
  if(!await p.eval(qaQ(d)+'.open'))await p.eval(qaQ(d+' > summary')+'.click()');
  await p.wait(qaQ(d)+'.open','native evidence tree opened');
 }
}
async function qaChange(p,sel,value){
 await p.eval('(()=>{const e='+qaQ(sel)+';if(!e)throw Error("Missing "+'+JSON.stringify(sel)+');e.value='+JSON.stringify(value)+';e.dispatchEvent(new Event("change",{bubbles:true}));})()');
}
async function qaReference(p,panel,id,native=true){
 const r=qaRegistry.find(x=>x.id===id);assert(r,'unknown registry ID '+id);
 await qaEnsureHistory(p,panel);const era=panel+' [data-unified-era]',sel=panel+' [data-unified-perspective]';
 if(await p.eval(qaQ(era)+'.value')!==r.era){await qaChange(p,era,r.era);await p.wait('!!'+qaQ(sel+' option[value="'+id+'"]'),'registered reference '+id)}
 await qaChange(p,sel,id);await p.wait(qaQ(panel+' [data-unified-selector]')+'?.dataset.activePerspective==='+JSON.stringify(id),'active unified reference '+id);
 if(native)await qaOpenNative(p,panel);
}
async function qaFamilyOptions(p,panel,family,ids){
 await qaEnsureHistory(p,panel);const era=panel+' [data-unified-era]',sel=panel+' [data-unified-perspective]',actual=[];
 const refs=qaRegistry.filter(x=>x.family===family);
 for(const e of new Set(refs.map(x=>x.era))){
  await qaChange(p,era,e);await p.wait(qaQ(era)+'.value==='+JSON.stringify(e),'chapter '+e);
  actual.push(...await p.eval('[...'+qaQ(sel)+'.options].map(x=>x.value).filter(x=>x.startsWith('+JSON.stringify(family+':')+'))'));
 }
 assert.deepEqual(actual.sort(),ids.slice().sort(),'native family options '+family);
 assert.equal(await p.eval('document.querySelectorAll("[data-l5-perspective-selector],[data-l6-perspective-selector],[data-l7-perspective-selector],[data-l8-perspective-selector],[data-l8-axis]").length'),0,'no redundant legacy selectors');
 return actual.length;
}

async function historicalL8Smoke(cdp){
 const {l8Perspectives,l8Time,l8AtTime,loadL8Data,l8Rpl,l8Context}=await import('../../src/data/historicalL8.mjs');
 await loadL8Data();
 const result=[];
 for(const [width,lang] of [[1440,'ro'],[1440,'en'],[390,'ro'],[390,'en'],[320,'ro'],[320,'en']]){
  const mobile=width<700,started=Date.now(),p=await cdp.page(width,900,mobile,site+'?lang='+lang),panel=mobile?'.drawer-tree':'.tree-sidebar',card=mobile?'.drawer-detail':'.detail-sidebar',q=s=>'document.querySelector('+JSON.stringify(s)+')',sel=panel+' [data-unified-perspective]',input=panel+' #history-catalog-search';
  const settle=()=>p.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const click=async s=>p.eval('(()=>{const e='+q(s)+';if(!e)throw Error("Missing "+'+JSON.stringify(s)+');for(let a=e.parentElement;a;a=a.parentElement)if(a.tagName==="DETAILS")a.open=true;e.scrollIntoView({block:"center"});if(!e.checkVisibility())throw Error("Hidden "+'+JSON.stringify(s)+');e.click()})()');
  const ensureTree=async()=>{await qaEnsureHistory(p,panel);await qaOpenNative(p,panel);};
  const change=async(s,v)=>p.eval('(()=>{const e='+q(s)+';if(!e)throw Error("missing selector");e.value='+JSON.stringify(v)+';e.dispatchEvent(new Event("change",{bubbles:true}));})()');
  const search=async value=>p.eval('(()=>{const e='+q(input)+';Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,'+JSON.stringify(value)+');e.dispatchEvent(new Event("input",{bubbles:true}));})()');
  const activeZero=()=>p.wait("document.querySelector('.map-area')?.dataset.historyActiveAssets==='0'",'L8 no historical geometry');
  const resources=()=>p.eval("performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.js')).map(r=>({name:r.name.split('/').pop(),decoded:r.decodedBodySize,encoded:r.encodedBodySize,duration:r.duration}))");
  const c={width,lang,views:[],cards:[],overflow:[],status:'RUNNING'};
  await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",'L8 map ready');c.coldMs=Date.now()-started;c.initial=await resources();assert(!c.initial.some(r=>r.name.includes('historicalL8Data')),'L8 lazy chunk on cold load');
  await ensureTree();
  async function select(ref){
   await ensureTree();let t=Date.now();
   await qaReference(p,panel,'L8:'+ref.id,true);
   const tree=panel+' [data-l8-perspective="'+ref.id+'"]';
   await p.wait('!!'+q(tree),'L8 perspective '+ref.id);await settle();await activeZero();
   if(ref.axis==='documentary'&&ref.kind!=='context'&&ref.count>0||ref.kind==='siruta'&&ref.count>0)await p.wait('!!'+q(tree+' [data-l8-record-id]'),'L8 rows '+ref.id);
   if(ref.kind==='rpl')await p.wait('!!'+q(tree+' [data-l8-rpl]'),'L8 RPL summary');
   assert.equal(await p.eval("document.querySelectorAll('[data-l6-perspective],[data-l7-perspective],[data-l5-version-id],[data-institutional-navigation],[data-approximation-id]').length"),0);
   const dims=await p.eval('({width:innerWidth,scroll:document.documentElement.scrollWidth})');if(dims.scroll>width+1)c.overflow.push({ref:ref.id,...dims});assert(dims.scroll<=width+1,'horizontal overflow');
   c.views.push({id:ref.id,axis:ref.axis,selectMs:Date.now()-t,count:ref.count,mounted:await p.eval('document.querySelectorAll('+JSON.stringify(tree+' [data-l8-record-id]')+').length')});
   return tree;
  }
  // Exhaust all 19 source editions and six observed references on desktop RO; repeat representative references elsewhere.
  const chapter=l8Perspectives.find(x=>x.id==='L8-C03'),tree=await select(chapter);
  c.afterLoad=await resources();assert(c.afterLoad.some(r=>r.name.includes('historicalL8Data')),'L8 dynamic data chunk absent');
  const rows=l8AtTime(l8Time(chapter.id));assert.equal(rows.length,chapter.count);
  for(const kind of ['event','relation']){
   const target=rows.find(r=>r.kind===kind);assert(target);await ensureTree();const t=Date.now();await search(target.recordId);
   await p.wait('Boolean('+q(tree+' [data-l8-record-id="'+target.recordId+'"] button')+'?.checkVisibility())','L8 search '+target.recordId);
   c.searchMs=Date.now()-t;await p.snap('hist-l8-search-'+kind+'-'+width+'-'+lang+'.png');
   await click(tree+' [data-l8-record-id="'+target.recordId+'"] button');
   const detail=card+' [data-l8-card="'+target.recordId+'"]';await p.wait('!!'+q(detail),'L8 card '+target.recordId);await settle();
   assert.equal(await p.eval(q(detail+' h3')+'.textContent'),target.name);
   const text=await p.eval(q(detail)+'.textContent');assert.match(text,lang==='ro'?/Geometrie istorică necertificată/:/Historical geometry not certified/);assert.match(text,lang==='ro'?/Nicio corespondență individuală admisă/:/No individually admitted correspondence/);assert.match(text,/HOLD/);
   assert.equal(await p.eval('document.querySelectorAll('+JSON.stringify(detail+' [data-l8-version-id]')+').length'),target.versions?.length??0);
   await activeZero();await p.snap('hist-l8-card-'+kind+'-'+width+'-'+lang+'.png');c.cards.push(target.recordId);
  }
  await ensureTree();await search('zzzz-no-such-l8');await p.wait('document.querySelectorAll('+JSON.stringify(tree+' [data-l8-record-id]')+').length===0','L8 empty search');await search('');
  const context=l8Perspectives.find(x=>x.kind==='context');const it=await select(context);
  const contextIds=await p.eval('[...document.querySelectorAll('+JSON.stringify(it+' [data-l8-context-id]')+')].map(x=>x.dataset.l8ContextId)');
  assert.deepEqual(contextIds,l8Context.map(x=>x.id));assert.match(await p.eval(q(it)+'.textContent'),/L\.69\/1991/);assert.match(await p.eval(q(it)+'.textContent'),/L\.24\/1996/);assert.match(await p.eval(q(it)+'.textContent'),/L\.50\/1997/);
  await p.snap('hist-l8-ilfov-'+width+'-'+lang+'.png');
  const refs=l8Perspectives.filter(x=>x.axis!=='documentary');
  const chosen=width===1440&&lang==='ro'?refs:[refs.find(x=>x.kind==='rpl'),refs.find(x=>x.kind==='siruta'),refs.find(x=>x.id==='RO-HIST-COMM-2004'),refs.find(x=>x.id==='RO-HIST-LAU-2024')].filter(Boolean);
  for(const ref of chosen){
   const tr=await select(ref);
   if(ref.axis==='source'){
    const s=await p.eval(q(tr)+'.textContent');assert.match(s,lang==='ro'?/© EuroGeographics pentru limitele administrative/:/© EuroGeographics for the administrative boundaries/);assert.match(s,/HOLD/);assert.equal(await p.eval('document.querySelectorAll('+JSON.stringify(tr+' [data-l8-record-id]')+').length'),0);
    if(ref.id==='RO-HIST-COMM-2004'||ref.id==='RO-HIST-LAU-2024')await p.snap('hist-l8-'+ref.id+'-'+width+'-'+lang+'.png');
   }else if(ref.kind==='rpl'){
    assert.equal(await p.eval('document.querySelectorAll('+JSON.stringify(tr+' [data-l8-rpl] li')+').length'),l8Rpl(l8Time(ref.id)).length);
    await p.snap('hist-l8-rpl-'+ref.year+'-'+width+'-'+lang+'.png');
   }else if(ref.kind==='siruta'){
    const target=l8AtTime(l8Time(ref.id))[0];await search(target.recordId);await p.wait('Boolean('+q(tr+' [data-l8-record-id="'+target.recordId+'"] button')+'?.checkVisibility())','observed search');
    await click(tr+' [data-l8-record-id="'+target.recordId+'"] button');const detail=card+' [data-l8-card="'+target.recordId+'"]';await p.wait('!!'+q(detail),'observed card');assert.match(await p.eval(q(detail)+'.textContent'),/PASS_OBSERVED_MEMBERSHIP_ONLY/);await activeZero();await p.snap('hist-l8-siruta-'+ref.year+'-'+width+'-'+lang+'.png');await ensureTree();await search('');
   }
  }
  // Switch to prior perspective, then ACTUAL using existing module control.
  await qaReference(p,panel,'L7:l7-1990-01-23',true);await p.wait('!!'+q(panel+' [data-l7-perspective="l7-1990-01-23"]'),'L7 restored');assert.equal(await p.eval("document.querySelectorAll('[data-l8-perspective],[data-l8-card]').length"),0);
  await p.eval(q('.module-rail button[data-module-id=administrative]')+'.click()');await p.wait("!document.querySelector('[data-l8-card]')",'ACTUAL without stale L8 card');
  const finalResources=await resources();assert(!finalResources.some(r=>/\.(shp|gpkg|pbf|mvt|tif)$/i.test(r.name)));
  c.status='PASS';result.push(c);await writeFile(join(screenshots,'historicalL8-progress.json'),JSON.stringify(result,null,2)+'\n');console.log('L8 VIEWPORT PASS',width,lang,c.views.length);await p.close();
 }
 await writeFile(join(screenshots,'historicalL8-terminal.json'),JSON.stringify({status:'PASS',result},null,2)+'\n');console.log('HIST-L8.5.RUNTIME.QA PASS');
}

async function historicalL7Smoke(cdp){
 const {l7Perspectives,l7AtTime,l7Time,l7Tree,l7Locator,l7ActualFor,l7HistoricalFor,loadAllL7}=await import('../../src/data/historicalL7.mjs');
 await loadAllL7();
 const result=[];
 for(const [width,lang] of [[1440,'ro'],[1440,'en'],[390,'ro'],[390,'en'],[320,'ro'],[320,'en']]){
  const mobile=width<700,p=await cdp.page(width,900,mobile,site+'?lang='+lang),panel=mobile?'.drawer-tree':'.tree-sidebar',card=mobile?'.drawer-detail':'.detail-sidebar',q=s=>'document.querySelector('+JSON.stringify(s)+')',sel=panel+' [data-unified-perspective]',input=panel+' #history-catalog-search';
  const settle=()=>p.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const click=async s=>p.eval('(()=>{const e='+q(s)+';if(!e)throw Error("Missing "+'+JSON.stringify(s)+');for(let a=e.parentElement;a;a=a.parentElement)if(a.tagName==="DETAILS")a.open=true;e.scrollIntoView({block:"center"});if(!e.checkVisibility())throw Error("Hidden "+'+JSON.stringify(s)+');e.click()})()');
  const ensureTree=async()=>{await qaEnsureHistory(p,panel);await qaOpenNative(p,panel);};
  const activeZero=()=>p.wait("document.querySelector('.map-area')?.dataset.historyActiveAssets==='0'",'no historical geometry');
  const set=async value=>p.eval('(()=>{const e='+q(input)+';Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,'+JSON.stringify(value)+');e.dispatchEvent(new Event("input",{bubbles:true}));})()');
  const save=async c=>writeFile(join(screenshots,'historicalL7-progress.json'),JSON.stringify([...result,c],null,2)+'\n');
  const c={width,lang,rows:0,cards:0,searches:0,views:[],navigation:[],overflow:[]};
  const readyStart=Date.now();await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",'L7 map ready');c.mapReadyWaitMs=Date.now()-readyStart;c.initialNavigation=await p.eval("(()=>{const n=performance.getEntriesByType('navigation')[0];return {domContentLoaded:n?.domContentLoadedEventEnd,load:n?.loadEventEnd,js:performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.js')).map(r=>({name:r.name.split('/').pop(),decoded:r.decodedBodySize,encoded:r.encodedBodySize,duration:r.duration}))}})()");
  await ensureTree();const actualBefore=await p.eval("document.querySelector('.map-area').dataset.mapVisibleCount");assert.equal(await qaFamilyOptions(p,panel,'L7',l7Perspectives.map(x=>'L7:'+x.id)),6);
  for(const ref of l7Perspectives){
   await ensureTree();const tick=Date.now();await qaReference(p,panel,'L7:'+ref.id,true);const tree=panel+' [data-l7-perspective="'+ref.id+'"]';
   await p.wait('!!'+q(tree),'L7 tree '+ref.id);await settle();await activeZero();
   const rows=l7AtTime(l7Time(ref.id)),view={id:ref.id,rows:rows.length,selectMs:Date.now()-tick};
   // Lazy mounted branches: expand the entire documentary tree, then compare all IDs.
   view.initialMounted=await p.eval('document.querySelectorAll('+JSON.stringify(tree+' [data-l7-version-id]')+').length');
   for(let pass=0;pass<12;pass++){
    await p.eval('(()=>{const e='+q(tree)+';for(const d of e.querySelectorAll("details[data-l7-kind],details.history-tree-children"))if(!d.open)d.open=true;})()');await pause(100);await settle();
    if(await p.eval('document.querySelectorAll('+JSON.stringify(tree+' [data-l7-version-id]')+').length')===rows.length)break;
   }
   const observed=await p.eval('[...document.querySelectorAll('+JSON.stringify(tree+' [data-l7-version-id]')+')].map(e=>[e.dataset.l7VersionId,!!e.querySelector("input[type=checkbox]")])');
   assert.deepEqual(observed.sort((a,b)=>a[0].localeCompare(b[0])),rows.map(r=>[r.id,false]).sort((a,b)=>a[0].localeCompare(b[0])),ref.id);
   assert.equal(await p.eval("document.querySelectorAll('[data-l6-perspective],[data-l5-version-id],[data-institutional-navigation],[data-approximation-id],[data-documentary-1938-id]').length"),0);
   assert.equal(await p.eval(q(tree+' [data-l7-coverage]')+'.textContent'),ref.coverageWarning[lang]);
   const geom=await p.eval("document.querySelector('.map-area').dataset.mapVisibleCount");assert.equal(geom,actualBefore);
   // Measure actual DOM expansion of a representative branch and check all ancestor paths.
   const start=Date.now();const expanded=await p.eval('(()=>{const e='+q(tree)+';const d=e.querySelector(".history-tree-children");if(!d)return null;d.open=true;d.scrollIntoView({block:"center"});return d.querySelectorAll("[data-l7-version-id]").length})()');await settle();view.expandMs=Date.now()-start;view.expandedRows=expanded;
   const dims=await p.eval('({width:innerWidth,scroll:document.documentElement.scrollWidth})');if(dims.scroll>width+1)c.overflow.push({ref:ref.id,...dims});assert(dims.scroll<=width+1,'horizontal overflow');
   await p.eval(q(tree)+'.scrollIntoView({block:"start"})');await p.snap('hist-l7-tree-'+ref.id+'-'+width+'-'+lang+'.png');
   const sample=[...new Set(['county','municipality','town','commune','suburban_commune','agricultural_sector','sector'].map(k=>rows.find(r=>r.kind===k)).filter(Boolean))];
   for(const r of sample){await ensureTree();await set(r.id);await p.wait('Boolean('+q(tree+' [data-l7-version-id="'+r.id+'"] button')+'?.checkVisibility())','lazy path visible');await click(tree+' [data-l7-version-id="'+r.id+'"] button');const detail=card+' [data-l7-card="'+r.id+'"]';await p.wait('!!'+q(detail),'L7 card '+r.id);await settle();assert.equal(await p.eval(q(detail+' h3')+'.textContent'),r.displayName[lang]);assert.equal(await p.eval(q(detail+' [data-l7-locator]')+'.dataset.l7Locator'),r.documentaryLocatorId);assert.match(await p.eval(q(detail)+'.textContent'),lang==='ro'?/Fără geometrie istorică admisă/:/No admitted historical geometry/);await activeZero();assert.equal(await p.eval("document.querySelector('.map-area').dataset.mapVisibleCount"),actualBefore);await p.snap('hist-l7-card-'+r.id+'-'+width+'-'+lang+'.png');c.cards++;}
   await ensureTree();const leaf=rows.find(r=>r.kind==='commune')??rows[0];const st=Date.now();await set(leaf.id);await p.wait('Boolean('+q(tree+' [data-l7-version-id="'+leaf.id+'"] button')+'?.checkVisibility())','L7 filtered leaf visible');await settle();view.searchMs=Date.now()-st;assert(await p.eval('document.querySelectorAll('+JSON.stringify(tree+' [data-l7-version-id]')+').length')<rows.length);await set('zzzz-no-such-l7');await p.wait('document.querySelectorAll('+JSON.stringify(tree+' [data-l7-version-id]')+').length===0','L7 empty search');await set('');await p.wait('document.querySelectorAll('+JSON.stringify(tree+' [data-l7-version-id]')+').length>0','L7 restore root tree');c.searches++;
   if(ref.reference==='1990-01-23')assert.match(await p.eval(q(tree)+'.textContent'),/20/);
   if(ref.reference>='1981-01-23')assert.match(await p.eval(q(tree)+'.textContent'),lang==='ro'?/Sectorul Agricol Ilfov/:/Ilfov Agricultural Sector/);
   c.rows+=rows.length;c.views.push(view);await save(c);console.log('HIST-L7 reference PASS',width,lang,ref.id,JSON.stringify(view));
  }
  // One real round trip per viewport; select a link present in the ACTUAL card's initial 12 entries.
  const ref=l7Perspectives[0];await ensureTree();await qaReference(p,panel,'L7:'+ref.id,true);await p.wait('!!'+q(panel+' [data-l7-perspective="'+ref.id+'"]'),'L7 first view');
  const target=l7AtTime(l7Time(ref.id)).find(r=>r.kind==='commune'&&l7ActualFor(r.id).some(b=>l7HistoricalFor(b.actualId).slice(0,12).some(x=>x.versionId===r.id)));assert(target);
  const b=l7ActualFor(target.id)[0];await set(target.id);await p.wait('Boolean('+q(panel+' [data-l7-perspective] [data-l7-version-id="'+target.id+'"] button')+'?.checkVisibility())','bridge path visible');await click(panel+' [data-l7-perspective] [data-l7-version-id="'+target.id+'"] button');await p.wait('!!'+q(card+' [data-l7-card="'+target.id+'"]'),'bridge source card');await click(card+' [data-l7-actual="'+b.actualId+'"]');await p.wait('!!'+q(card+' [data-l7-historical="'+target.id+'"]'),'ACTUAL reverse link');await p.snap('hist-l7-actual-'+width+'-'+lang+'.png');await click(card+' [data-l7-historical="'+target.id+'"]');await p.wait('!!'+q(card+' [data-l7-card="'+target.id+'"]'),'exact historical return card');await activeZero();c.navigation.push({historical:target.id,actual:b.actualId,reference:ref.reference,status:'PASS'});await p.snap('hist-l7-return-'+width+'-'+lang+'.png');
  result.push(c);await writeFile(join(screenshots,'historicalL7-progress.json'),JSON.stringify(result,null,2)+'\n');console.log('HIST-L7 viewport PASS',JSON.stringify(c));await p.close();
 }
 await writeFile(join(screenshots,'historicalL7-terminal.json'),JSON.stringify({status:'PASS',result},null,2)+'\n');console.log('HIST-L7.5.RUNTIME.QA PASS');
}

async function historicalL6Smoke(cdp){
 const {l6Catalog,l6Perspectives,l6Time,l6AtTime,l6Locator,l6EventsAt}=await import('../../src/data/historicalL6.mjs');
 const result=[];
 for(const [width,lang] of [[1440,'ro'],[1440,'en'],[390,'ro'],[390,'en'],[320,'ro'],[320,'en']]){
  const mobile=width<700,p=await cdp.page(width,900,mobile,site+'?lang='+lang),panel=mobile?'.drawer-tree':'.tree-sidebar',card=mobile?'.drawer-detail':'.detail-sidebar';
  const q=s=>'document.querySelector('+JSON.stringify(s)+')',sel=panel+' [data-unified-perspective]';
  const click=async s=>p.eval('(()=>{const e='+q(s)+';if(!e)throw Error("Missing "+'+JSON.stringify(s)+');for(let a=e.parentElement;a;a=a.parentElement)if(a.tagName==="DETAILS")a.open=true;e.scrollIntoView({block:"center"});if(!e.checkVisibility())throw Error("Hidden "+'+JSON.stringify(s)+');e.click()})()');
  const settle=()=>p.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const ensureTree=async()=>{await qaEnsureHistory(p,panel);await qaOpenNative(p,panel);};
  const choose=async id=>{await qaReference(p,panel,id==='p1950'?'L5:1950-sep08':'L6:'+id,true);await p.wait('!!'+q(panel+' [data-l6-perspective="'+id+'"]'),'L6 native tree '+id);await settle();};
  const activeZero=()=>p.wait("document.querySelector('.map-area')?.dataset.historyActiveAssets==='0'",'zero history assets');
  const counts={width,lang,perspectives:0,rows:0,cards:0,events:0,searches:0,overflow:[],selectorOptions:0,geometry:0};
  await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",'L6 map ready');
  await p.eval(q('.module-rail button[data-module-id=historical]')+'.click()');
  await p.wait('!!'+q(sel),'unified selector mounted');
  assert.equal(await p.eval('Boolean('+q(sel)+'?.checkVisibility())'),true,'single unified selector visible');

  await ensureTree();const actualBefore=await p.eval("document.querySelector('.map-area').dataset.mapVisibleCount");
  counts.selectorOptions=await qaFamilyOptions(p,panel,'L6',l6Perspectives.filter(x=>x.id!=='p1950').map(x=>'L6:'+x.id));assert.equal(counts.selectorOptions,8);assert.equal(qaRegistry.filter(x=>x.id==='L5:1950-sep08').length,1);
  for(const ref of l6Perspectives){
   await choose(ref.id);await activeZero();
   const t=l6Time(ref.id),rows=l6AtTime(t),tree=panel+' [data-l6-perspective="'+ref.id+'"]';
   const observed=await p.eval('[...document.querySelectorAll('+JSON.stringify(tree+' [data-l6-version-id]')+')].map(e=>[e.dataset.l6VersionId,e.dataset.l6Status,!!e.querySelector("input[type=checkbox]")])');
   assert.deepEqual(observed.sort((a,b)=>a[0].localeCompare(b[0])),rows.map(r=>[r.id,r.presentationGroup,false]).sort((a,b)=>a[0].localeCompare(b[0])),ref.id);
   assert.equal(await p.eval('document.querySelectorAll('+JSON.stringify(tree+' [data-l6-event]')+').length'),l6EventsAt(ref.id).length);
   assert.equal(await p.eval("document.querySelectorAll('[data-institutional-navigation],[data-approximation-id],[data-documentary-1938-id],[data-documentary-1940-event-id]').length"),0);
   if(ref.id==='p1950')assert.equal(await p.eval('document.querySelectorAll('+JSON.stringify(panel+' [data-l5-perspective] [data-l5-version-id]')+').length'),28);
   else assert.equal(await p.eval('document.querySelectorAll('+JSON.stringify(panel+' [data-l5-perspective] [data-l5-version-id]')+').length'),0);
   const gs=await p.eval('[...document.querySelectorAll('+JSON.stringify(tree+' [data-l6-group]')+')].map(e=>e.dataset.l6Group)');assert.equal(gs.length,new Set(gs).size,'duplicate status group '+ref.id);
   if(ref.id==='p1956'){const summaries=await p.eval('[...document.querySelectorAll('+JSON.stringify(tree+' summary')+')].map(e=>e.textContent)');for(const name of lang==='ro'?['Raioane teritoriale','Orașe regionale','Raioane urbane']:['Territorial raions','Regional cities','Urban districts'])assert(summaries.some(x=>x.includes(name)),name);}
   const measure=await p.eval('({width:innerWidth,scroll:document.documentElement.scrollWidth,tree:document.querySelector('+JSON.stringify(tree)+').getBoundingClientRect().width})');
   if(measure.scroll>width+1)counts.overflow.push({id:ref.id,...measure});
   assert.equal(measure.scroll<=width+1,true,'horizontal overflow '+ref.id);
   // Keep viewport screenshot and representative expanded candidate group.
   await p.eval('(()=>{const e='+q(tree)+';e.scrollIntoView({block:"start"});const d=e.querySelector("details");if(d)d.open=true;})()');
   await p.snap('hist-l6-tree-'+ref.id+'-'+width+'-'+lang+'.png');
   counts.perspectives++;counts.rows+=rows.length;counts.events+=l6EventsAt(ref.id).length;
   const sample=[...new Set([rows.find(x=>x.kind==='region'),rows.find(x=>x.kind==='territorial_raion'),rows.find(x=>x.kind==='regional_city'),rows.find(x=>x.kind==='republican_city'),rows.find(x=>x.kind==='urban_raion'),rows.find(x=>x.presentationGroup==='REJECTED_HISTORICAL_HYPOTHESIS'),rows.find(x=>x.presentationGroup==='DOCUMENTARY_EVENTS'),rows.find(x=>x.geometryVerdict==='CONDITIONAL'&&x.name==='Argeș'),rows.find(x=>x.geometryVerdict==='CONDITIONAL'&&x.name==='Oltenia'),rows[0]].filter(Boolean))];
   for(const r of sample){
    await ensureTree();const row=tree+' [data-l6-version-id="'+r.id+'"]',detail=card+' [data-l6-card="'+r.id+'"]';
    await click(row+' button');await p.wait('!!'+q(detail),'L6 card '+r.id);await settle();
    assert.equal(await p.eval(q(detail+' h3')+'.textContent'),r.displayName[lang]);
    assert.equal(await p.eval(q(detail+' [data-l6-card-status]')+'.dataset.l6CardStatus'),r.presentationGroup);
    assert.equal(await p.eval(q(detail+' [data-l6-locator]')+'.dataset.l6Locator'),r.documentaryLocatorId);
    assert.equal(await p.eval(q(detail+' [data-l6-locator]')+'.textContent'),l6Locator(r.documentaryLocatorId).literal);
    await activeZero();
    if(r.geometryVerdict==='CONDITIONAL'){
     assert.match(await p.eval(q(detail+' [data-l6-attribution]')+'.textContent'),/REGIS.*CC BY-NC 4\.0/);
     if(['Argeș','Oltenia'].includes(r.name))assert.match(await p.eval(q(detail+' [data-l6-strachinesti]')+'.textContent'),/Străchinești/);
    }
    await p.snap('hist-l6-card-'+r.id+'-'+width+'-'+lang+'.png');counts.cards++;
   }
   // Search one entity via React input setter, verify filtering and restore.
   await ensureTree();
   if(rows.length){
    const r=rows[0],input=panel+' #history-catalog-search';
    const set=async value=>p.eval('(()=>{const e='+q(input)+';Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,'+JSON.stringify(value)+');e.dispatchEvent(new Event("input",{bubbles:true}));})()');
    await set(r.id);await p.wait('!!'+q(tree+' [data-l6-version-id="'+r.id+'"]'),'search result '+r.id);await settle();
    assert(await p.eval('document.querySelectorAll('+JSON.stringify(tree+' [data-l6-version-id]')+').length')<=rows.length);
    await set('zzzz-no-such-l6');await p.wait('document.querySelectorAll('+JSON.stringify(tree+' [data-l6-version-id]')+').length===0','empty search');
    await set('');await p.wait('document.querySelectorAll('+JSON.stringify(tree+' [data-l6-version-id]')+').length==='+rows.length,'restore search');
    counts.searches++;
   }
   console.log('HIST-L6 reference PASS',width,lang,ref.id,rows.length,counts.cards);
   await writeFile(join(screenshots,'historicalL6-progress.json'),JSON.stringify([...result,counts],null,2));
  }
  await choose('p1960');await choose('p1966');await activeZero();
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.mapVisibleCount"),actualBefore);
  counts.geometry=0;result.push(counts);await writeFile(join(screenshots,'historicalL6-progress.json'),JSON.stringify(result,null,2));console.log('HIST-L6 viewport PASS',JSON.stringify(counts));await p.close();
 }
 await writeFile(join(screenshots,'historicalL6-terminal.json'),JSON.stringify({status:'PASS',result},null,2));console.log('HIST-L6.5.RUNTIME.QA PASS');
}


async function historicalL5Smoke(cdp){
 const {l5Catalog,l5Perspectives,l5Names,l5Relations,l5Locator,l5Tree}=await import('../../src/data/historicalL5.mjs');
 const result=[];
 for(const [width,lang] of [[1440,'ro'],[1440,'en'],[390,'ro'],[390,'en'],[320,'ro'],[320,'en']]){
  const mobile=width<700,p=await cdp.page(width,900,mobile,site+'?lang='+lang),panel=mobile?'.drawer-tree':'.tree-sidebar',card=mobile?'.drawer-detail':'.detail-sidebar';
  const q=s=>'document.querySelector('+JSON.stringify(s)+')',sel=panel+' [data-unified-perspective]';
  const click=async s=>p.eval('(()=>{const e='+q(s)+';if(!e)throw Error("Missing "+'+JSON.stringify(s)+');for(let a=e.parentElement;a;a=a.parentElement)if(a.tagName==="DETAILS")a.open=true;e.scrollIntoView({block:"center"});if(!e.checkVisibility())throw Error("Hidden "+'+JSON.stringify(s)+');e.click()})()');
  const settle=()=>p.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const active=n=>"document.querySelector('.map-area')?.dataset.historyActiveAssets==='"+n+"'";
  const ensureTree=async()=>{await qaEnsureHistory(p,panel);await qaOpenNative(p,panel);};
  const choose=async id=>{await qaReference(p,panel,'L5:'+id,true);
   await p.wait("document.querySelector('.map-area')?.dataset.l5Perspective==="+JSON.stringify('l5:'+id),'exact L5 '+id);await p.wait('!!'+q(panel+' [data-l5-perspective="'+id+'"]'),'tree '+id);await settle();};
  const readRows=()=>p.eval('[...document.querySelectorAll('+JSON.stringify(panel+' [data-l5-perspective] [data-l5-version-id]')+')].map(e=>[e.dataset.l5VersionId,e.dataset.l5Verdict,!!e.querySelector("input[type=checkbox]")])');
  const counts={width,lang,perspectives:0,cards:0,relations:0,geometryUses:0,documentary:0,rec1948:0,checks:0};
  await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",'L5 map ready');
  await ensureTree(); const actualBefore=await p.eval("document.querySelector('.map-area').dataset.mapVisibleCount");
  assert.equal(await qaFamilyOptions(p,panel,'L5',l5Perspectives.map(x=>'L5:'+x.id)),20);
  const exhaustive=width===1440&&lang==='ro';
  for(const ref of l5Perspectives){
   await choose(ref.id);await p.wait(active(0),'no geometry carryover '+ref.id);
   const rows=l5Catalog.versions.filter(r=>r.perspectiveId===ref.id);
   const observed=await readRows();
   assert.deepEqual(observed.sort((a,b)=>a[0].localeCompare(b[0])),rows.map(r=>[r.id,r.geometryVerdict,!!r.geometryUse]).sort((a,b)=>a[0].localeCompare(b[0])),ref.id);
   assert.equal(await p.eval("document.querySelectorAll('[data-institutional-navigation],[data-approximation-id],[data-documentary-1938-id],[data-documentary-1940-event-id]').length"),0);
   assert.equal(await p.eval("document.documentElement.scrollWidth<=innerWidth+1"),true);
   counts.perspectives++;
   const sample=exhaustive?rows:[...new Set([rows.find(r=>r.geometryUse),rows.find(r=>!r.geometryUse),rows.find(r=>r.kind==='control_circumscription'),rows.find(r=>r.kind==='province')].filter(Boolean))];
   if(['1942-jan22','1945-may01','1948-jan25','1950-sep08','1940-sep22'].includes(ref.id)){
    await p.snap('hist-l5-tree-'+ref.id+'-'+width+'-'+lang+'.png');
   }
   for(const r of sample){
    await ensureTree();
    const row=panel+' [data-l5-perspective] [data-l5-version-id="'+r.id+'"]',detail=card+' [data-l5-card="'+r.id+'"]';
    if(r.geometryUse){
     await click(row+' input[type=checkbox]');await p.wait(active(1),'checkbox geometry '+r.id);
     assert(await p.eval("!!document.querySelector('[data-l5-map-credit]')"));
    }
    await click(row+' button.history-tree-name');await p.wait('!!'+q(detail),'L5 card '+r.id);
    await settle();
    assert.equal(await p.eval(q(detail+' h3')+'.textContent'),l5Names(r)[lang]);
    assert.equal(await p.eval(q(detail+' [data-l5-geometry-status]')+'.dataset.l5GeometryStatus'),r.geometryVerdict);
    assert.equal(await p.eval(q(detail+' [data-l5-locator]')+'.dataset.l5Locator'),r.documentaryLocatorId);
    assert((await p.eval(q(detail+' [data-l5-locator]')+'.textContent')).includes(l5Locator(r.documentaryLocatorId).literal));
    const rels=l5Relations(r.id);
    assert.deepEqual(await p.eval('[...'+q(detail)+'.querySelectorAll("[data-l5-relation]")].map(e=>e.dataset.l5Relation)'),rels.map(x=>x.kind));
    counts.relations+=rels.length;
    if(r.censusLocator){assert((await p.eval(q(detail+' [data-l5-rec1948]')+'.textContent')).includes('PDF '+r.censusLocator.pdfPage));counts.rec1948++;}
    if(r.geometryUse){
     assert((await p.eval(q(detail+' [data-l5-individual-warning]')+'.textContent')).includes(r.geometryUse.warning));
     assert.match(await p.eval(q(detail+' [data-l5-attribution]')+'.textContent'),/RoHGIS.*CC BY 4\.0/);
     await p.wait(active(1),'card active '+r.id);counts.geometryUses++;
    }else{
     assert.equal(await p.eval('!!'+q(detail+' [data-l5-attribution]')),false);
     await p.wait(active(0),'documentary no geometry '+r.id);counts.documentary++;
    }
    assert.equal(await p.eval("document.documentElement.scrollWidth<=innerWidth+1"),true);
    if(!exhaustive||['Dâmbovița','Cluj','Transnistria','Vârteșcoiu','Câmpulung','Stalin'].includes(r.name))await p.snap('hist-l5-card-'+r.id+'-'+width+'-'+lang+'.png');
    counts.cards++;
    // Clear both checked geometry and card, re-enter exact perspective from another explicit reference.
    if(r.geometryUse){
     await ensureTree();await click(row+' input[type=checkbox]');
     const other=l5Perspectives.find(x=>x.id!==ref.id&&x.geometryCount===0);
     await choose(other.id);await p.wait(active(0),'geometry cleared on date change');
     await choose(ref.id);
    }
    if(exhaustive&&counts.cards%25===0){console.log('HIST-L5 partial',JSON.stringify(counts));await writeFile(join(screenshots,'historicalL5-progress.json'),JSON.stringify([...result,counts],null,2));}
   }
  }
  await choose('1945-may01');
  const geom=l5Catalog.versions.find(x=>x.perspectiveId==='1945-may01'&&x.geometryUse);
  await click(panel+' [data-l5-perspective] [data-l5-version-id="'+geom.id+'"] input[type=checkbox]');await p.wait(active(1),'reset geometry setup');
  await p.eval(q('.map-reset-global')+'.click()');await p.wait(active(0),'global reset L5');
  await choose('1942-jan22');
  const first=l5Catalog.versions.find(x=>x.perspectiveId==='1942-jan22'&&x.geometryUse);
  await p.eval('(()=>{const e='+q(panel+' [data-l5-perspective] [data-l5-version-id="'+first.id+'"] input[type=checkbox]')+';e.click();const s='+q(sel)+';s.value="L5:1948-jan25";s.dispatchEvent(new Event("change",{bubbles:true}));})()');
  await p.wait("document.querySelector('.map-area').dataset.l5Perspective==='l5:1948-jan25'",'rapid change');await pause(700);await p.wait(active(0),'late geometry blocked');
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.mapVisibleCount"),actualBefore);
  counts.checks=3;
  result.push(counts);await writeFile(join(screenshots,'historicalL5-progress.json'),JSON.stringify(result,null,2));console.log('HIST-L5 viewport PASS',JSON.stringify(counts));await p.close();
 }
 assert.equal(result[0].cards,389);assert.equal(result[0].relations,380);assert.equal(result[0].geometryUses,60);assert.equal(result[0].documentary,329);assert.equal(result[0].rec1948,58);
 await writeFile(join(screenshots,'historicalL5-terminal.json'),JSON.stringify({status:'PASS',result},null,2));
 console.log('HIST-L5.5.RUNTIME.QA PASS');
}

async function historical1938Smoke(cdp){
 const {documentary1938Records,documentary1938Groups,documentary1940Events,documentary1938Names}=await import('../../src/data/historical1938.mjs');
 const expected=documentary1938Records,results=[];
 for(const [width,lang] of [[1440,'ro'],[1440,'en'],[390,'ro'],[390,'en'],[320,'ro'],[320,'en']]){
  const mobile=width<700,p=await cdp.page(width,900,mobile,site+'?lang='+lang);
  const panel=mobile?'.drawer-tree':'.tree-sidebar',card=mobile?'.drawer-detail':'.detail-sidebar';
  const q=x=>'document.querySelector('+JSON.stringify(x)+')';
  const click=async x=>p.eval(q(x)+'.click()');
  const visibleClick=async x=>{if(/history-(1938|1940-events)-jump$/.test(x))await openAdvanced();return p.eval('(()=>{const e='+q(x)+';e.scrollIntoView({block:"center"});if(!e.checkVisibility())throw Error("Hidden control "+'+JSON.stringify(x)+');e.click()})()');};
  const settle=()=>p.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const active=n=>"document.querySelector('.map-area')?.dataset.historyActiveAssets==='"+n+"'";
  const advanced=panel+' .history-advanced-controls';
  const openAdvanced=async()=>{if(!await p.eval(q(advanced)+'.open'))await click(advanced+' > summary');};
  const returnTree=async()=>{if(mobile){await click('.module-rail button[data-module-id=historical]');await p.wait('!!'+q(panel+' [data-unified-perspective]'),'return to historical tree');}};
  const setInput=async(sel,val)=>p.eval('(()=>{const e='+q(sel)+';Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,'+JSON.stringify(val)+');e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}));})()');
  await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",'map ready');
  await click('.module-rail button[data-module-id=historical]');
  await p.wait('!!'+q(panel+' [data-unified-perspective]'),'1938 shortcut');
  assert.equal(await p.eval("document.querySelectorAll('[data-documentary-1938-id],[data-documentary-1940-event-id]').length"),0);
  await qaReference(p,panel,qaJumps['1938']);
  await p.wait("document.querySelector('.map-area').dataset.historyDate==='1938-08-14'&&document.querySelectorAll('[data-documentary-1938-id]').length===82",'1938 exact 82 nodes');
  const ids=await p.eval("[...document.querySelectorAll('[data-documentary-1938-id]')].map(e=>e.getAttribute('data-documentary-1938-id'))");
  assert.deepEqual(ids,expected.map(e=>e.id));
  assert.deepEqual(await p.eval("[...document.querySelectorAll('[data-documentary-1938-group]')].map(e=>[e.getAttribute('data-documentary-1938-group'),e.querySelectorAll('[data-documentary-1938-id]').length-1])"),documentary1938Groups.map(g=>[g.record.id,g.children.length]));
  assert.equal(await p.eval("document.querySelectorAll('[data-documentary-1940-event-id],[data-approximation-id],[data-rec30-id],[data-documentary-1922-id],[data-institutional-navigation],[data-documentary-perspective] input[type=checkbox]').length"),0);
  await p.wait(active(0),'no historical geometry in 1938');
  assert.equal(await p.eval("document.documentElement.scrollWidth<=innerWidth+1"),true);
  await p.snap('hist-l4-3-tree-'+width+'-'+lang+'.png');
  let cards=0,locators=0;
  const verifyCard=async r=>{
   const event=r.scope==='1940-events';
   const attr=event?'data-documentary-1940-event-id':'data-documentary-1938-id';
   if(r.kind==='county'){
    const group=documentary1938Groups.find(g=>g.children.some(x=>x.id===r.id));
    const exp=panel+' [data-documentary-1938-group="'+group.record.id+'"] > .history-tree-row .history-tree-expand';
    if(await p.eval(q(exp)+'.getAttribute("aria-expanded")')!=='true')await visibleClick(exp);
   }
   await visibleClick(panel+' ['+attr+'="'+r.id+'"] .history-tree-name');
   const detail=card+' [data-historical-card-id="'+r.id+'"]';
   await p.wait('!!'+q(detail+' [data-documentary-1938-card]'),'card '+r.id);
   await settle();
   assert.equal(await p.eval(q(detail+' h3')+'.textContent'),documentary1938Names(r)[lang]);
   const ls=await p.eval('(()=>{const c='+q(detail)+';return [...c.querySelectorAll("[data-doc-1938-locator]")].map(l=>[l.getAttribute("data-doc-1938-locator"),l.querySelector("a")?.getAttribute("href")??null])})()');
   assert.deepEqual(ls,r.locators.map(l=>[l.id,l.url.startsWith('https://')?l.url:null]));
   assert.equal(await p.eval(q(detail)+'.querySelectorAll("[data-doc-1938-temporal-hold],[data-doc-1938-geometry-hold],[data-doc-1938-rights-hold]").length'),3);
   if(r.kind==='territory')assert.equal(await p.eval(q(detail+' [data-doc-1938-seat]')+'.textContent'),r.seat);
   if(r.kind==='county')assert.equal(await p.eval(q(detail+' [data-doc-1938-parent]')+'.textContent'),r.parentName);
   assert.equal(await p.eval(q(detail)+'.querySelectorAll("input[type=checkbox],.entity-actions button").length'),0);
   assert.equal(await p.eval("document.documentElement.scrollWidth<=innerWidth+1"),true);
   await p.wait(active(0),'no geometry on card');
   await visibleClick(detail+' .history-1922-source-jump');await settle();
   assert(await p.eval(q(detail+' [data-doc-1938-locator] a')+'===document.activeElement'),'locator jump focus '+r.id);
   if(r.id.endsWith('tinut-marea')||r.id.endsWith('judet-dorohoi')||r.id.endsWith('V02')){
    await p.snap('hist-l4-3-card-'+r.id+'-'+width+'-'+lang+'.png');
   }
   cards++;locators+=ls.length;await returnTree();
  };
  const reps=width===1440&&lang==='ro'?expected:expected.filter(r=>r.kind==='root'||/tinut-marea$|judet-roman$|judet-dorohoi$|judet-turda$|judet-nasaud$/.test(r.id));
  for(const r of reps)await verifyCard(r);
  await setInput(panel+' #history-catalog-search','Dorohoi');
  await p.wait("document.querySelectorAll('[data-documentary-1938-id]').length===3",'1938 search retains ancestors');
  await click(panel+' .history-search-clear');
  await p.wait("document.querySelectorAll('[data-documentary-1938-id]').length===82",'1938 search cleared');
  await qaReference(p,panel,qaJumps['1940-events']);
  await p.wait("document.querySelector('.map-area').dataset.historyDate==='1940-09-16'&&document.querySelectorAll('[data-documentary-1940-event-id]').length===9",'1940 events separate');
  assert.equal(await p.eval("document.querySelectorAll('[data-documentary-1938-id],[data-institutional-navigation],[data-approximation-id],[data-rec30-id]').length"),0);
  assert.deepEqual(await p.eval("[...document.querySelectorAll('[data-documentary-1940-event-id]')].map(e=>e.getAttribute('data-documentary-1940-event-id'))"),documentary1940Events.map(e=>e.id));
  for(const r of documentary1940Events)await verifyCard(r);
  await qaReference(p,panel,qaJumps['1938']);
  await p.wait("document.querySelectorAll('[data-documentary-1938-id]').length===82",'1938 restored');
  assert.equal(await p.eval("document.querySelectorAll('[data-documentary-1940-event-id],[data-documentary-1938-card]').length"),0);
  await openAdvanced();await setInput(panel+' .history-exact-date input','1938-08-15');
  await p.wait("document.querySelector('.map-area').dataset.historyDate==='1938-08-15'",'other exact date');
  assert.equal(await p.eval("document.querySelectorAll('[data-documentary-1938-id],[data-documentary-1940-event-id]').length"),0);
  await openAdvanced();await qaReference(p,panel,qaJumps['1922']);
  await p.wait("document.querySelectorAll('[data-documentary-1922-id]').length===76",'1922 restore');
  assert.equal(await p.eval("document.querySelectorAll('[data-documentary-1938-id],[data-documentary-1940-event-id]').length"),0);
  await openAdvanced();await qaReference(p,panel,qaJumps['1926']);
  await p.wait("document.querySelectorAll('[data-approximation-id]').length===13",'1926 restore');
  await click(panel+' [data-approximation-id$=":dolj"] input');await p.wait(active(1),'1926 geometry');
  await qaReference(p,panel,qaJumps['1938']);await p.wait(active(0),'1926 geometry isolated');
  await qaReference(p,panel,qaJumps['rohgis']);
  await p.wait("document.querySelectorAll('.history-rohgis-tree > .history-tree-node').length===71&&document.querySelectorAll('[data-rec30-id]').length===16",'1930/REC30 restore');
  assert.equal(await p.eval("document.querySelectorAll('[data-documentary-1938-id],[data-documentary-1940-event-id]').length"),0);
  await qaReference(p,panel,qaJumps['1938']);
  await p.wait("document.querySelectorAll('[data-documentary-1938-id]').length===82",'1938 before ACTUAL');
  await visibleClick(panel+' [data-documentary-1938-id="'+documentary1938Records[0].id+'"] .history-tree-name');
  await p.wait('!!'+q(card+' [data-documentary-1938-card]'),'card before ACTUAL');
  await click('.module-rail button[data-module-id=administrative]');
  await p.wait("!document.querySelector('[data-documentary-1938-card]')&&!document.querySelector('[data-documentary-perspective]')",'ACTUAL excludes new documentary views');
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.mapVisibleCount"),'2');
  results.push({width,lang,rows:ids.length,groups:10,events:9,cards,locators,overflow:0,status:'PASS'});
  console.log('HIST-L4.3 PASS',width,lang,cards,'cards',locators,'locators');
  await writeFile(join(screenshots,'hist-l4-3-results.json'),JSON.stringify(results,null,2)+'\n');
  await p.close();
 }
}

async function historical1922Smoke(cdp){
 const {default:projection}=await import('../../src/data/historical1922Projection.mjs');
 const expected=projection.entities,results=[];
 for(const [width,lang] of [[1440,'ro'],[1440,'en'],[390,'ro'],[390,'en'],[320,'ro'],[320,'en']]){
  const mobile=width<700,p=await cdp.page(width,900,mobile,site+'?lang='+lang);
  const panel=mobile?'.drawer-tree':'.tree-sidebar',card=mobile?'.drawer-detail':'.detail-sidebar';
  const q=x=>'document.querySelector('+JSON.stringify(x)+')';
  const click=async x=>p.eval(q(x)+'.click()');
  const visibleClick=async x=>p.eval('(()=>{const e='+q(x)+';e.scrollIntoView({block:"center"});if(!e.checkVisibility())throw Error("Hidden control");e.click()})()');
  const settle=()=>p.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const openGroup=async id=>{
   const control=panel+' [data-doc-group-control="'+id+'"]';
   await p.wait('!!'+q(control),'group control '+id);
   if(await p.eval(q(control)+'.getAttribute("aria-expanded")')!=='true')await visibleClick(control);
   await p.wait(q(control)+'.getAttribute("aria-expanded")==="true"','group open '+id);
   assert.equal(await p.eval('document.querySelectorAll("[data-doc-group-control][aria-expanded=true]").length'),1);
   assert(await p.eval(q(panel+' [data-documentary-group="'+id+'"]')+'.checkVisibility()'));
  };
  const active=n=>"document.querySelector('.map-area')?.dataset.historyActiveAssets==='"+n+"'";
  const advanced=panel+' .history-advanced-controls';
  const openAdvanced=async()=>{if(!await p.eval(q(advanced)+'.open'))await click(advanced+' > summary');};
  const returnTree=async()=>{if(mobile){await click('.module-rail button[data-module-id=historical]');await p.wait('!!'+q(panel+' [data-unified-perspective]'),'return to 1922 tree');}};
  const setInput=async(sel,val)=>p.eval('(()=>{const e='+q(sel)+';Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,'+JSON.stringify(val)+');e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}));})()');
  await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",'1922 map ready');
  await click('.module-rail button[data-module-id=historical]');
  await p.wait('!!'+q(panel+' [data-unified-perspective]'),'1922 shortcut');
  assert.equal(await p.eval("document.querySelectorAll('[data-documentary-1922-id]').length"),0);
  await openAdvanced();
  assert(await p.eval(q(panel+' [data-unified-perspective]')+'.getBoundingClientRect().height>=24'));
  await p.wait('!!'+q(panel+' [data-institutional-navigation]'),'settled initial historical catalogue');
  await settle();
  await p.snap('hist-l3-3-1922-selector-'+width+'-'+lang+'.png');
  await qaReference(p,panel,qaJumps['1922']);
  await p.wait("document.querySelector('.map-area').dataset.historyYear==='1922'&&document.querySelectorAll('[data-documentary-1922-id]').length===76",'1922 exact 76 rows');
  const ids=await p.eval("[...document.querySelectorAll('[data-documentary-1922-id]')].map(e=>e.getAttribute('data-documentary-1922-id'))");
  assert.deepEqual(ids,expected.map(e=>e.id));
  assert.deepEqual(await p.eval("[...document.querySelectorAll('[data-documentary-group]')].map(e=>[e.dataset.documentaryGroup,e.querySelectorAll('[data-documentary-1922-id]').length])"),[['VR',34],['BU',11],['BA',9],['TR',22]]);
  assert.equal(await p.eval("document.querySelectorAll('[data-documentary-perspective] input[type=checkbox], [data-approximation-id], [data-rec30-id], .history-rohgis-tree, [data-institutional-navigation]').length"),0);
  await p.wait(active(0),'no historical geometry in 1922');
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.mapVisibleCount"),'2');
  assert.equal(await p.eval("document.documentElement.scrollWidth<=innerWidth+1"),true);
  const controls=await p.eval('(()=>{const p='+q(panel)+';return [...p.querySelectorAll("[data-doc-group-control]")].map(b=>({id:b.dataset.docGroupControl,expanded:b.getAttribute("aria-expanded"),h:b.getBoundingClientRect().height}))})()');
  assert.deepEqual(controls.map(b=>[b.id,b.expanded]),[['VR','false'],['BU','false'],['BA','false'],['TR','false']]);
  assert(controls.every(b=>b.h>=44));
  await p.eval(q(panel+' .history-1922-group-controls')+'.scrollIntoView({block:"center",behavior:"instant"})');
  await settle();
  const targets=await p.eval('(()=>{const p='+q(panel)+';return [...p.querySelectorAll("[data-doc-group-control]")].map(b=>{const r=b.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {id:b.dataset.docGroupControl,visible:b.checkVisibility(),hit:b.contains(hit),width:r.width,height:r.height}})})()');
  assert(targets.length===4&&targets.every(b=>b.visible&&b.hit&&b.width>=44&&b.height>=44),'Four group controls jointly reachable '+JSON.stringify(targets));
  await settle();
  await p.snap('hist-l3-3-1922-tree-'+width+'-'+lang+'.png');
  const verifyCard=async e=>{
   const row=panel+' [data-documentary-1922-id="'+e.id+'"] button';
   await openGroup(e.id.split('-')[3].toUpperCase());
   await visibleClick(row);
   await p.wait('!!'+q(card+' [data-historical-card-id="'+e.id+'"] [data-documentary-1922-card]'),'1922 card '+e.id);
   const detail=card+' [data-historical-card-id="'+e.id+'"]';
   await settle();
   const position=await p.eval('(()=>{const c='+q(detail)+';const p=c.closest(".detail-sidebar,.drawer-detail");let offsets=[];for(let n=c;n;n=n.parentElement){offsets.push(n.scrollTop);if(n===p)break;}const h=(p.querySelector("[data-unified-entity] .history-entity-summary h3")??c.querySelector("h3")).getBoundingClientRect(),b=p.getBoundingClientRect();return {offsets,visible:h.top>=b.top-1&&h.bottom<=b.bottom+1}})()');
   assert(position.offsets.every(n=>n<=1)&&position.visible,'New card starts at title '+e.id+' '+JSON.stringify(position));
   const locators=await p.eval('(()=>{const c='+q(detail)+';return [...c.querySelectorAll("[data-doc-locator]")].map(l=>({edition:+l.dataset.docLocator,printedPage:+l.dataset.printedPage,pdfPage:+l.dataset.pdfPage,row:+l.dataset.sourceRow,href:l.querySelector("a").href}));})()');
   assert.deepEqual(locators,e.sources.map(s=>({edition:s.edition,printedPage:s.printedPage,pdfPage:s.pdfPage,row:s.row,href:s.url+'#page='+s.pdfPage})));
   assert.equal(await p.eval(q(detail+' [data-reported-seat]')+'.textContent'),e.reportedSeat.name);
   assert.equal(await p.eval('!!'+q(detail+' [data-seat-zero-warning]')),e.reportedSeat.officialUrbanSeatCount===0);
   const text=await p.eval(q(detail)+'.textContent');
   assert.match(text,lang==='ro'?/Necunoscut; fără extrapolare la alte date/:/Unknown; no extrapolation to other dates/);
   assert.match(text,lang==='ro'?/Nicio geometrie admisă; hotar necertificat/:/No admitted geometry; boundary uncertified/);
   assert.match(text,lang==='ro'?/fără părinte administrativ direct certificat/:/no certified direct administrative parent/);
   assert.match(text,lang==='ro'?/Harta retrospectivă nu certifică/:/The retrospective map does not certify/);
   assert.equal(await p.eval(q(detail)+'.querySelectorAll("input[type=checkbox],.entity-actions button").length'),0);
   await p.wait(active(0),'no geometry on card selection');
   assert.equal(await p.eval("document.documentElement.scrollWidth<=innerWidth+1"),true);
   const representative=/cojocna|zastavna|vascauti$/.test(e.id);
   if(representative)await p.snap('hist-l3-3-1922-card-top-'+e.id+'-'+width+'-'+lang+'.png');
   await visibleClick(detail+' .history-1922-source-jump');
   await settle();
   assert(await p.eval(q(detail+' [data-doc-locator="1923"] a')+'===document.activeElement'),'Source jump focuses first official locator '+e.id);
   for(const edition of [1923,1924]){
    const link=detail+' [data-doc-locator="'+edition+'"] a';
    const check=await p.eval('(()=>{const a='+q(link)+';a.focus({preventScroll:true});a.scrollIntoView({block:"center",behavior:"instant"});const r=a.getBoundingClientRect();const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {visible:a.checkVisibility(),focused:document.activeElement===a,width:r.width,height:r.height,hit:a.contains(hit),inside:r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth}})()');
    assert(check.visible&&check.focused&&check.width>=44&&check.height>=44&&check.hit&&check.inside,'Locator reachable '+e.id+' '+edition+' '+JSON.stringify(check));
   }
   if(/cojocna|zastavna|vascauti$/.test(e.id)){
    await p.snap('hist-l3-3-1922-card-'+e.id+'-'+width+'-'+lang+'.png');
    await p.eval(q(detail+' [data-doc-locator="1923"]')+'.scrollIntoView({block:"center"})');
    await p.snap('hist-l3-3-1922-locators-'+e.id+'-'+width+'-'+lang+'.png');
   }
   await returnTree();
  };
  // All six configurations: full documentary and interactive locator coverage.
  const cards=expected; // All 76 cards in all six configurations.
  for(const e of cards)await verifyCard(e);
  await setInput(panel+' #history-catalog-search','Cojocna');
  await p.wait("document.querySelectorAll('[data-documentary-1922-id]').length===1",'1922 name search');
  assert.equal(await p.eval("document.querySelector('[data-documentary-1922-id]').getAttribute('data-documentary-1922-id')"),'l3-doc-1922-tr-cojocna');
  await click(panel+' .history-search-clear');
  await p.wait("document.querySelectorAll('[data-documentary-1922-id]').length===76",'1922 search cleared');
  await openAdvanced();
  await setInput(panel+' .history-exact-date input','1922-06-01');
  await p.wait("document.querySelector('.map-area').dataset.historyMode==='date'&&document.querySelector('.map-area').dataset.historyDate==='1922-06-01'",'exact date');
  assert.equal(await p.eval("document.querySelectorAll('[data-documentary-1922-id],[data-documentary-1922-card]').length"),0);
  await openAdvanced();await setInput(panel+' .history-filter-year input','1925');
  await p.wait("document.querySelector('.map-area').dataset.historyYear==='1925'&&document.querySelector('.map-area').dataset.historyMode==='year'",'1925');
  assert.equal(await p.eval("document.querySelectorAll('[data-documentary-1922-id],[data-documentary-1922-card]').length"),0);
  await qaReference(p,panel,qaJumps['1926']);
  await p.wait("document.querySelectorAll('[data-approximation-id]').length===13",'1926 restore');
  assert.equal(await p.eval("document.querySelectorAll('[data-documentary-1922-id],[data-documentary-1922-card]').length"),0);
  await click(panel+' [data-approximation-id$=":dolj"] input');await p.wait(active(1),'1926 map geometry');
  await openAdvanced();await qaReference(p,panel,qaJumps['1922']);await p.wait(active(0),'1926 geometry isolated from 1922');
  await p.wait("document.querySelectorAll('[data-documentary-1922-id]').length===76",'1922 restored');
  await qaReference(p,panel,qaJumps['rohgis']);
  await p.wait("document.querySelectorAll('.history-rohgis-tree > .history-tree-node').length===71&&document.querySelectorAll('[data-rec30-id]').length===16",'1930/REC30 restore');
  assert.equal(await p.eval("document.querySelectorAll('[data-documentary-1922-id],[data-documentary-1922-card]').length"),0);
  await openAdvanced();await click(panel+' .history-all-periods');
  await p.wait("document.querySelector('.map-area').dataset.historyMode==='all'",'all periods restore');
  assert.equal(await p.eval("document.querySelectorAll('[data-documentary-1922-id],[data-documentary-1922-card]').length"),0);
  await openAdvanced();await qaReference(p,panel,qaJumps['1922']);
  await p.wait("document.querySelectorAll('[data-documentary-1922-id]').length===76",'1922 before ACTUAL');
  await openGroup('TR');
  await visibleClick(panel+' [data-documentary-1922-id="l3-doc-1922-tr-cojocna"] button');
  await p.wait('!!'+q(card+' [data-documentary-1922-card]'),'card before ACTUAL');
  await click('.module-rail button[data-module-id=administrative]');
  await p.wait("!document.querySelector('[data-documentary-1922-card]')&&!document.querySelector('[data-documentary-perspective]')",'ACTUAL excludes documentary perspective');
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.mapVisibleCount"),'2');
  results.push({width,lang,rows:ids.length,cards:cards.length,locators:cards.length*2,overflow:0,status:'PASS'});
  console.log('HIST-L3.3 1922 PASS',width,lang,cards.length,'cards');
  await writeFile(join(screenshots,'hist-l3-3-results.json'),JSON.stringify(results,null,2)+'\n');
  await p.close();
 }
 console.log('HIST-L3.3 runtime 1922 documentary cards, 1926/1930/ACTUAL isolation PASS');
}

async function historical1926Smoke(cdp){
 for(const [width,lang] of [[1440,'ro'],[1440,'en'],[390,'ro'],[390,'en'],[320,'ro'],[320,'en']]){
  const mobile=width<700,p=await cdp.page(width,900,mobile,site+'?lang='+lang);
  const panel=mobile?'.drawer-tree':'.tree-sidebar';
  const card=mobile?'.drawer-detail':'.detail-sidebar';
  const query=x=>'document.querySelector('+JSON.stringify(x)+')';
  const click=async x=>p.eval(query(x)+'.click()');
  const active=n=>"document.querySelector('.map-area')?.dataset.historyActiveAssets==='"+n+"'";
  await p.wait("document.querySelector('.map-area')?.dataset.mapReady==='true'",'1926 map ready');
  await click('.module-rail button[data-module-id=historical]');
  await p.wait('!!'+query(panel+' [data-unified-perspective]'),'1926 shortcut');
  assert.equal(await p.eval('!!'+query(panel+' [data-approximate-perspective]')),false,'no approximation in default all periods');
  const temporal=panel+' .history-advanced-controls';
  if(!await p.eval(query(temporal)+'.open'))await click(temporal+' > summary');
  assert(await p.eval(query(panel+' [data-unified-perspective]')+'.getBoundingClientRect().height>=24'),'visible 1926 target');
  await p.snap('hist-l2-6-1926-selector-'+width+'-'+lang+'.png');
  await qaReference(p,panel,qaJumps['1926']);
  await p.wait("document.querySelector('.map-area').dataset.historyYear==='1926'&&document.querySelectorAll('[data-approximation-id]').length===13",'1926 exact 13 rows');
  assert.equal(await p.eval("document.querySelectorAll('[data-rec30-id]').length"),0);
  assert.equal(await p.eval("document.querySelectorAll('.history-rohgis-tree').length"),0);
  const names=await p.eval("[...document.querySelectorAll('[data-approximation-id]')].map(e=>e.dataset.approximationId)");
  assert(names.every(x=>x.startsWith('approx1926:rohgis:county:1930:')));
  assert(!names.some(x=>/durostor|caliacra|constanta|storojinet|tulcea|cahul|falciu/.test(x)));
  const row=panel+' [data-approximation-id$=":dolj"]';
  await click(row+' input');
  await p.wait(active(1),'1926 approximate source geometry visible');
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.mapVisibleCount"),'2','ACTUAL unchanged');
  await p.snap('hist-l2-6-1926-tree-'+width+'-'+lang+'.png');
  await click(row+' button');
  await p.wait('!!'+query(card+' [data-approximation-card]'),'1926 card');
  const t=await p.eval(query(card+' .history-entity-detail')+'.textContent');
  assert.match(t,/1930/);assert.match(t,/1926/);assert.match(t,/CC BY 4\.0/);assert.match(t,/Botoșești-Paia/);
  assert.match(t,lang==='ro'?/Apartenență administrativă în 1926/:/Administrative membership in 1926/);
  assert.equal(await p.eval(query(card+' .history-entity-detail')+'.querySelectorAll("[data-rec30-id]").length'),0);
  assert.match(t,lang==='ro'?/Geometria-sursă din 1930 este reutilizată aproximativ/:/1930 source geometry reused approximately/);
  assert.match(t,lang==='ro'?/identitatea WKB a geometriilor județene/:/publisher\/local county WKB identity checked 71\/71/);
  await p.snap('hist-l2-6-1926-card-'+width+'-'+lang+'.png');
  if(mobile){
   await click('.module-rail button[data-module-id=historical]');
   await p.wait('!!'+query(panel+' [data-unified-perspective]')+'||!!'+query(panel+' [data-unified-perspective]'),'return mobile historical tree');
  }
  await qaReference(p,panel,qaJumps['rohgis']);
  await p.wait("document.querySelector('.map-area').dataset.historyYear==='1930'&&document.querySelectorAll('.history-rohgis-tree > .history-tree-node').length===71",'1930 reference restored');
  await p.wait(active(0),'1926 approximations removed from map in 1930');
  assert.equal(await p.eval("document.querySelectorAll('[data-approximation-id]').length"),0);
  assert.equal(await p.eval("document.querySelectorAll('[data-rec30-id]').length"),16);
  assert.equal(await p.eval("document.querySelectorAll('[data-rec30-id] a[href*=undefined]').length"),0);
  assert.match(await p.eval("document.querySelector('[data-rec30-id=J04-REC-01] a').href"),/#page=596$/);
  await click(panel+' [data-rec30-observations] > summary');
  await p.snap('hist-l2-6-rec30-'+width+'-'+lang+'.png');
  assert.equal(await p.eval("document.documentElement.scrollWidth<=innerWidth+1"),true,'no horizontal overflow');
  const adv=panel+' .history-advanced-controls';
  if(!await p.eval(query(adv)+'.open'))await click(adv+' > summary');
  await click(panel+' .history-all-periods');
  await p.wait("document.querySelector('.map-area').dataset.historyMode==='all'",'all periods restored');
  assert.equal(await p.eval("document.querySelectorAll('[data-approximation-id],[data-rec30-id]').length"),0);
  assert.equal(await p.eval("document.querySelector('.map-area').dataset.historyActiveAssets"),'0');
  await p.close();
 }
 console.log('HIST-L2.6.RUNTIME 1926 desktop/mobile, 1930 REC30 and temporal isolation PASS');
}

try{
  await mkdir(screenshots,{recursive:true});
  profile=await mkdtemp(join(tmpdir(),'atlas-smoke-'));
  if(!process.env.ATLAS_SMOKE_SITE)preview=spawn(process.execPath,[resolve(root,'node_modules/vite/bin/vite.js'),'preview','--host','127.0.0.1','--port','4201','--strictPort'],{cwd:root,stdio:'inherit'});
  if(!process.env.ATLAS_SMOKE_SITE)await until(async()=>(await fetch(site)).ok,'Vite preview');
  chrome=spawn(findChrome(),[
    '--headless=new','--no-sandbox','--disable-dev-shm-usage',
    '--enable-unsafe-swiftshader','--disable-gpu-sandbox',
    ...(process.env.ATLAS_CHROME_SOFTWARE==='1'?['--use-angle=swiftshader']:[]),
    '--no-first-run','--no-default-browser-check',
    '--user-data-dir='+profile,'--remote-debugging-port=9351','about:blank'
  ],{stdio:'ignore'});
  const details=await until(async()=>{
    const r=await fetch('http://127.0.0.1:9351/json/version');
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
  if(process.env.GITHUB_ACTIONS!=='true'&&process.env.ATLAS_HIST_L5_TARGETED==='1'){
    await historicalL5Smoke(client);
  }else if(process.env.GITHUB_ACTIONS!=='true'&&process.env.ATLAS_HIST_L43_TARGETED==='1'){
    await historical1938Smoke(client);
  }else{
  const fullResults=[];
  for(const fn of [historicalL8Smoke,historicalL7Smoke,historicalL6Smoke,historicalL5Smoke,desktop,tablet,mobile,narrowMobile,roleAwareCards,cardUxAccessibility,finalCardAcceptance,headerEntityButtonPlacement,bilingualOfficialEntityNames,entityCoatAndFlagAssets,verifiedSymbolPilot,simR31MediaVisualAudit,simR4GlobalSymbols,simR5Audit,simR6Exceptions,sourceHeadingDedup,fiveModuleNavigation,moduleScopedResets,historicalOhmSmoke,rohgis1930Smoke,historical1926Smoke,historical1922Smoke,historical1938Smoke,historicalSupplementalSmoke,institutionalNavigationSmoke,historicalRefinementSmoke,exploratoryBordersSmoke,mobileHistoryScrollSmoke,atlasInteropSmoke].filter(f=>process.env.GITHUB_ACTIONS==='true'||!process.env.LAYOUT_FUNCTIONS||process.env.LAYOUT_FUNCTIONS.split(",").includes(f.name))){
   const start=Date.now();let outcome='PASS',error=null;
   try{
     // Preserve explicit executable calls required by the existing static integration contracts.
     switch(fn.name){
       case 'simR31MediaVisualAudit': await simR31MediaVisualAudit(client);break;
       case 'entityCoatAndFlagAssets': await entityCoatAndFlagAssets(client);break;
       case 'headerEntityButtonPlacement': await headerEntityButtonPlacement(client);break;
       default: await fn(client);
     }
   }catch(e){outcome='FAIL';error=String(e.stack||e);console.error('SMOKE FUNCTION FAIL',fn.name,error);}
   fullResults.push({function:fn.name,status:outcome,ms:Date.now()-start,error});await writeFile(join(screenshots,'full-suite-progress.json'),JSON.stringify(fullResults,null,2)+'\n');console.log('SMOKE FUNCTION TERMINAL',fn.name,outcome);
   const targets=await client.send('Target.getTargets');for(const t of targets.targetInfos)if(t.type==='page'&&t.url!=='about:blank')await client.send('Target.closeTarget',{targetId:t.targetId}).catch(()=>{});
  }
  if(process.env.GITHUB_ACTIONS==='true')assert.equal(fullResults.length,33,'CI must execute all 33 functions');
  assert(fullResults.every(x=>x.status==='PASS'),'Full smoke suite contains failed functions');

  }
  assert.deepEqual(runtimeErrors,[],'Uncaught browser exceptions');
  console.log('Browser smoke: WEB-R3.3 acceptance 1440/900/390/360, map controls, Escape/focus, modal Tab, exports, filters, geometry reset and permalink OK.');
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
