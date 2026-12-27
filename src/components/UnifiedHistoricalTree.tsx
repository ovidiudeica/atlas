import {useEffect,useMemo,useState} from 'react';
import type {NativeRow} from '../data/unifiedHistorical.mjs';
import type {Graph,UnifiedHistoricalModel} from '../data/unifiedHistoricalContracts.mjs';
import type {RegistryRow,Slice} from '../data/unifiedHistorical.mjs';
import {foldHistoricalSearch} from '../data/historicalSearch.mjs';
import type { Locale } from '../data/territories';
const PAGE=40;
// Weak ownership: projections disappear when their immutable slice is released.
const treeCache=new WeakMap<Slice,Map<Locale,TreeData>>();
const kinds:Record<string,[string,string]>={county:['Județe','Counties'],judet:['Județe','Counties'],region:['Regiuni','Regions'],raion:['Raioane','Raions'],commune:['Comune','Communes'],suburban_commune:['Comune suburbane','Suburban communes'],municipality:['Municipii','Municipalities'],town:['Orașe','Towns'],sector:['Sectoare','Sectors'],agricultural_sector:['Sector agricol','Agricultural sector'],territory:['Teritorii','Territories'],root:['Instituții / jurisdicții','Institutions / jurisdictions'],event:['Evenimente','Events'],relation:['Apartenențe documentare','Documentary memberships'],observation:['Apartenențe observate','Observed memberships']};
const stringify=(v:unknown)=>typeof v==='string'?v:typeof v==='number'?String(v):'';
const rowName=(r:NativeRow,lang:Locale)=>r.display[lang]??r.version.name??r.version.native.nativeId;
type TreeData={rows:Map<string,NativeRow>;children:Map<string,string[]>;groups:Map<string,string[]>;parents:Map<string,string>;documentaryParents:Map<string,string>;unresolved:Set<string>;documentary:Set<string>};
function buildTree(slice:Slice,graph:Graph,lang:Locale):TreeData{
 const rows=new Map([...slice.rows,...slice.normative].map(r=>[r.version.id,r]));
 const documentaryParents=new Map<string,string>(),parents=new Map<string,string>(),children=new Map<string,string[]>(),groups=new Map<string,string[]>(),unresolved=new Set<string>(),documentary=new Set<string>();
 for(const rel of graph.relationships){
  if(rel.treeRole==='QUALIFIED_DIRECT_PARENT'&&rel.toVersionId&&rows.has(rel.fromVersionId)&&rows.has(rel.toVersionId)){
   parents.set(rel.fromVersionId,rel.toVersionId);
   const list=children.get(rel.toVersionId)??[];list.push(rel.fromVersionId);children.set(rel.toVersionId,list);
  }else if(slice.perspective.native.family==='DOC1897'&&rel.treeRole==='DOCUMENTARY_ASSERTION'&&rel.toVersionId&&rows.has(rel.fromVersionId)&&rows.has(rel.toVersionId)){
   documentaryParents.set(rel.fromVersionId,rel.toVersionId);documentary.add(rel.fromVersionId);
  }else if(rel.treeRole==='UNRESOLVED'||(!rel.toVersionId&&rel.treeRole!=='CONTEXT_ONLY'))unresolved.add(rel.fromVersionId);
  else if(rel.treeRole!=='CONTEXT_ONLY')documentary.add(rel.fromVersionId);
 }
 for(const [id,r] of rows)if(!parents.has(id)&&!documentaryParents.has(id)){
  const raw=r.nativeRecord,kind=stringify(raw.kind??raw.type??r.entity.kind);
  const group=unresolved.has(id)?'UNRESOLVED':r.version.native.family==='L8'?'CONTEXT:'+stringify(raw.county??'')+'|'+kind:kind||'OTHER';
  const a=groups.get(group)??[];a.push(id);groups.set(group,a);
 }
 const cmp=(a:string,b:string)=>rowName(rows.get(a)!,lang).localeCompare(rowName(rows.get(b)!,lang),lang==='ro'?'ro':'en')||a.localeCompare(b);
 for(const a of [...children.values(),...groups.values()])a.sort(cmp);
 return {rows,children,groups,parents,documentaryParents,unresolved,documentary};
}
function Paged({ids,render,lang,forced=false,label,kind,reveal}:{ids:string[];render:(id:string)=>React.ReactNode;lang:Locale;forced?:boolean;label:string;kind:string;reveal?:string}){
 const [open,setOpen]=useState(false),[limit,setLimit]=useState(PAGE);
 const revealIndex=reveal?ids.indexOf(reveal):-1;const effectiveLimit=Math.max(limit,revealIndex+1);const expanded=forced||open||revealIndex>=0;
 return <details className="history-unified-cluster" data-unified-cluster={kind} open={expanded} onToggle={e=>{if(!forced&&revealIndex<0)setOpen(e.currentTarget.open)}}>
  <summary>{label} <span className="history-unified-count">{ids.length}</span></summary>
  {expanded&&<div className="history-unified-children">{ids.slice(0,effectiveLimit).map(render)}
   {ids.length>effectiveLimit&&<button type="button" data-unified-more onClick={()=>setLimit(effectiveLimit+PAGE)}>{lang==='ro'?'Mai multe':'Show more'} · {Math.min(effectiveLimit,ids.length)}/{ids.length}</button>}
  </div>}
 </details>
}
export function UnifiedHistoricalTree({model,perspective,lang,query,selectedId,visibleIds,busy,onChoose,onToggle}:{model:UnifiedHistoricalModel;perspective:RegistryRow;lang:Locale;query:string;selectedId:string|null;visibleIds:string[];busy:boolean;onChoose:(row:NativeRow)=>void;onToggle:(row:NativeRow,enabled:boolean)=>void}){
 const [state,setState]=useState<{slice:Slice;graph:Graph}|null>(null),[error,setError]=useState<string|null>(null),[retry,setRetry]=useState(0);
 useEffect(()=>{let active=true;setState(null);setError(null);
  Promise.all([model.loadPerspective(perspective.id),model.getGraph(perspective.id)]).then(([slice,graph])=>{if(active)setState({slice,graph})}).catch(e=>{if(active)setError(String(e))});
  return()=>{active=false};
 },[model,perspective.id,retry]);
 const tree=useMemo(()=>{if(!state)return null;let m=treeCache.get(state.slice);if(!m){m=new Map();treeCache.set(state.slice,m)}let t=m.get(lang);if(!t){t=buildTree(state.slice,state.graph,lang);m.set(lang,t)}return t},[state,lang]);
 const ro=lang==='ro',term=foldHistoricalSearch(query.trim());
 const match=useMemo(()=>{
  if(!tree||!term)return null;const found=new Set<string>();
  for(const [id,r] of tree.rows){
   const raw=r.nativeRecord,txt=[rowName(r,lang),r.version.native.nativeId,r.entity.native.nativeId,...Object.values(r.display),...['name','recordId','county','category','act','date','before','after','parent','reference','source','locator','kind','documentaryLocatorId'].map(k=>stringify(raw[k])),...r.locators.map(x=>x.nativeLocator),...r.entityAssertions.flatMap(e=>[e.native.nativeId,...(e.aliases??[])]),...r.versionAssertions.map(v=>v.native.nativeId)].join(' ');
   if(foldHistoricalSearch(txt).includes(term)){found.add(id);let p=tree.parents.get(id)??tree.documentaryParents.get(id);while(p&&!found.has(p)){found.add(p);p=tree.parents.get(p)??tree.documentaryParents.get(p)}}
  }return found;
 },[tree,term,lang]);
 const visible=useMemo(()=>new Set(visibleIds),[visibleIds]);
 if(error)return <p role="alert">{ro?'Arborele unificat nu a putut fi încărcat.':'Unable to load unified tree.'} <button onClick={()=>setRetry(x=>x+1)}>{ro?'Reîncearcă':'Retry'}</button><small>{error}</small></p>;
 if(!tree||!state)return <p className="history-catalog-loading" role="status">{ro?'Se încarcă arborele calificat…':'Loading qualified tree…'}</p>;
 const show=(ids:string[])=>match?ids.filter(id=>match.has(id)):ids;
 const selectedPath=new Set<string>();let selectedKey=[...tree.rows].find(([,r])=>r.version.native.nativeId===selectedId)?.[0];while(selectedKey&&!selectedPath.has(selectedKey)){selectedPath.add(selectedKey);selectedKey=tree.parents.get(selectedKey)??tree.documentaryParents.get(selectedKey);}
 function render(id:string):React.ReactNode{
  const r=tree!.rows.get(id)!,native=r.version.native.nativeId,raw=r.nativeRecord,f=r.version.native.family;
  const kids=show(tree!.children.get(id)??[]),direct=tree!.parents.has(id),unresolved=tree!.unresolved.has(id),doc=tree!.documentary.has(id);
  const role=direct?'direct':unresolved?'unresolved':doc?'documentary':'editorial';
  const marker=direct?(ro?'Părinte calificat':'Qualified parent'):unresolved?(ro?'Relație nerezolvată':'Unresolved relation'):doc?(ro?'Relație documentară':'Documentary relation'):(ro?'Grup editorial':'Editorial group');
  const documentaryGroups=new Map<string,string[]>();
  for(const [child,parent] of tree!.documentaryParents)if(parent===id){const k=String(tree!.rows.get(child)?.nativeRecord.editorialGroup??"");const a=documentaryGroups.get(k)??[];a.push(child);documentaryGroups.set(k,a);}
  const name=rowName(r,lang),selected=selectedId===native;
  return <div className="history-unified-node" key={id} data-unified-version={native} data-unified-role={role}>
   <div className="history-tree-version-row history-unified-row" {...(f==='L5'?{'data-l5-version-id':native}:f==='L6'?{'data-l6-version-id':native}:f==='L7'?{'data-l7-version-id':native}:f==='L8'?{'data-l8-record-id':String(raw.recordId??native)}:{})}>
    {r.geometryUse&&f==='L5'&&<input type="checkbox" checked={visible.has(native)} disabled={busy} aria-label={(ro?'Afișează ':'Show ')+name} onChange={e=>onToggle(r,e.target.checked)}/>}
    <button type="button" className={'history-tree-name'+(selected?' is-selected':'')} aria-current={selected?'true':undefined} onClick={()=>onChoose(r)}>{name}</button>
    <span className={'history-unified-role role-'+role} title={marker} aria-label={marker}>{direct?'↳':unresolved?'?':doc?'≋':'·'}</span>
   </div>
   {[...documentaryGroups].map(([group,ids])=>{const filtered=show(ids);return filtered.length>0&&<Paged key={group} ids={filtered} render={render} lang={lang} forced={Boolean(match)} label={group+" · "+(ro?"Grup editorial / apartenență documentară":"Editorial group / documentary membership")} kind="documentary" reveal={filtered.find(x=>selectedPath.has(x))}/>})}
   {kids.length>0&&<Paged ids={kids} render={render} lang={lang} forced={Boolean(match)} label={ro?'Subordonări calificate':'Qualified subordinate units'} kind="direct" reveal={kids.find(x=>selectedPath.has(x))}/>}
  </div>
 }
 const label=(k:string)=>{if(k==='UNRESOLVED')return ro?'Referințe cu relații nerezolvate':'References with unresolved relationships';if(k.startsWith('CONTEXT:')){const [county,kind]=k.slice(8).split('|');return (county|| (ro?'Context neprecizat':'Unspecified context'))+' · '+(kinds[kind]?.[ro?0:1]??kind)}return kinds[k]?.[ro?0:1]??k};
 return <section className="history-geodata-category history-unified-tree" data-unified-tree={perspective.id}>
  <div className="history-unified-tree-header"><strong>{ro?'Arborele perspectivei':'Perspective tree'} · {tree.rows.size}</strong>
   <small>{ro?'Grupările sunt editoriale; numai subordonările marcate ↳ sunt relații directe calificate.':'Groups are editorial; only ↳ marks qualified direct relationships.'}</small>
   <small>{ro?'≋ documentar · ? nerezolvat · · editorial':'≋ documentary · ? unresolved · · editorial'}</small>
   <small>{ro?'Referință, nu interval juridic.':'Reference, not a legal interval.'}</small>
  </div>
  {[...tree.groups].map(([k,ids])=>{const filtered=show(ids);return filtered.length>0&&<Paged key={k+':'+term} ids={filtered} render={render} lang={lang} forced={Boolean(match)} label={label(k)} kind={k==='UNRESOLVED'?'unresolved':'editorial'} reveal={filtered.find(x=>selectedPath.has(x))}/>})}
  {match?.size===0&&<p role="status">{ro?'Nicio înregistrare potrivită.':'No matching records.'}</p>}
 </section>
}
