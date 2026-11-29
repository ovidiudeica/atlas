import {Fragment,lazy,Suspense,useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {EntityCardSection} from './EntityCardSection';
import {compareRohgisNames} from '../data/historicalDisplayOrder.mjs';
import {historicalEntryNames,historicalEntryType,historicalTypeLabel,historicalContextLabel,historicalGroupName} from '../data/historicalTerminology.mjs';
import {groupEvidenceStatus,hasInstitutionalSlices,institutionalSlices} from '../data/historicalInstitutionalView.mjs';
import {dateBounds,temporalQuery,temporalKey,sourceMatches,uniqueSourceVersion,groupEvidenceForQuery,evidenceTimeline,evidenceMatches,type TemporalQuery} from '../data/atlasTemporal.mjs';
import {projectHistoricalClusters,ohmClusterHints} from '../data/historicalClusters.mjs';
import {
  buildHistoricalOhmTree,validateOhmParentage,
  type OhmParentageLink,type OhmParentageRegister,type OhmTreeNode,
  type HistoricalDocumentaryParentRegistry
} from '../data/historicalOhmTree.mjs';
import {
  loadGeodataSharedAsset,loadGeodataSourceIndex,
  type GeodataSourceEntry,type GeodataSourceFeature,type GeodataSourceIndex
} from '../data/historicalGeodata.mjs';

import {
  loadRohgis1930Catalog,loadRohgis1930Feature,
  toRohgisGeodataEntry,type Rohgis1930Catalog,type Rohgis1930Version
} from '../data/historicalRohgis1930.mjs';

import {
  buildSupplementalTree,loadSupplementalCatalog,loadSupplementalFeature,
  type SupplementalCatalog,type SupplementalNode,type SupplementalRelation
} from '../data/historicalSupplemental.mjs';

const HistoricalInstitutionalNavigation=lazy(()=>import('./HistoricalInstitutionalNavigation').then(m=>({default:m.HistoricalInstitutionalNavigation})));
const HistoricalInstitutionalEvidence=lazy(()=>import('./HistoricalInstitutionalEvidence'));
type Locale='ro'|'en';
const urbanSubtypeLabel=(subtype:'municipiu'|'oraș',lang:Locale)=>lang==='ro'?subtype:subtype==='municipiu'?'Municipality':'Town';
const urbanEvidenceLabels={
 ro:{OFFICIAL_TEXT_OCR_ATTESTATION:'Text oficial contemporan (OCR)', '1930_STATISTICAL_SUBTYPE_ATTESTED_OCR':'Statut atestat statistic în 1930 (OCR)',OTHER_OFFICIAL_ATTESTATION_OCR:'Altă atestare oficială (OCR); statutul propus rămâne de verificat'},
 en:{OFFICIAL_TEXT_OCR_ATTESTATION:'Contemporary official text (OCR)', '1930_STATISTICAL_SUBTYPE_ATTESTED_OCR':'Subtype attested in 1930 statistical sources (OCR)',OTHER_OFFICIAL_ATTESTATION_OCR:'Other official attestation (OCR); proposed subtype still under review'}
};
const urbanItemLabels:Record<string,{ro:string;en:string}>={
 OFFICIAL_TEXT_OCR_ATTESTATION:{ro:'Text oficial contemporan',en:'Contemporary official text'},
 OFFICIAL_STATISTICAL_OCR:{ro:'Recensământ definitiv',en:'Final census'},
 OFFICIAL_PRELIMINARY_STATISTICAL_OCR:{ro:'Recensământ preliminar',en:'Preliminary census'},
 OFFICIAL_URBAN_LIST_OCR:{ro:'Listă oficială de comune urbane (fără subtip explicit)',en:'Official urban commune list (no explicit subtype)'},
 PRIOR_NORMATIVE_ACT_OCR:{ro:'Act normativ anterior (nu dovedește continuitatea)',en:'Earlier normative act (continuity not established)'},
 PRIOR_NORMATIVE_URBAN_CATEGORY_OCR:{ro:'Categorie urbană în act anterior',en:'Urban category in earlier act'}
};

export interface HistoricalGeodataSelection {
  entry:GeodataSourceEntry;
  feature:GeodataSourceFeature;
  parentEvidence?:OhmParentageLink|null;
  evidenceTimeKey?:string;
  sourceReportedParent?:string;
  sourceReportedParentNames?:{ro:string;en:string};
  supplementalRelation?:SupplementalRelation;
}
export interface HistoricalVisibilityChange {
  entry:GeodataSourceEntry;
  feature?:GeodataSourceFeature;
}

const labels={
  ro:{
    title:'OpenHistoricalMap — catalog istoric',subtitle:'139 de versiuni-sursă OHM. Geometriile și perioadele provin din OpenHistoricalMap; hotarele și ierarhiile nu sunt certificate independent.',
    search:'Caută entitate sau perioadă',onlyYear:'Numai versiunile cu interval-sursă care intersectează anul selectat',
    loading:'Se încarcă inventarul istoric…',loadGeom:'Se încarcă geometria originală…',
    empty:'Nu există versiuni ale sursei pentru acest filtru.',warning:'Geometrie-sursă necertificată',
    period:'Perioada declarată de sursă',source:'Sursă și proveniență',
    kind:'Tip sursă',geometry:'Geometrie',recenter:'Încadrează pe hartă',
    notes:'Observații ale sursei',sourceName:'Colecție',uncertain:'Interval incert / sursă necalificată',
    identity:'Identitate istorică (sursă)',sourceId:'ID sursă',original:'Fișierul original din Drive',
    noHierarchy:'Apartenența la un grup de colecție nu este o relație părinte–copil certificată.',
    indexed:'versiuni OHM'
  },
  en:{
    title:'OpenHistoricalMap — historical catalogue',subtitle:'139 OHM source versions. Geometries and periods come from OpenHistoricalMap; boundaries and hierarchies are not independently certified.',
    search:'Find entity or period',onlyYear:'Only source versions whose dates intersect the selected year',
    loading:'Loading historical source inventory…',loadGeom:'Loading original source geometry…',
    empty:'No source version matches this filter.',warning:'Uncertified source geometry',
    period:'Source-reported period',source:'Source and provenance',
    kind:'Source classification',geometry:'Geometry',recenter:'Zoom to boundary',
    notes:'Source observations',sourceName:'Collection',uncertain:'Unverified source interval',
    identity:'Historical identity (source)',sourceId:'Source ID',original:'Original Drive file',
    noHierarchy:'A source collection group is not a certified administrative parent–child relationship.',
    indexed:'OHM versions'
  }
};
const foldedSearch=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase();

const dateLabel=(e:GeodataSourceEntry,lang:Locale)=>
  e.sourcePeriod.kind==='undated'?(lang==='ro'?'Datare neverificată':'Undated / unverified'):
  e.sourcePeriod.kind==='snapshot'?
    (lang==='ro'?'Atestat în ':'Attested in ')+e.sourcePeriod.start?.slice(0,4):
  (e.sourcePeriod.start?.slice(0,4)||'?')+'–'+(e.sourcePeriod.end?.slice(0,4)||'?');

type FilteredOhmNode=OhmTreeNode&{
 shownVersions:GeodataSourceEntry[];
 shownChildren:FilteredOhmNode[];
};
const searchWords=(entry:GeodataSourceEntry)=>[
 entry.displayName.ro,entry.displayName.en,historicalEntryNames(entry).ro,historicalEntryNames(entry).en,entry.sourceGroup,
 entry.sourcePeriod.start||'',entry.sourcePeriod.end||'',
 String(entry.sourceRelationId),entry.id
];

export function HistoricalGeodataBrowser({
  time,onTime,lang,onSelect,selectedId,onFiltersActiveChange,
  visibleIds,onVisibilityChange
}:{
 time:TemporalQuery;onTime:(time:TemporalQuery)=>void;lang:Locale;
 onSelect:(selection:HistoricalGeodataSelection)=>void;
 selectedId:string|null;onFiltersActiveChange:(active:boolean)=>void;
 visibleIds:string[];
 onVisibilityChange:(changes:HistoricalVisibilityChange[],visible:boolean)=>void;
}){
 const [index,setIndex]=useState<GeodataSourceIndex|null>(null);
 const [parentage,setParentage]=useState<OhmParentageRegister|null>(null);
 const [documentaryParents,setDocumentaryParents]=useState<HistoricalDocumentaryParentRegistry|null>(null);
 const [rohgis,setRohgis]=useState<Rohgis1930Catalog|null>(null);
 const [supplemental,setSupplemental]=useState<SupplementalCatalog|null>(null);
 const [supplementalError,setSupplementalError]=useState<string|null>(null);
 const [error,setError]=useState<string|null>(null);
 const [busy,setBusy]=useState<string|null>(null);
 const [query,setQuery]=useState('');
 const [navigationMode,setNavigationMode]=useState<'institutional'|'legacy'>(()=>new URLSearchParams(window.location.search).get('historyView')==='legacy'?'legacy':'institutional');
 const [advancedOpen,setAdvancedOpen]=useState(()=>navigationMode==='legacy');
 const year=time.year,yearOnly=time.mode!=='all';
 const [yearDraft,setYearDraft]=useState(String(year));
 const [expanded,setExpanded]=useState<Set<string>>(()=>new Set());
 const [openCategories,setOpenCategories]=useState<Set<string>>(()=>new Set(['romania']));
 const mounted=useRef(true);
 const paneRef=useRef<HTMLElement>(null);
 const jumpSequence=useRef(0);
 const [rohgisJump,setRohgisJump]=useState(0);
 const handleRohgisJump=useCallback((request:number)=>setRohgisJump(current=>current===request?0:current),[]);
 const t=labels[lang];
 const term=foldedSearch(query.trim());
 const filtering=Boolean(term)||yearOnly;
 const visibleSet=useMemo(()=>new Set(visibleIds),[visibleIds]);
 const headings=lang==='ro'?{
   title:'Entități istorice',search:'Caută în arbore',searchHint:'Denumire, perioadă sau ID sursă',
   clear:'Șterge căutarea',year:'An',yearFilter:'Filtrează după an',
   groups:'grupuri-sursă',versions:'versiuni',results:'rezultate',
   documentary:'părinți fără geometrie',noGeometry:'Fără geometrie · doar documentar',
   documentation:'Dovezi istorice',documentWindow:'Perioadă documentată (nu dată de înființare/desființare)',
   methodological:'Despre ierarhie și limite',
   methodologicalBody:'Clusterele sunt containere editoriale, nu entități sau părinți administrativi. Relațiile OHM documentate sunt limitate la ferestrele probatorii. Relațiile declarate de RoHGIS și HistoGIS rămân distincte de apartenența calificată. Geometriile-sursă nu sunt hotare juridice certificate.',
   independent:'Legături documentate pentru anul ales',
   version:'Versiune OHM',versionsPlural:'Versiuni geometrice',
   notDated:'Geometria-sursă nu are o datare suficientă pentru perspectiva selectată. Alege toate perioadele pentru a examina versiunea-sursă.',
   show:'Afișează geometria',hide:'Ascunde geometria',
   sourceParent:'Părinte documentat, fără certificarea geometriei',
   pending:'Fără părinte administrativ proiectat în perspectiva selectată',
   visible:'bife active'
 }:{
   title:'Historical entities',search:'Search tree',searchHint:'Name, period or source ID',
   clear:'Clear search',year:'Year',yearFilter:'Filter by year',
   groups:'source groups',versions:'versions',results:'matches',
   documentary:'geometry-free parents',noGeometry:'No geometry · documentary only',
   documentation:'Historical sources',documentWindow:'Documented window (not institutional birth/death)',
   methodological:'About hierarchy and limitations',
   methodologicalBody:'Clusters are editorial navigation folders, not entities or administrative parents. Documented OHM relationships are limited to their evidence windows. RoHGIS and HistoGIS source-reported relations remain distinct from qualified membership. Source geometries are not certified legal boundaries.',
   independent:'Documented links for reference year',
   version:'OHM version',versionsPlural:'Geometry versions',
   notDated:'The source geometry is not sufficiently dated for this temporal perspective. Choose all periods to inspect the source version.',
   show:'Show geometry',hide:'Hide geometry',
   sourceParent:'Documented parent, without boundary certification',
   pending:'No projected administrative parent in the selected perspective',
   visible:'checked geometries'
 };
 useEffect(()=>{setYearDraft(String(year));},[year]);
 useEffect(()=>{onFiltersActiveChange(filtering);},
   [filtering,onFiltersActiveChange]);
 useEffect(()=>{
   mounted.current=true;
   let active=true;
   const base=import.meta.env.BASE_URL;
   // Independent load: a supplemental failure must not block OHM / 1930.
   loadSupplementalCatalog(base).then(data=>{if(active)setSupplemental(data);})
     .catch(err=>{if(active)setSupplementalError(String(err));});
   Promise.all([
     loadGeodataSourceIndex(base),
     fetch(base+'data/historical/v1/ohm-parentage.json').then(async response=>{
       if(!response.ok)throw Error('Parentage register HTTP '+response.status);
       return response.json() as Promise<OhmParentageRegister>;
     }),
     fetch(base+'data/historical/v1/documentary-parents.json').then(async response=>{
       if(!response.ok)throw Error('Documentary parents HTTP '+response.status);
       return response.json() as Promise<HistoricalDocumentaryParentRegistry>;
     }),
     loadRohgis1930Catalog(base),
     fetch(base+'data/historical/v1/documentary-parents-extensions.json').then(async response=>{
       if(!response.ok)throw Error('Documentary extensions HTTP '+response.status);
       return response.json() as Promise<HistoricalDocumentaryParentRegistry>;
     }),
     fetch(base+'data/historical/v1/ohm-parentage-extensions.json').then(async response=>{
       if(!response.ok)throw Error('Parentage extensions HTTP '+response.status);
       return response.json() as Promise<OhmParentageRegister>;
     })
   ]).then(([sources,register,parents,rohgis1930,docExt,linkExt])=>{
     const mergedParents={...parents,nodes:[...parents.nodes,...docExt.nodes]};
     const mergedRegister={...register,links:[...register.links,...linkExt.links]};
     const gate=validateOhmParentage(sources,mergedRegister,mergedParents);
     if(!gate.ok)throw Error('OHM parentage: '+gate.errors.join('; '));
     if(active){setIndex(sources);setParentage(mergedRegister);setDocumentaryParents(mergedParents);setRohgis(rohgis1930);}
   }).catch(err=>{if(active)setError(String(err));});
   return ()=>{active=false;mounted.current=false;};
 },[]);
 const tree=useMemo(()=>index&&parentage&&documentaryParents?
   buildHistoricalOhmTree(index,parentage,year,documentaryParents,time):
   null,[index,parentage,documentaryParents,year,time]);
 const groupEvidence=useMemo(()=>groupEvidenceForQuery(parentage?.links??[],time),[parentage,time]);
 const timeline=useMemo(()=>evidenceTimeline(parentage?.links??[],time),[parentage,time]);
 const rohgisCounties=useMemo(()=>{
   if((time.mode!=='all'&&year!==1930)||!rohgis)return [] as {county:Rohgis1930Version;plasi:Rohgis1930Version[];urban:Rohgis1930Version[]}[];
   const map=new Map<string,{county:Rohgis1930Version;plasi:Rohgis1930Version[];urban:Rohgis1930Version[]}>();
   for(const version of rohgis.versions.filter(v=>v.kind==='judet'))
     map.set(version.entityId,{county:version,plasi:[],urban:[]});
   for(const version of rohgis.versions.filter(v=>v.kind==='plasa'))
     map.get(version.parentId)?.plasi.push(version);
   for(const version of rohgis.versions.filter(v=>v.kind==='urban_unit'))
     map.get(version.parentId)?.urban.push(version);
   for(const group of map.values()){
     group.plasi.sort(compareRohgisNames);
     group.urban.sort(compareRohgisNames);
   }
   return [...map.values()].sort((a,b)=>compareRohgisNames(a.county,b.county));
 },[rohgis,year,time.mode]);
 const matchesRohgis=(x:string)=>!term||foldedSearch(x).includes(term);
 const matchesRohgisVersion=(v:Rohgis1930Version)=>[v.nameRo,v.entityId,v.versionId,v.start,v.end].some(matchesRohgis)||Boolean(v.urbanClassification&&[v.urbanClassification.pointAlias??'',v.urbanClassification.subtype,urbanSubtypeLabel(v.urbanClassification.subtype,'en'),v.urbanClassification.subtype==='municipiu'?'municipii municipalities':'orașe towns'].some(matchesRohgis));
 const hasRohgisMatch=rohgisCounties.some(group=>
   matchesRohgisVersion(group.county)||[...group.plasi,...group.urban].some(v=>matchesRohgisVersion(v)));
 const filteredRoots=useMemo(()=>{
   if(!tree)return {regions:[],counties:[],comitates:[]} as {
     regions:FilteredOhmNode[];counties:FilteredOhmNode[];comitates:FilteredOhmNode[];
   };
   function filterNode(node:OhmTreeNode,inheritedMatch=false):FilteredOhmNode|null{
     // Institutional hierarchy is documentary. Source geometry date
     // qualification remains separate, including for undated OHM children.
     const available=yearOnly?
       (node.activeEntries.length?node.activeEntries:
         (groupEvidence.get(node.group)?.length)?node.versions:[]):node.versions;
     const groupMatch=Boolean(term)&&foldedSearch(
       node.group+' '+node.name.ro+' '+node.name.en).includes(term);
     const matches=inheritedMatch||groupMatch;
     const shownVersions=!term||matches?available:
       available.filter(entry=>searchWords(entry).some(word=>foldedSearch(word).includes(term))||
          institutionalSlices(node.group,[entry]).some(slice=>[slice.label.ro,slice.label.en].some(name=>foldedSearch(name).includes(term))));
     const shownChildren=node.children.map(child=>filterNode(child,matches))
       .filter((child):child is FilteredOhmNode=>child!==null);
     // Geometry-free documentary parents can appear as root institutions
     // during their evidenced dates, even without an OHM geometry/child.
     const sourceChild=node.group==='Regatul României'&&hasRohgisMatch;
     if(!shownVersions.length&&!shownChildren.length&&!sourceChild&&
         (!node.documentaryOnly||(Boolean(term)&&!matches)))return null;
     return {...node,shownVersions,shownChildren};
   }
   return {
     regions:tree.roots.regions.map(node=>filterNode(node)).filter((n):n is FilteredOhmNode=>n!==null),
     counties:tree.roots.counties.map(node=>filterNode(node)).filter((n):n is FilteredOhmNode=>n!==null),
     comitates:tree.roots.comitates.map(node=>filterNode(node)).filter((n):n is FilteredOhmNode=>n!==null)
   };
 },[tree,term,yearOnly,hasRohgisMatch,groupEvidence]);
 const supplementalTree=useMemo(()=>buildSupplementalTree(supplemental,year,yearOnly,query,time),
   [supplemental,year,yearOnly,query,time]);
 const matchedCount=useMemo(()=>{
   const ids=new Set<string>();
   const visit=(node:FilteredOhmNode)=>{
     for(const entry of node.shownVersions)ids.add(entry.id);
     for(const child of node.shownChildren)visit(child);
   };
   for(const section of Object.values(filteredRoots))for(const root of section)visit(root);
   for(const group of rohgisCounties){
     const parentMatch=matchesRohgisVersion(group.county);
     if(parentMatch)ids.add(group.county.versionId);
     for(const v of [...group.plasi,...group.urban])if(parentMatch||matchesRohgisVersion(v))ids.add(v.versionId);
   }
   const visitSupplemental=(node:SupplementalNode)=>{
     ids.add(node.entry.id);node.children.forEach(visitSupplemental);
   };
   for(const family of supplementalTree)for(const region of family.groups)
     region.roots.forEach(visitSupplemental);
   return ids.size;
 },[filteredRoots,rohgisCounties,supplementalTree,term]);
 const clusters=useMemo(()=>projectHistoricalClusters(Object.values(filteredRoots).flat(),supplementalTree),[filteredRoots,supplementalTree]);
 const institutionalEntries=useMemo(()=>new Map<string,GeodataSourceEntry>([...(index?.entries??[]),...(supplemental?.entries??[])].map(e=>[e.id,e])),[index,supplemental]);
 async function selectEntry(entry:GeodataSourceEntry,parentEvidenceOverride?:OhmParentageLink|null){
   if(!index||busy)return;
   setBusy(entry.id);setError(null);
   try{
     const feature=await loadGeodataSharedAsset(index,entry,import.meta.env.BASE_URL);
     if(!mounted.current)return;
     const parentEvidence=parentEvidenceOverride===undefined?(tree?.nodes.get(entry.sourceGroup)?.parentEvidence||null):parentEvidenceOverride;
     onSelect({entry,feature,parentEvidence,evidenceTimeKey:temporalKey(time)});
   }catch(e){if(mounted.current)setError(String(e));}
   finally{if(mounted.current)setBusy(null);}
 }
 async function changeVisibility(entries:GeodataSourceEntry[],enable:boolean){
   if(!index||busy)return;
   const targets=entries.filter(entry=>enable?!visibleSet.has(entry.id):visibleSet.has(entry.id));
   if(!targets.length)return;
   setBusy(targets[0].id);setError(null);
   try{
     const changes=enable?
       await Promise.all(targets.map(async entry=>({
         entry,feature:await loadGeodataSharedAsset(index,entry,import.meta.env.BASE_URL)
       }))):targets.map(entry=>({entry}));
     if(mounted.current)onVisibilityChange(changes,enable);
   }catch(e){if(mounted.current)setError(String(e));}
   finally{if(mounted.current)setBusy(null);}
 }
 async function selectRohgisVersion(version:Rohgis1930Version){
   if(!rohgis||busy)return;
   setBusy(version.versionId);setError(null);
   try{
     const feature=await loadRohgis1930Feature(rohgis,version,import.meta.env.BASE_URL);
     const parent=version.kind!=='judet'?
       rohgis.versions.find(v=>v.entityId===version.parentId)?.nameRo:null;
     if(mounted.current)onSelect({
       entry:toRohgisGeodataEntry(version),feature,
       sourceReportedParentNames:version.kind!=='judet'?{ro:'Județul '+(parent||'?'),en:(parent||'?')+' County'}:{ro:'Regatul României',en:'Kingdom of Romania'}
     });
   }catch(e){if(mounted.current)setError(String(e));}
   finally{if(mounted.current)setBusy(null);}
 }
 async function toggleRohgisVersion(version:Rohgis1930Version,enable:boolean){
   if(!rohgis||busy)return;
   setBusy(version.versionId);setError(null);
   try{
     const entry=toRohgisGeodataEntry(version);
     const changes=enable?[{entry,feature:await loadRohgis1930Feature(
       rohgis,version,import.meta.env.BASE_URL)}]:[{entry}];
     if(mounted.current)onVisibilityChange(changes,enable);
   }catch(e){if(mounted.current)setError(String(e));}
   finally{if(mounted.current)setBusy(null);}
 }
 async function selectSupplemental(node:SupplementalNode){
   if(!supplemental||busy)return;
   const entry=node.entry;
   setBusy(entry.id);setError(null);
   try{
     const feature=await loadSupplementalFeature(supplemental,entry,import.meta.env.BASE_URL);
     const parent=node.parent&&supplemental.entries.find(e=>e.id===node.parent?.parentId);
     if(mounted.current)onSelect({entry,feature,
       supplementalRelation:node.parent??undefined,evidenceTimeKey:temporalKey(time),
       sourceReportedParentNames:parent?historicalEntryNames(parent):undefined});
   }catch(e){if(mounted.current)setError(String(e));}
   finally{if(mounted.current)setBusy(null);}
 }
 async function toggleSupplemental(node:SupplementalNode,enable:boolean){
   if(!supplemental||busy)return;
   const entry=node.entry;
   setBusy(entry.id);setError(null);
   try{
     const changes=enable?[{entry,feature:await loadSupplementalFeature(
       supplemental,entry,import.meta.env.BASE_URL)}]:[{entry}];
     if(mounted.current)onVisibilityChange(changes,enable);
   }catch(e){if(mounted.current)setError(String(e));}
   finally{if(mounted.current)setBusy(null);}
 }
 function institutionalSupplementalNode(id:string):SupplementalNode|null{
   const entry=supplemental?.entries.find(e=>e.id===id);
   if(!entry)return null;
   const links=time.mode==='all'?[]:(supplemental?.relations??[]).filter(l=>l.childId===id&&!l.topologicalReviewRequired&&evidenceMatches(l,time));
   return {entry,children:[],parent:links.length===1?links[0]:null};
 }
 function selectInstitutionalVersion(id:string,groupLinkId:string|null){
   const entry=institutionalEntries.get(id);if(!entry)return;
   if(entry.sourceAdapter==='supplemental'){const node=institutionalSupplementalNode(id);if(node)void selectSupplemental(node);return;}
   const link=groupLinkId?parentage?.links.find(l=>l.id===groupLinkId)??null:null;
   void selectEntry(entry,link);
 }
 function toggleInstitutionalVersion(id:string,enable:boolean){
   const entry=institutionalEntries.get(id);if(!entry||!sourceMatches(entry,time))return;
   if(entry.sourceAdapter==='supplemental'){const node=institutionalSupplementalNode(id);if(node)void toggleSupplemental(node,enable);return;}
   void changeVisibility([entry],enable);
 }
 function renderSupplemental(node:SupplementalNode,depth:number):React.ReactNode{
   const entry=node.entry,checked=visibleSet.has(entry.id);
   const hasChildren=node.children.length>0;
   const open=expanded.has(entry.id)||Boolean(term);
   const title=historicalEntryNames(entry)[lang];
   return <div key={entry.id} className="history-supplemental-node" role="treeitem"
       data-supplemental-version={entry.id} aria-level={depth+1}
       aria-expanded={hasChildren?open:undefined}>
     <div className="history-tree-row" style={{paddingLeft:Math.min(depth,10)*10}}>
       {hasChildren?<button type="button" className="history-tree-expand" aria-expanded={open}
         aria-label={(open?(lang==='ro'?'Restrânge ':'Collapse '):(lang==='ro'?'Extinde ':'Expand '))+title} onClick={()=>toggleExpansion(entry.id)}>
         <span aria-hidden="true">{open?'▾':'▸'}</span>
       </button>:<span className="history-tree-leaf" aria-hidden="true"/>}
       <input type="checkbox" checked={checked} disabled={busy!==null}
         aria-label={(checked?headings.hide:headings.show)+' · '+title+' · '+dateLabel(entry,lang)}
         onChange={event=>void toggleSupplemental(node,event.target.checked)}/>
       <button type="button" className={'history-tree-name'+(selectedId===entry.id?' is-selected':'')}
         onClick={()=>void selectSupplemental(node)} title={entry.sourceType||title}>
         <span>{title}</span><small> · {dateLabel(entry,lang)}</small>
       </button>
       {node.parent&&<span className="history-source-unqualified"
         title={lang==='ro'?'Relație declarată de sursă, necertificată':'Source-reported relation, uncertified'}>~</span>}
     </div>
     {hasChildren&&open&&<div className="history-tree-children" role="group">
       {node.children.map(child=>renderSupplemental(child,depth+1))}
     </div>}
   </div>;
 }
 function renderRohgisTree(){
   const groups=rohgisCounties.filter(group=>
     matchesRohgisVersion(group.county)||[...group.plasi,...group.urban].some(v=>matchesRohgisVersion(v)));
   return <div className="history-tree-children history-rohgis-tree" role="group" tabIndex={-1} aria-label={lang==='ro'?'Configurația RoHGIS 1930':'RoHGIS 1930 configuration'}>
     <p className="history-documentary-label">
       {lang==='ro'?'Județe, plăși și unități urbane (1930) · RoHGIS · hotare-sursă necertificate':
         'Counties, plăși and urban units (1930) · RoHGIS · uncertified source boundaries'}
       {' · '}{groups.length} / 71
     </p>
     {time.mode==='date'&&<p className="history-documentary-label">{lang==='ro'?'Configurație anuală de referință: geometria nu este calificată pentru o zi exactă.':'Annual snapshot: geometry is not qualified for an exact day.'}</p>}
     {groups.map(({county,plasi,urban})=>{
       const parentMatch=matchesRohgisVersion(county);
       const shownPlasi=parentMatch?plasi:plasi.filter(v=>matchesRohgisVersion(v));
       const shownUrban=parentMatch?urban:urban.filter(v=>matchesRohgisVersion(v));
       const shownMunicipii=shownUrban.filter(v=>v.urbanClassification?.subtype==='municipiu');
       const shownOrase=shownUrban.filter(v=>v.urbanClassification?.subtype==='oraș');
       const open=expanded.has(county.entityId)||Boolean(term);
       const isSelected=selectedId===county.versionId;
       return <div key={county.entityId} className="history-tree-node" role="treeitem" aria-level={2}>
         <div className="history-tree-row" style={{paddingLeft:10}}>
           <button type="button" className="history-tree-expand" aria-expanded={open}
             aria-label={(open?(lang==='ro'?'Restrânge ':'Collapse '):(lang==='ro'?'Extinde ':'Expand '))+county.nameRo}
             onClick={()=>toggleExpansion(county.entityId)}>
             <span aria-hidden="true">{open?'▾':'▸'}</span>
           </button>
           <input type="checkbox" checked={visibleSet.has(county.versionId)} disabled={busy!==null||!sourceMatches(toRohgisGeodataEntry(county),time)}
             aria-label={(lang==='ro'?'Afișează județul ':'Show county ')+county.nameRo}
             onChange={e=>void toggleRohgisVersion(county,e.target.checked)}/>
           <button type="button" className={'history-tree-name'+(isSelected?' is-selected':'')}
             onClick={()=>void selectRohgisVersion(county)}>{county.nameRo}</button>
           <span className="history-source-version-count" title={lang==='ro'?'Plăși / unități urbane':'Plăși / urban units'}>{plasi.length} / {urban.length}</span>
         </div>
         {open&&<div className="history-tree-children" role="group">
           {([['plasa',shownPlasi],['municipiu',shownMunicipii],['oraș',shownOrase]] as const).map(([kind,units])=>units.length>0&&<Fragment key={kind}>
             <p className="history-documentary-label" role="presentation">{kind==='plasa'?'Plăși':kind==='municipiu'?(lang==='ro'?'Municipii (clasificare documentară)':'Municipalities (documentary classification)'):(lang==='ro'?'Orașe (clasificare documentară)':'Towns (documentary classification)')} · {units.length}</p>
             {units.map(unit=><div key={unit.entityId} data-rohgis-kind={unit.kind} data-urban-subtype={unit.urbanClassification?.subtype} className="history-tree-row" role="treeitem" aria-level={3} style={{paddingLeft:25}}>
               <span className="history-tree-leaf" aria-hidden="true"/>
               <input type="checkbox" checked={visibleSet.has(unit.versionId)} disabled={busy!==null||!sourceMatches(toRohgisGeodataEntry(unit),time)}
                 aria-label={(kind==='plasa'?(lang==='ro'?'Afișează plasa ':'Show plasa '):(lang==='ro'?'Afișează '+kind+' ':'Show '+(kind==='municipiu'?'municipality':'town')+' '))+unit.nameRo}
                 onChange={e=>void toggleRohgisVersion(unit,e.target.checked)}/>
               <button type="button" className={'history-tree-name'+(selectedId===unit.versionId?' is-selected':'')}
                 onClick={()=>void selectRohgisVersion(unit)}>{unit.nameRo}</button>
             </div>)}
           </Fragment>)}
         </div>}
       </div>;
     })}
   </div>;
 }
 useEffect(()=>{
   if(navigationMode!=='legacy'||!rohgisJump||time.mode!=='year'||year!==1930||term||!hasRohgisMatch)return;
   const frame=requestAnimationFrame(()=>{
     const target=paneRef.current?.querySelector<HTMLElement>('.history-rohgis-tree');
     if(target&&target.getClientRects().length){target.scrollIntoView({block:'start',inline:'nearest'});target.focus({preventScroll:true});handleRohgisJump(rohgisJump);}
   });
   return ()=>cancelAnimationFrame(frame);
 },[navigationMode,rohgisJump,time.mode,year,term,hasRohgisMatch,expanded,openCategories,handleRohgisJump]);
 function setYearFilter(active:boolean){onTime(temporalQuery(active?'year':'all',year));}
 function openRohgis1930(){
   setQuery('');setYearDraft('1930');onTime(temporalQuery('year',1930));
   setRohgisJump(++jumpSequence.current);
   const kingdom=tree?.nodes.get('Regatul României');
   if(kingdom)setExpanded(old=>new Set([...old,kingdom.id]));
   setOpenCategories(old=>new Set([...old,'romania']));
 }
 function toggleExpansion(id:string){
   setExpanded(old=>{
     const next=new Set(old);
     if(next.has(id))next.delete(id);else next.add(id);
     return next;
   });
 }
 function renderVersion(entry:GeodataSourceEntry){
   const checked=visibleSet.has(entry.id);
   const isSourceDated=sourceMatches(entry,time);
   const blockedByUnqualifiedGeometry=yearOnly&&!isSourceDated;
   return <div key={entry.id} className="history-tree-version-row" role="treeitem"
     aria-selected={selectedId===entry.id}>
     <input type="checkbox" checked={checked} disabled={busy!==null||blockedByUnqualifiedGeometry}
       title={blockedByUnqualifiedGeometry?headings.notDated:undefined}
       aria-label={(checked?headings.hide:headings.show)+' · '+historicalEntryNames(entry)[lang]+' '+dateLabel(entry,lang)}
       onChange={event=>void changeVisibility([entry],event.target.checked)}/>
     <button type="button" className={'history-version-button'+(selectedId===entry.id?' is-selected':'')}
       onClick={()=>void selectEntry(entry)} disabled={busy!==null}
       aria-current={selectedId===entry.id?'true':undefined}
       title={historicalEntryNames(entry)[lang]+' · OHM '+entry.sourceRelationId}>
       <span className="history-version-details">
         <span className="history-version-period">{entry.sourcePeriod.start??'?'} — {entry.sourcePeriod.end??'?'}</span>
         <span className="history-version-id">OHM {entry.sourceRelationId}</span>
       </span>
     </button>
   </div>;
 }
 function renderNode(node:FilteredOhmNode,depth:number):React.ReactNode{
   const key=node.id;
   const split=hasInstitutionalSlices(node.group);
   const slices=institutionalSlices(node.group,node.shownVersions);
   const windows=groupEvidence.get(node.group)??[];
   const evidenceStatus=time.mode==='all'&&windows.length?'historical_windows':groupEvidenceStatus(windows);
   const active=uniqueSourceVersion(node.shownVersions,time);
   const temporallyUnqualified=yearOnly&&!active&&node.shownVersions.length>0;
   const hasRohgisChildren=node.group==='Regatul României'&&hasRohgisMatch;
   const hasDetails=split||windows.length>0||Boolean(node.documentaryOnly)||node.shownVersions.length>1||
     node.shownChildren.length>0||temporallyUnqualified||hasRohgisChildren;
   const isExpanded=expanded.has(key)||Boolean(term);
   const quickEntry=split?null:((active&&node.shownVersions.some(e=>e.id===active.id)?active:null)||
     (!yearOnly&&node.shownVersions.length===1?node.shownVersions[0]:null));
   const activeChecked=Boolean(quickEntry&&visibleSet.has(quickEntry.id));
   const title=node.documentaryOnly?node.name[lang]:split?historicalGroupName(node.group,lang,node.name)+(lang==='ro'?' · grup-sursă':' · source group'):node.shownVersions[0]?historicalEntryNames(node.shownVersions[0])[lang]:historicalGroupName(node.group,lang,node.name);
   return <div key={key} className="history-tree-node" role="treeitem"
     data-history-group={node.group} data-institutional-group={split?'true':undefined} data-parent-evidence={evidenceStatus} aria-level={depth+1} aria-expanded={hasDetails?isExpanded:undefined}>
     <div className={'history-tree-row'+(node.parentEvidence?' has-qualified-parent':'')}
       style={{paddingLeft:Math.min(depth,10)*10}}>
       {hasDetails?<button type="button" className="history-tree-expand"
         aria-label={(isExpanded?(lang==='ro'?'Restrânge ':'Collapse '):(lang==='ro'?'Extinde ':'Expand '))+title}
         aria-expanded={isExpanded} onClick={()=>toggleExpansion(key)}>
         <span aria-hidden="true">{isExpanded?'▾':'▸'}</span>
       </button>:<span className="history-tree-leaf" aria-hidden="true"/>}
       {split?<span className="history-documentary-no-checkbox" title={lang==='ro'?'Container de referință fără geometrie proprie':'Reference group without its own geometry'} aria-hidden="true">—</span>:node.documentaryOnly?
         <span className="history-documentary-no-checkbox"
           aria-label={headings.noGeometry} title={headings.noGeometry}>—</span>:
         <input type="checkbox" disabled={!quickEntry||busy!==null}
           checked={activeChecked}
           aria-label={(activeChecked?headings.hide:headings.show)+' · '+title}
           title={quickEntry?dateLabel(quickEntry,lang):headings.notDated}
           onChange={event=>{if(quickEntry)void changeVisibility([quickEntry],event.target.checked);}}/>}
       <button type="button" className={'history-tree-name'+(quickEntry&&selectedId===quickEntry.id?' is-selected':'')}
         title={node.parentEvidence?headings.sourceParent:headings.pending}
         onClick={()=>{
           if(quickEntry)void selectEntry(quickEntry);
           else if(hasDetails)toggleExpansion(key);
         }}>
         <span>{title}</span>
         {ohmClusterHints(node.group).length>1&&<span className="history-source-unqualified" title={lang==='ro'?'Referințe editoriale multiple; nu sunt relații administrative':'Multiple editorial references; not administrative relations'}>~</span>}
          {node.parentEvidence&&<span className="history-qualified-link" title={lang==='ro'?'Apartenența grupului în fereastra documentată; nu a unei versiuni':'Group membership within documented window; not version-level'}>✓</span>}
         {evidenceStatus==='ambiguous_annual'&&<span className="history-source-unqualified" title={lang==='ro'?'Mai multe ferestre de apartenență în anul ales; fără părinte atribuit arbitrar':'Multiple membership windows in the selected year; no arbitrary parent'}>?</span>}
       </button>
       {temporallyUnqualified&&<span className="history-source-unqualified"
         title={headings.notDated} aria-label={headings.notDated}>?</span>}
       {node.documentaryOnly?
         <span className="history-documentary-mark" title={headings.noGeometry}>DOC</span>:
         <span className="history-source-version-count" title={headings.versionsPlural}>
           {node.shownVersions.length}
         </span>}
     </div>
     {hasDetails&&isExpanded&&<div className="history-tree-children" role="group">
       {node.documentaryOnly&&<div className="history-documentary-details">
         <p>{headings.noGeometry}</p>
         <p className="history-documentary-label">{headings.documentWindow}</p>
         {node.documentedWindows?.map(w=><p key={w.start+'-'+w.end}
           className="history-documentary-period">{w.start} — {w.end}</p>)}
         <p className="history-documentary-label">{headings.documentation}</p>
         <ul>{node.evidence?.map(item=><li key={item.url}>
           <a href={item.url} target="_blank" rel="noopener noreferrer">
             {item.type.replaceAll('_',' ')}
           </a>
           <span> — {item.detail}</span>
         </li>)}</ul>
       </div>}
       {windows.length>0&&<details className="history-parentage-sources history-group-evidence" data-group-evidence={evidenceStatus}>
         <summary>{lang==='ro'?'Apartenența documentară a grupului':'Documented group membership'} · {time.mode==='all'?(lang==='ro'?'toate perioadele':'all periods'):time.date??year}</summary>
         <p>{lang==='ro'?'Ferestre probatorii, nu certificarea unei versiuni geometrice sau a unei identități instituționale.':'Evidence windows, not certification of a geometry version or institutional identity.'}</p>
         {evidenceStatus==='ambiguous_annual'&&<p>{lang==='ro'?'Părinte anual nedeterminat; relațiile sunt afișate separat.':'Annual parent unresolved; relationships are listed separately.'}</p>}
         <ul>{windows.map(link=><li key={link.id}>{historicalGroupName(link.parentSourceGroup,lang,tree?.nodes.get(link.parentSourceGroup)?.name)} · {link.start} — {link.end}
           <ul>{link.evidence.map((item,i)=><li key={i}><a href={item.url} target="_blank" rel="noopener noreferrer">{item.type.replaceAll('_',' ')}</a> — {item.detail}</li>)}</ul>
         </li>)}</ul>
       </details>}
       {split&&<div className="history-institutional-slices" role="group" aria-label={lang==='ro'?'Tipuri instituționale declarate de sursă':'Source-reported institutional types'}>
         {slices.map(slice=><div key={slice.key} data-institutional-type={slice.type} className="history-institutional-slice">
           <p className="history-documentary-label">{slice.label[lang]} · {lang==='ro'?'tip-sursă, necertificat':'source type, uncertified'}</p>
           <div className="history-source-versions" role="group" aria-label={slice.label[lang]}>{slice.versions.map(renderVersion)}</div>
         </div>)}
       </div>}
       {!split&&(node.shownVersions.length>1||temporallyUnqualified)&&
         <div className="history-source-versions" role="group" aria-label={title+' — '+headings.versionsPlural}>
           {node.shownVersions.map(renderVersion)}
         </div>}
       {split&&node.shownChildren.length>0&&<p className="history-documentary-label">{lang==='ro'?'Relații documentate la nivelul grupului, nu al tipurilor de mai sus':'Documented group-level relationships, not assigned to the types above'}</p>}
       {node.shownChildren.map(child=>renderNode(child,depth+1))}
       {hasRohgisChildren&&renderRohgisTree()}
     </div>}
   </div>;
 }
 return <section ref={paneRef} className="tree-content history-geodata-pane" data-history-navigation-mode={navigationMode} aria-label={headings.title}>
   <header className="history-catalog-heading">
     <div className="history-catalog-heading-row">
       <h3>{headings.title}</h3>
       {navigationMode==='institutional'&&tree&&<span className="history-catalog-mark" role="status" title={headings.visible}>{visibleIds.length} {lang==='ro'?'active':'selected'}</span>}
     </div>
     {(navigationMode==='legacy'||!tree)&&<p className="history-catalog-stat" role="status">
       {tree?<>{tree.groupCount} {headings.groups} · {tree.sourceVersionCount} {headings.versions}
         {' · '}{tree.documentaryNodeCount} {headings.documentary}
         {' · '}{visibleIds.length} {headings.visible}
       {rohgis&&year===1930&&(lang==='ro'?' · RoHGIS 1930: 71 județe / 322 plăși / 172 unități urbane (20 municipii / 152 orașe, clasificare documentară)':' · RoHGIS 1930: 71 counties / 322 plăși / 172 urban units (20 municipalities / 152 towns, documentary classification)')}</>:t.loading}
     </p>}
   </header>
   <div className="history-navigation-switch" role="group" aria-label={lang==='ro'?'Perspectivă de navigare':'Navigation perspective'}>
     <button type="button" className="history-navigation-view" data-history-view="institutional" aria-pressed={navigationMode==='institutional'} onClick={()=>setNavigationMode('institutional')}>{lang==='ro'?'Arbore instituțional':'Institutional tree'}</button>
     <button type="button" className="history-navigation-view" data-history-view="legacy" aria-pressed={navigationMode==='legacy'} onClick={()=>setNavigationMode('legacy')}>{lang==='ro'?'Catalog anterior':'Previous catalogue'}</button>
   </div>
   <div className="history-catalog-filters">
     <label className="history-filter-label" htmlFor="history-catalog-search">{headings.search}</label>
     <div className="history-filter-search">
       <span className="history-search-symbol" aria-hidden="true">⌕</span>
       <input id="history-catalog-search" type="search" value={query}
         placeholder={headings.searchHint} autoComplete="off"
         onChange={event=>setQuery(event.target.value)}/>
       {query&&<button type="button" className="history-search-clear"
         onClick={()=>setQuery('')} aria-label={headings.clear} title={headings.clear}>×</button>}
     </div>
     <div className="history-filter-row">
       <label className="history-filter-year">{headings.year}
         <input type="number" min={1000} max={2100} value={yearDraft}
           onChange={event=>{
             const raw=event.target.value;
             setYearDraft(raw);
             const value=Number(raw);
             if(/^\d{4}$/.test(raw)&&Number.isInteger(value)&&value>=1000&&value<=2100){
               onTime(temporalQuery('year',value));
             }
           }} onBlur={()=>setYearDraft(String(year))}/>
       </label>
       <label className="history-filter-checkbox">
         <input type="checkbox" checked={yearOnly}
           onChange={event=>setYearFilter(event.target.checked)}/>
         <span>{lang==='ro'?'Filtru temporal':'Temporal filter'}</span>
       </label>
     </div>
     <details className="history-advanced-controls" open={navigationMode==='legacy'||advancedOpen} onToggle={event=>{if(event.target===event.currentTarget&&navigationMode!=='legacy')setAdvancedOpen(event.currentTarget.open);}}>
       <summary><span>{lang==='ro'?'Filtre temporale avansate':'Advanced time filters'}</span><small> · {time.mode==='all'?(lang==='ro'?'Toate perioadele':'All periods'):time.mode==='date'?time.date:year}</small></summary>
     <div className="history-exact-date">
       <label>{lang==='ro'?'Dată exactă':'Exact date'} <input type="date" min="1000-01-01" max="2100-12-31" value={time.date??''} onChange={event=>{
         const iso=event.target.value,b=dateBounds(iso),y=Number(iso.slice(0,4));
         if(!iso){onTime(temporalQuery('year',year));return;}
         if(b?.precision==='day'&&y>=1000&&y<=2100)onTime(temporalQuery('date',y,iso));
       }}/></label>
       <button type="button" className="history-all-periods" aria-pressed={time.mode==='all'} onClick={()=>onTime(temporalQuery('all',year))}>{lang==='ro'?'Toate perioadele':'All periods'}</button>
     </div>
     <p className="history-documentary-label" role="status" data-temporal-context={time.mode}>{time.mode==='all'?(lang==='ro'?'Toate versiunile; relații istorice în fișe, fără părinte temporal proiectat.':'All versions; historical relationships in records, no projected temporal parent.'):time.mode==='date'?(lang==='ro'?'Data selectată: ':'Selected date: ')+time.date:(lang==='ro'?'Suprapunere cu anul calendaristic: ':'Calendar-year overlap: ')+year}</p>
     </details>
     {rohgis&&tree&&<button type="button" className="history-rohgis-jump" onClick={openRohgis1930}>
       {lang==='ro'?'1930 — Județe și plăși':'1930 — Counties and plăși'}
     </button>}
     {navigationMode==='legacy'&&filtering&&tree&&<p className="history-filter-count" role="status">
       {matchedCount} {headings.results}
     </p>}
   </div>
   {error&&<p className="history-catalog-error" role="alert">{error}</p>}
   {busy&&<p className="history-catalog-loading" role="status">{t.loadGeom}</p>}
   {navigationMode==='legacy'&&tree&&matchedCount===0&&<p className="history-catalog-empty">{t.empty}</p>}
   {supplementalError&&<p className="history-catalog-error" role="status">
      {lang==='ro'?'Sursele complementare nu au putut fi încărcate: ':'Supplementary sources could not load: '}{supplementalError}
    </p>}
    {navigationMode==='institutional'&&tree&&<Suspense fallback={<p className="history-catalog-loading" role="status">{t.loading}</p>}><HistoricalInstitutionalNavigation time={time} lang={lang} query={query} entries={institutionalEntries} selectedId={selectedId} visibleIds={visibleIds} busy={busy!==null} onSelect={selectInstitutionalVersion} onToggle={toggleInstitutionalVersion} showRohgis={hasRohgisMatch} rohgisJump={rohgisJump} onRohgisJumpHandled={handleRohgisJump} rohgisTree={hasRohgisMatch?renderRohgisTree():null}/></Suspense>}
    {navigationMode==='legacy'&&clusters.length>0&&<div className="history-geodata-groups" role="group" aria-label={headings.title}>
      {clusters.map(cluster=><details key={cluster.id+(term?':search':':browse')}
        className="history-geodata-category history-institutional-cluster" data-history-cluster={cluster.id}
        open={Boolean(term)||openCategories.has(cluster.id)}
        onToggle={event=>{
          if(term||event.target!==event.currentTarget)return;
          const isOpen=event.currentTarget.open;
          setOpenCategories(previous=>{
            if(previous.has(cluster.id)===isOpen)return previous;
            const next=new Set(previous);
            if(isOpen)next.add(cluster.id);else next.delete(cluster.id);
            return next;
          });
        }}>
        <summary title={lang==='ro'?'Container editorial; nu este părinte administrativ':'Editorial folder; not an administrative parent'}><span className="history-category-name">{historicalContextLabel(cluster.id,lang,cluster[lang])}</span></summary>
        {cluster.roots.length>0&&<div className="history-tree-forest" role="tree" aria-label={historicalContextLabel(cluster.id,lang,cluster[lang])}>
          {cluster.roots.map(root=>renderNode(root,0))}
        </div>}
        {cluster.unattached.length>0&&<div className="history-cluster-unattached" data-history-review="unattached">
          <p className="history-documentary-label">{headings.pending}</p>
          <div className="history-tree-forest" role="tree" aria-label={headings.pending}>
            {cluster.unattached.map(root=>renderNode(root,0))}
          </div>
        </div>}
        {cluster.supplemental.map(({collection,group})=><details key={collection.id+':'+group.id+(term?':search':':browse')}
          className="history-catalog-method history-supplemental-category"
          data-supplemental-family={collection.sourceFamily} data-supplemental-region={group.id}
          open={Boolean(term)||openCategories.has(collection.id+':'+group.id)}
          onToggle={event=>{
            if(term||event.target!==event.currentTarget)return;
            const key=collection.id+':'+group.id;
            const isOpen=event.currentTarget.open;
            setOpenCategories(previous=>{
              if(previous.has(key)===isOpen)return previous;
              const next=new Set(previous);
              if(isOpen)next.add(key);else next.delete(key);
              return next;
            });
          }}>
          <summary>{group.name[lang]} · {collection.sourceFamily}</summary>
          <p className="history-documentary-label">{lang==='ro'?
            'Relații declarate de sursă, necertificate; secțiune de revizuire.':
            'Uncertified source-reported relationships; review section.'}</p>
          <div className="history-tree-forest" role="tree" aria-label={group.name[lang]}>
            {group.roots.map(root=>renderSupplemental(root,0))}
          </div>
        </details>)}
      </details>)}
    </div>}
   {tree&&<details className="history-catalog-method history-temporal-timeline">
     <summary>{lang==='ro'?'Cronologia ferestrelor documentare':'Documentary-window timeline'} · {timeline.length}</summary>
     <p>{lang==='ro'?'Începutul și sfârșitul dovezii, nu evenimente de înființare, desființare sau transfer certificate.':'Evidence starts and ends, not certified establishment, dissolution or transfer events.'}</p>
     <ul>{timeline.map(marker=><li key={marker.id}>{marker.date} · {marker.kind==='evidence_window_start'?(lang==='ro'?'început':'start'):(lang==='ro'?'sfârșit':'end')} · {historicalGroupName(marker.relationship.childSourceGroup,lang,tree?.nodes.get(marker.relationship.childSourceGroup)?.name)} → {historicalGroupName(marker.relationship.parentSourceGroup,lang,tree?.nodes.get(marker.relationship.parentSourceGroup)?.name)}</li>)}</ul>
   </details>}
   {tree&&<details className="history-catalog-method">
     <summary>{headings.methodological}</summary>
     <p>{headings.methodologicalBody}</p>
     <p>{lang==='ro'?'Relații proiectate':'Projected relationships'}: {tree.activeLinks.length} ({time.mode==='all'?(lang==='ro'?'toate perioadele':'all periods'):time.date??year}).</p>
   </details>}
 </section>;
}

export function HistoricalGeodataEntityCard({selection,lang,time,onLocate,onRelated}:{
 selection:HistoricalGeodataSelection;
 lang:Locale;
 time:TemporalQuery;
 onLocate:()=>void;
 onRelated:()=>void;
}){
 const {entry}=selection,t=labels[lang];
 const sameTime=selection.evidenceTimeKey===temporalKey(time);
 const parentEvidence=sameTime?selection.parentEvidence:null;
 const supplementalRelation=sameTime?selection.supplementalRelation:undefined;
 const sourceReportedParent=entry.sourceFamily==='ROHGIS'||sameTime?(selection.sourceReportedParentNames?.[lang]??selection.sourceReportedParent):undefined;
 const eligible=sourceMatches(entry,time);
 const citation=entry.sourceCitation;
 const urban=entry.urbanClassification;
 const institutionalLabel=historicalEntryNames(entry)[lang];
 return <section className="detail-content history-entity-detail">
   <div className="entity-card" key={entry.id}>
     <header className="entity-title">
       <span className="flag flag--coat" aria-hidden="true">◇</span>
       <div><h3>{institutionalLabel}</h3><small>{dateLabel(entry,lang)}</small></div>
     </header>
     <p className="source-caveat"><strong>{t.warning}</strong></p>
     {!eligible&&<p className="source-caveat" role="status">{lang==='ro'?'Geometria nu este afișată în perspectiva temporală selectată; fișa rămâne consultabilă.':'Geometry is not displayed in the selected temporal perspective; the record remains available.'}</p>}
     {!sameTime&&(selection.parentEvidence||selection.supplementalRelation)&&<p className="source-caveat">{lang==='ro'?'Perspectiva temporală s-a schimbat. Reselectează entitatea pentru relațiile curente.':'Temporal perspective changed. Reselect the entity for current relationships.'}</p>}
     <div className="entity-actions">
       <button type="button" onClick={onLocate} disabled={!eligible}>{t.recenter}</button>
       <button type="button" onClick={onRelated}>{lang==='ro'?'Caută în alte cataloage':'Search other catalogues'}</button>
     </div>
     <EntityCardSection title={t.identity} kind="identity">
       <dl className="metadata">
         <dt>{t.sourceId}</dt><dd>{entry.sourceFamily==='OHM'? (lang==='ro'?'Relație OHM ':'OHM relation ')+entry.sourceRelationId : entry.sourceExternalId??entry.id}</dd>
         <dt>{lang==='ro'?'Tip instituțional (editorial)':'Institutional type (editorial)'}</dt><dd>{historicalTypeLabel(historicalEntryType(entry),lang)}</dd>
         <dt>{t.kind}</dt><dd>{entry.sourceType||'—'}{entry.sourceRank&&<small> ({lang==='ro'?'rang-sursă':'source rank'} {entry.sourceRank})</small>}</dd>
         <dt>{lang==='ro'?'Denumiri originale de sursă':'Original source names'}</dt><dd>{entry.displayName.ro===entry.displayName.en?entry.displayName.ro:<>{entry.displayName.ro} <small>(RO)</small> / {entry.displayName.en} <small>(EN)</small></>}<small> · {lang==='ro'?'Eticheta editorială nu certifică identitatea sau tipul instituțional.':'Editorial label does not certify identity or institutional type.'}</small></dd>
         <dt>{t.period}</dt><dd>{entry.sourceAdapter==='supplemental'&&entry.sourcePeriod.kind!=='undated'?
           (entry.sourcePeriod.start??'?')+' — '+(entry.sourcePeriod.end??'?'):dateLabel(entry,lang)} ({t.uncertain})</dd>
         <dt>{t.geometry}</dt><dd>{entry.geometryId}</dd>
         {sourceReportedParent&&<>
           <dt>{entry.sourceAdapter==='supplemental'?(lang==='ro'?'Relație-părinte candidată':'Candidate parent relation'):(lang==='ro'?'Părinte declarat de RoHGIS':'RoHGIS-reported parent')}</dt>
           <dd>{sourceReportedParent}<small> ({lang==='ro'?'din atributele sursei, fără certificarea juridică a hotarului':'source attribute only, without legal boundary certification'})</small></dd>
         </>}
         {supplementalRelation&&<>
           <dt>{lang==='ro'?'Intervalul relației-sursă':'Source relation interval'}</dt>
           <dd>{supplementalRelation.start} — {supplementalRelation.end}
             <small> · {lang==='ro'?'necertificată juridic':'not legally certified'}</small></dd>
         </>}
         {parentEvidence&&<>
           <dt>{lang==='ro'?'Apartenență administrativă documentată (grup-sursă)':'Documented administrative membership (source group)'}</dt>
           <dd>{historicalGroupName(parentEvidence.parentSourceGroup,lang)}
             <small> ({parentEvidence.start}–{parentEvidence.end}; {lang==='ro'?
               'nu certifică versiunea, tipul instituțional sau hotarul':'does not certify the version, institutional type or boundary'})</small>
           </dd>
         </>}
       </dl>
     </EntityCardSection>
     {entry.sourceFamily==='ROHGIS'&&!urban&&<Suspense fallback={null}><HistoricalInstitutionalEvidence entry={entry} lang={lang}/></Suspense>}
     {urban&&<EntityCardSection title={lang==='ro'?'Clasificare administrativă documentară':'Documentary administrative classification'} kind="administrative">
       <dl className="metadata">
         <dt>{lang==='ro'?'Statut propus (1930)':'Proposed subtype (1930)'}</dt><dd data-urban-subtype={urban.subtype}>{urbanSubtypeLabel(urban.subtype,lang)}</dd>
         <dt>{lang==='ro'?'Nivel probatoriu':'Evidence level'}</dt><dd data-urban-evidence={urban.evidenceLevel}>{urbanEvidenceLabels[lang][urban.evidenceLevel]}</dd>
         <dt>{lang==='ro'?'Statut în stratul punctiform RoHGIS':'Status in RoHGIS point layer'}</dt><dd>{urban.pointStatus?urbanSubtypeLabel(urban.pointStatus,lang):(lang==='ro'?'Absent din stratul de puncte':'Missing from point layer')}{urban.pointAlias&&<small> · {urban.pointAlias}</small>}</dd>
       </dl>
       <p className="source-caveat">{lang==='ro'?'Clasificare propusă; facsimile neverificate, statut juridic și continuitate temporală necertificate. Hotarul și apartenența administrativă nu sunt certificate.':'Proposed classification; facsimiles not verified, legal status and temporal continuity not certified. Boundary and administrative membership are not certified.'}</p>
       <details className="history-parentage-sources">
         <summary>{lang==='ro'?'Atestări individuale':'Individual attestations'} · {urban.evidence.length}</summary>
         <ul>{urban.evidence.map((e,i)=><li key={e.source+'-'+i}>
           <a href={e.url} target="_blank" rel="noopener noreferrer">{e.title}</a>
           <span> — {urbanItemLabels[e.level]?.[lang]??e.level} · {e.referenceDate} · {e.locator}</span>
           {e.explicitSubtype&&<small> · {urbanSubtypeLabel(e.explicitSubtype,lang)}</small>}
           {e.note&&<small> · {e.note}</small>}
         </li>)}</ul>
       </details>
       {urban.population&&<details className="history-parentage-sources">
         <summary>{lang==='ro'?'Reconciliere demografică (recensământ)':'Population reconciliation (census)'}</summary>
         <dl className="metadata">
           <dt>{lang==='ro'?'Populația statornică · 29.12.1930':'Resident population · 29 Dec 1930'}</dt><dd>{urban.population.value.toLocaleString(lang==='ro'?'ro-RO':'en-GB')}</dd>
           <dt>{lang==='ro'?'Valori originale (poligon / punct)':'Original values (polygon / point)'}</dt><dd>{urban.population.sourceValues.polygon} / {urban.population.sourceValues.point}</dd>
           <dt>{lang==='ro'?'Sursă statistică':'Statistical source'}</dt><dd><a href={urban.population.url} target="_blank" rel="noopener noreferrer">{urban.population.title}</a> · {urban.population.locator}</dd>
         </dl>
         <p className="source-caveat">{lang==='ro'?'Valoare extrasă textual, separată de datele GIS. Componența teritorială și facsimilul nu sunt verificate; pot fi incluse comune suburbane.':'Textual extraction, separate from GIS attributes. Territorial scope and facsimile not verified; suburban communes may be included.'}</p>
       </details>}
     </EntityCardSection>}
     <EntityCardSection title={t.source} kind="cartographic">
       <dl className="metadata">
         <dt>{t.sourceName}</dt><dd>{entry.sourceGroup} · {entry.sourceFamily}</dd>
         {entry.sourceFamily==='ROHGIS'&&<>
           <dt>{lang==='ro'?'Autori și drepturi':'Authors and reuse rights'}</dt>
           <dd><a href="https://rohgis.ro/despre/" target="_blank" rel="noopener noreferrer">
             RoHGIS · CC BY 4.0</a>
             <small> · {entry.sourceRank?'Cezar Buterez':'Andrei Nacu, Cezar Buterez'}
             {' · '}{lang==='ro'?'vizualizare reproiectată, cu atribuire':'reprojected visualization with attribution'}</small>
           </dd>
         </>}
         {citation&&<>
           <dt>{lang==='ro'?'Autori și licență':'Authors and licence'}</dt>
           <dd>{citation.creator} · <a href={citation.url} target="_blank" rel="noopener noreferrer">{citation.title}</a>
             {' · '}<a href={citation.licenseUrl} target="_blank" rel="noopener noreferrer">{citation.license}</a></dd>
           <dt>{lang==='ro'?'Adaptare':'Adaptation'}</dt><dd>{citation.adaptation}</dd>
           <dt>{lang==='ro'?'Baza drepturilor':'Reuse rights basis'}</dt><dd>{citation.basis}</dd>
           <dt>{lang==='ro'?'Referințe originale':'Original references'}</dt>
           <dd>{citation.sourceUrls.map((url,i)=><Fragment key={url}>
             {i>0?' · ':''}<a href={url} target="_blank" rel="noopener noreferrer">{lang==='ro'?'Sursa':'Source'} {i+1}</a>
           </Fragment>)}</dd>
         </>}
         <dt>{entry.sourceAdapter==='supplemental'?(lang==='ro'?'Fișier-sursă':'Source file'):t.original}</dt>
         <dd>{citation?<a href={citation.url} target="_blank" rel="noopener noreferrer">{entry.sourceFilename}</a>:entry.sourceDriveFileId ?
           <a href={'https://drive.google.com/file/d/'+entry.sourceDriveFileId+'/view'}
             target="_blank" rel="noopener noreferrer">{entry.sourceFilename}</a> :
           <a href={'https://www.openhistoricalmap.org/relation/'+entry.sourceRelationId}
             target="_blank" rel="noopener noreferrer">{entry.sourceFilename}</a>}
             <small> · {entry.sourcePath}</small></dd>
       </dl>
       {entry.sourcePeriod.notes&&<p className="source-caveat">{entry.sourcePeriod.notes}</p>}
       {entry.id==='histogis-v9:version:9936'&&<p className="source-caveat">{lang==='ro'?'Conflict de tip în registrul HIST-MODULE.3: sursa indică Kingdom, iar atestarea documentară indică Duchy la data documentului. Identitatea pe întregul interval rămâne în revizuire.':'Type conflict in HIST-MODULE.3: source reports Kingdom, documentary attestation reports Duchy at the document date. Full-interval identity remains under review.'}</p> }
       {entry.sourceTagWarnings.length>0&&
         <details><summary>{t.notes}</summary><ul>{entry.sourceTagWarnings.map(x=><li key={x}>{x}</li>)}</ul></details>}
       {parentEvidence&&<details className="history-parentage-sources">
         <summary>{lang==='ro'?'Dovezi pentru apartenența administrativă':'Administrative membership evidence'}</summary>
         <ul>{parentEvidence.evidence.map(item=><li key={item.url}>
           <a href={item.url} target="_blank" rel="noopener noreferrer">{item.type.replaceAll('_',' ')}</a>
           <span> — {item.detail}</span>
         </li>)}</ul>
       </details>}
     </EntityCardSection>
   </div>
 </section>;
}
