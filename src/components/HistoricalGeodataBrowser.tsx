import {Fragment,lazy,Suspense,useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {UnifiedHistoricalSelector,perspectiveForTime} from './UnifiedHistoricalSelector';
import type {NormativeNode,ReviewInventory} from '../data/historicalInstitutionalContexts.mjs';
import {historicalNormativeName} from '../data/historicalTerminology.mjs';
import {createUnifiedHistoricalModel} from '../data/unifiedHistoricalContracts.mjs';
import type {SearchHit} from '../data/unifiedHistoricalContracts.mjs';
import {nativeQuery,resolvePerspective} from '../data/unifiedHistorical.mjs';
import {UnifiedEntityPresentation,UnifiedHistoricalSearch} from './UnifiedHistoricalEntity';
import type {CardProjection} from './UnifiedHistoricalEntity';
import type {NativeRow} from '../data/unifiedHistorical.mjs';
import './unifiedHistoricalNavigation.css';
import type {Dispatch,SetStateAction} from 'react';
import {EntityCardSection} from './EntityCardSection';
import {HistoricalDocumentary1922Tree,HistoricalDocumentary1922Card} from './HistoricalDocumentary1922';
import {HistoricalL5Tree,HistoricalL5Card} from './HistoricalL5';
import {HistoricalL6Tree,HistoricalL6Card} from './HistoricalL6';
import {HistoricalL7Tree,HistoricalL7Card} from './HistoricalL7';
import {HistoricalL8Tree,HistoricalL8Card} from './HistoricalL8';
import {l8Perspective,hasL8Query,toL8Entry,l8AtTime,type L8Record} from '../data/historicalL8.mjs';
import {l7Perspective,toL7Entry,l7Record,type L7Record} from '../data/historicalL7.mjs';
import {l6Perspective,toL6Entry,l6Record,type L6Record} from '../data/historicalL6.mjs';
import {l5Perspective,l5ViewKey,toL5Entry,loadL5Feature,l5Record,type L5Record} from '../data/historicalL5.mjs';
import {HistoricalDocumentary1938Tree,HistoricalDocumentary1938Card} from './HistoricalDocumentary1938';
import {toDocumentary1897Entry} from '../data/documentary1897.mjs';
import {documentaryViewKey,documentaryEntryViewKey,toDocumentary1938Entry,documentary1938AtTime,isDocumentary1938Time,isDocumentary1940EventsTime} from '../data/historical1938.mjs';
import {documentary1922AtTime,isDocumentary1922Time,toDocumentary1922Entry} from '../data/historical1922.mjs';
import {foldHistoricalSearch,matchesRohgisSearch} from '../data/historicalSearch.mjs';
import {institutionForVersion,resolveInstitutionalIdentityQuery} from '../data/historicalConsolidatedInstitutions.mjs';
import {compareRohgisNames} from '../data/historicalDisplayOrder.mjs';
import {historicalCardPeriodLabel,historicalPeriodLabel} from '../data/historicalPresentation';
import {historicalEntryNames,historicalEntryType,historicalTypeLabel,historicalGroupName} from '../data/historicalTerminology.mjs';
import {dateBounds,temporalQuery,temporalKey,sourceMatches,evidenceMatches,evidenceTimeline,type TemporalQuery} from '../data/atlasTemporal.mjs';
import {
  validateOhmParentage,
  type OhmParentageLink,type OhmParentageRegister,
  type HistoricalDocumentaryParent,type HistoricalDocumentaryParentRegistry
} from '../data/historicalOhmTree.mjs';
import {
  loadGeodataSharedAsset,loadGeodataSourceIndex,
  type GeodataSourceEntry,type GeodataSourceFeature,type GeodataSourceIndex
} from '../data/historicalGeodata.mjs';

import {
  loadRohgis1930Catalog,loadRohgis1930Feature,
  toRohgisGeodataEntry,type Rohgis1930Catalog,type Rohgis1930Version
} from '../data/historicalRohgis1930.mjs';


import {approximate1926Entries,loadApproximate1926Feature,rec30AtTime,type ApproximationRecord} from '../data/historical1926.mjs';

const HistoricalInstitutionalNavigation=lazy(()=>import('./HistoricalInstitutionalNavigation').then(m=>({default:m.HistoricalInstitutionalNavigation})));
const UnifiedHistoricalTree=lazy(()=>import('./UnifiedHistoricalTree').then(m=>({default:m.UnifiedHistoricalTree})));
const HistoricalInstitutionalEvidence=lazy(()=>import('./HistoricalInstitutionalEvidence'));
import type { Locale } from '../data/territories';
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
  feature?:GeodataSourceFeature;
  loadFeature?:()=>Promise<GeodataSourceFeature>;
  documentaryType?:string;
  documentaryRecord?:HistoricalDocumentaryParent;
  documentaryWindows?:readonly {start:string;end:string}[];
  sourceRelations?:readonly {id:string;name:{ro:string;en:string};start?:string;end?:string;underReview:boolean}[];
  parentEvidence?:OhmParentageLink|null;
  evidenceTimeKey?:string;
  sourceReportedParent?:string;
  sourceReportedParentNames?:{ro:string;en:string};
}
export interface HistoricalVisibilityChange {
  entry:GeodataSourceEntry;
  feature?:GeodataSourceFeature;
}

const labels={
  ro:{


    loading:'Se încarcă inventarul istoric…',loadGeom:'Se încarcă geometria originală…',
    warning:'Geometrie-sursă necertificată',
    period:'Perioada declarată de sursă',source:'Sursă și proveniență',
    kind:'Tip sursă',geometry:'Geometrie',recenter:'Încadrează pe hartă',
    notes:'Observații ale sursei',sourceName:'Colecție',uncertain:'Interval incert / sursă necalificată',
    identity:'Identitate istorică (sursă)',sourceId:'ID sursă',original:'Referință originală',


  },
  en:{


    loading:'Loading historical source inventory…',loadGeom:'Loading original source geometry…',
    warning:'Uncertified source geometry',
    period:'Source-reported period',source:'Source and provenance',
    kind:'Source classification',geometry:'Geometry',recenter:'Zoom to boundary',
    notes:'Source observations',sourceName:'Collection',uncertain:'Unverified source interval',
    identity:'Historical identity (source)',sourceId:'Source ID',original:'Original reference',


  }
};
const foldedSearch=foldHistoricalSearch;

async function fetchHistoricalCatalogue(base:string){
 const read=async<T,>(path:string):Promise<T>=>{
   const response=await fetch(base+'data/historical/v1/'+path);
   if(!response.ok)throw Error(path+' HTTP '+response.status);
   return response.json();
 };
 const [index,register,parents,rohgis,docExt,linkExt]=await Promise.all([
   loadGeodataSourceIndex(base),read<OhmParentageRegister>('ohm-parentage.json'),
   read<HistoricalDocumentaryParentRegistry>('documentary-parents.json'),loadRohgis1930Catalog(base),
   read<HistoricalDocumentaryParentRegistry>('documentary-parents-extensions.json'),
   read<OhmParentageRegister>('ohm-parentage-extensions.json')
 ]);
 const documentaryParents={...parents,nodes:[...parents.nodes,...docExt.nodes]};
 const parentage={...register,links:[...register.links,...linkExt.links]};
 const gate=validateOhmParentage(index,parentage,documentaryParents);
 if(!gate.ok)throw Error('OHM parentage: '+gate.errors.join('; '));
 return {index,parentage,documentaryParents,rohgis};
}
const catalogueRequests=new Map<string,ReturnType<typeof fetchHistoricalCatalogue>>();
function historicalCatalogue(base:string){
 let request=catalogueRequests.get(base);
 if(!request){
   request=fetchHistoricalCatalogue(base).catch(error=>{catalogueRequests.delete(base);throw error;});
   catalogueRequests.set(base,request);
 }
 return request;
}

const unifiedModels=new WeakMap<GeodataSourceIndex,{rohgis:Rohgis1930Catalog;parentage:OhmParentageRegister;parents:HistoricalDocumentaryParentRegistry;model:ReturnType<typeof createUnifiedHistoricalModel>}>();
function sharedUnifiedModel(index:GeodataSourceIndex,rohgis:Rohgis1930Catalog,parentage:OhmParentageRegister,parents:HistoricalDocumentaryParentRegistry){
 const current=unifiedModels.get(index);
 if(current&&current.rohgis===rohgis&&current.parentage===parentage&&current.parents===parents)return current.model;
 const model=createUnifiedHistoricalModel({ohmIndex:index,rohgisCatalog:rohgis,ohmParentage:parentage,documentaryParents:parents,loadInstitutionalInventory});
 unifiedModels.set(index,{rohgis,parentage,parents,model});return model;
}
export async function loadAtlasHistoricalSearchModel(){
 const c=await historicalCatalogue(import.meta.env.BASE_URL);
 return sharedUnifiedModel(c.index,c.rohgis,c.parentage,c.documentaryParents);
}
let inventoryRequest:Promise<ReviewInventory>|null=null;
function loadInstitutionalInventory(){
 if(!inventoryRequest)inventoryRequest=import('../../docs/historical/classification/HIST-UI.3a-INSTITUTIONAL-REVIEW.json?raw').then(m=>JSON.parse(m.default) as ReviewInventory).catch(e=>{inventoryRequest=null;throw e});
 return inventoryRequest;
}
export function normative1851Selection(node:NormativeNode):HistoricalGeodataSelection{
 if(!node.id.startsWith('hist3b:1851:')||node.geometryId!==null||node.activeAdministrationVerified!==false)throw Error('Invalid normative attestation');
 return {entry:{id:node.id,sourceFamily:'DOCUMENTARY',sourceGroup:'RGBl 117/1851 · '+node.id,displayName:{ro:historicalNormativeName(node.name,'ro'),en:historicalNormativeName(node.name,'en')},sourcePeriod:{start:null,end:null,sourceOnly:true},sourceType:node.kind,geometryId:'',featureId:'',geometryShard:'',sourceDriveFileId:null,sourcePath:'HIST-UI.3a normative snapshot',sourceFileSha256:'',geometryValidSource:false,sourceFilename:'RGBl 117/1851',sourceRelationId:null,provenance:'hist3b:law:rgbl-117-1851 · qualified_normative_structure_at_publication_only',status:'source_candidate_not_certified',sourceTagWarnings:[]},documentaryType:node.kind,documentaryWindows:[{start:'1851-05-16',end:'1851-05-16'}],evidenceTimeKey:temporalKey(temporalQuery('date',1851,'1851-05-16'))};
}
export function HistoricalGeodataBrowser({
  time,onTime,lang,onSelect,selectedId,onFiltersActiveChange,
  visibleIds,onVisibilityChange,query,onQuery:setQuery,territorialEntityCount,exploratoryBorderCount,opened,setOpened,exploratoryBorders,onActualSearch,externalHit,onExternalHitConsumed
}:{
 time:TemporalQuery;onTime:(time:TemporalQuery)=>void;lang:Locale;
 onSelect:(selection:HistoricalGeodataSelection)=>void;
 selectedId:string|null;onFiltersActiveChange:(active:boolean)=>void;
 visibleIds:string[];
 opened:ReadonlySet<string>;setOpened:Dispatch<SetStateAction<Set<string>>>;
 query:string;onQuery:(query:string)=>void;territorialEntityCount:number;exploratoryBorderCount?:number;
 exploratoryBorders:import('react').ReactNode;
 onActualSearch:(query:string)=>void;
 externalHit?:SearchHit|null;onExternalHitConsumed?:()=>void;
 onVisibilityChange:(changes:HistoricalVisibilityChange[],visible:boolean)=>void;
}){
 const [index,setIndex]=useState<GeodataSourceIndex|null>(null);
 const [parentage,setParentage]=useState<OhmParentageRegister|null>(null);
 const [documentaryParents,setDocumentaryParents]=useState<HistoricalDocumentaryParentRegistry|null>(null);
 const [rohgis,setRohgis]=useState<Rohgis1930Catalog|null>(null);
 const [error,setError]=useState<string|null>(null);
 const [busy,setBusy]=useState<string|null>(null);
 const [geometryFailure,setGeometryFailure]=useState<{detail:string;retry:()=>void}|null>(null);
 const [searchExpansion,setSearchExpansion]=useState<{term:string;ids:Set<string>}>({term:'',ids:new Set()});
 const [advancedOpen,setAdvancedOpen]=useState(false);
 const [pendingHit,setPendingHit]=useState<SearchHit|null>(null);
 const year=time.year,yearOnly=time.mode!=='all';
 const [yearDraft,setYearDraft]=useState(String(year));
 const mounted=useRef(true);
 const [configurationJump,setConfigurationJump]=useState<'1851'|'1930'|null>(null);
 const handleConfigurationJump=useCallback((request:'1851'|'1930')=>setConfigurationJump(current=>current===request?null:current),[]);
 const t=labels[lang];
 const term=foldedSearch(query.trim());
 const filtering=Boolean(term)||yearOnly;
 const visibleSet=useMemo(()=>new Set(visibleIds),[visibleIds]);
 const headings=lang==='ro'?{
   clear:'Șterge căutarea',
   methodological:'Despre ierarhie și limite',
   methodologicalBody:'Clusterele sunt containere editoriale, nu entități sau părinți administrativi. Relațiile OHM documentate sunt limitate la ferestrele probatorii. Relațiile declarate de RoHGIS și HistoGIS rămân distincte de apartenența calificată. Geometriile-sursă nu sunt hotare juridice certificate.',
   search:'Caută în arbore',
   searchHint:'Denumire, perioadă sau ID sursă',
   title:'Entități istorice',
   year:'An'
 }:{
   clear:'Clear search',
   methodological:'About hierarchy and limitations',
   methodologicalBody:'Clusters are editorial navigation folders, not entities or administrative parents. Documented OHM relationships are limited to their evidence windows. RoHGIS and HistoGIS source-reported relations remain distinct from qualified membership. Source geometries are not certified legal boundaries.',
   search:'Search tree',
   searchHint:'Name, period or source ID',
   title:'Historical entities',
   year:'Year'
 };
 useEffect(()=>{setYearDraft(String(year));},[year]);
 useEffect(()=>{onFiltersActiveChange(filtering);},
   [filtering,onFiltersActiveChange]);
 useEffect(()=>{
   mounted.current=true;
   let active=true;
   historicalCatalogue(import.meta.env.BASE_URL).then(catalogue=>{
     if(active){
       setIndex(catalogue.index);setParentage(catalogue.parentage);
       setDocumentaryParents(catalogue.documentaryParents);setRohgis(catalogue.rohgis);
     }
   }).catch(err=>{if(active)setError(String(err));});
   return ()=>{active=false;mounted.current=false;};
 },[]);
 const catalogueReady=Boolean(index&&parentage&&documentaryParents&&rohgis);
 const activePerspective=perspectiveForTime(time);
 const unifiedModel=useMemo(()=>index&&rohgis&&parentage&&documentaryParents?sharedUnifiedModel(index,rohgis,parentage,documentaryParents):null,[index,rohgis,parentage,documentaryParents]);
 const documentaryRecords=useMemo(()=>new Map(documentaryParents?.nodes.map(node=>[node.id,node])??[]),[documentaryParents]);
 const qualifiedEvidence=useMemo(()=>{
   const links=new Map<string,OhmParentageLink[]>();
   for(const link of parentage?.links??[]){
     if(time.mode!=='all'&&!evidenceMatches(link,time))continue;
     const found=links.get(link.childSourceGroup);
     if(found)found.push(link);else links.set(link.childSourceGroup,[link]);
   }
   return links;
 },[parentage,time]);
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
 const approximationRecords=useMemo(()=>approximate1926Entries(rohgis),[rohgis]);
 const shownApproximations=time.mode==='year'&&year===1926?approximationRecords.filter(({entry})=>!term||foldedSearch(entry.displayName.ro).includes(term)||foldedSearch(entry.id).includes(term)).sort((a,b)=>compareRohgisNames(a.version,b.version)):[];
 const l8=l8Perspective(time),l8Requested=hasL8Query(time);
 const documentary1922=!l8Requested&&isDocumentary1922Time(time);
 const l5=l5Perspective(time),l6=l6Perspective(time),l7=l7Perspective(time);
 const useUnifiedTree=Boolean(activePerspective&&unifiedModel&&(activePerspective.family==='DOC1897'||l5||l6||l7||(l8&&l8.axis!=='source'&&l8.kind!=='rpl'&&l8.id!=='L8-M-ILFOV')));
 const documentary1938=!l8Requested&&!l5&&isDocumentary1938Time(time),documentary1940=!l8Requested&&!l5&&isDocumentary1940EventsTime(time);
 const documentaryOnly=Boolean(documentaryViewKey(time));
 const shownDocumentary1922=documentary1922AtTime(time).filter(e=>!term||foldedSearch([e.name,e.nameEn,e.id,e.source_group,e.reportedSeat.name,e.reportedSeat.mapName,'1922'].join(' ')).includes(term));
 const rec30=(l8Requested?[]:rec30AtTime(time)).filter(f=>!term||foldedSearch(f.subject+' '+f.plasa+' '+f.countyLabel+' '+f.countyEntityId).includes(term));
 function chooseL8(record:L8Record){if(l8?.id===record.perspectiveId&&l8.axis===record.axis)onSelect({entry:toL8Entry(record)});}
 function chooseL7(record:L7Record){if(l7?.id===record.perspectiveId)onSelect({entry:toL7Entry(record)});}
 function chooseL6(record:L6Record){if(l6?.id===record.perspectiveId)onSelect({entry:toL6Entry(record)});}
 function chooseL5(record:L5Record){
   if(l5?.id!==record.perspectiveId)return;
   const entry=toL5Entry(record);
   onSelect({entry,...(record.geometryUse?{loadFeature:()=>loadL5Feature(rohgis,record,time,import.meta.env.BASE_URL)}:{})});
 }
 async function toggleL5(record:L5Record,enable:boolean){
   if(!rohgis||busy||!record.geometryUse||l5?.id!==record.perspectiveId)return;
   const entry=toL5Entry(record);setBusy(entry.id);setGeometryFailure(null);
   try{const change=enable?{entry,feature:await loadL5Feature(rohgis,record,time,import.meta.env.BASE_URL)}:{entry};if(mounted.current)onVisibilityChange([change],enable);}
   catch(e){if(mounted.current)setGeometryFailure({detail:String(e),retry:()=>void toggleL5(record,enable)});}
   finally{if(mounted.current)setBusy(null);}
 }
 function chooseApproximation(record:ApproximationRecord){
   if(!rohgis||!sourceMatches(record.entry,time))return;
   onSelect({entry:record.entry,loadFeature:()=>loadApproximate1926Feature(rohgis,record,import.meta.env.BASE_URL)});
 }
 async function toggleApproximation(record:ApproximationRecord,enable:boolean){
   if(!rohgis||busy||!sourceMatches(record.entry,time))return;
   setBusy(record.entry.id);setGeometryFailure(null);
   try{
     const change=enable?{entry:record.entry,feature:await loadApproximate1926Feature(rohgis,record,import.meta.env.BASE_URL)}:{entry:record.entry};
     if(mounted.current)onVisibilityChange([change],enable);
   }catch(e){if(mounted.current)setGeometryFailure({detail:String(e),retry:()=>void toggleApproximation(record,enable)});}
   finally{if(mounted.current)setBusy(null);}
 }
 const exactInstitutionalQuery=resolveInstitutionalIdentityQuery(term);
 useEffect(()=>{setSearchExpansion({term,ids:new Set()});},[term]);
 const relationId=/^(?:ohm[ -])?(\d{6,})$/.exec(term)?.[1];
 const exactOhm=index?.entries.find(entry=>foldHistoricalSearch(entry.id)===term||
   (relationId!==undefined&&String(entry.sourceRelationId)===relationId));
 const exactRohgis=rohgis?.versions.find(v=>foldHistoricalSearch(v.versionId)===term||foldHistoricalSearch(v.entityId)===term);
 const sourceAlias=exactRohgis?.versionId??exactOhm?.id;
 const matchesRohgisVersion=(v:Rohgis1930Version)=>sourceAlias?v.versionId===sourceAlias:exactInstitutionalQuery?
   v.versionId===exactInstitutionalQuery.institution.rohgisVersionId&&
   (!exactInstitutionalQuery.versionId||exactInstitutionalQuery.versionId===v.versionId):
   matchesRohgisSearch(v,term);
 const hasRohgisMatch=rohgisCounties.some(group=>
   matchesRohgisVersion(group.county)||[...group.plasi,...group.urban].some(v=>matchesRohgisVersion(v)));
 const institutionalRohgisVersions=useMemo(()=>new Map(
   (rohgis?.versions??[]).filter(v=>institutionForVersion(v.versionId)).map(v=>[v.versionId,v])
 ),[rohgis]);
 const institutionalEntries=useMemo(()=>new Map<string,GeodataSourceEntry>([
   ...(index?.entries??[]).map(e=>[e.id,e] as const),
   ...[...institutionalRohgisVersions].map(([id,version])=>[id,toRohgisGeodataEntry(version)] as const)
 ]),[index,institutionalRohgisVersions]);
 function selectEntry(entry:GeodataSourceEntry,parentEvidence:OhmParentageLink|null){
   if(!index)return;
   onSelect({entry,loadFeature:()=>loadGeodataSharedAsset(index,entry,import.meta.env.BASE_URL),
     parentEvidence,evidenceTimeKey:temporalKey(time)});
 }
 async function changeVisibility(entries:GeodataSourceEntry[],enable:boolean){
   if(!index||busy)return;
   const targets=entries.filter(entry=>enable?!visibleSet.has(entry.id):visibleSet.has(entry.id));
   if(!targets.length)return;
   setBusy(targets[0].id);setGeometryFailure(null);
   try{
     const changes=enable?
       await Promise.all(targets.map(async entry=>({
         entry,feature:await loadGeodataSharedAsset(index,entry,import.meta.env.BASE_URL)
       }))):targets.map(entry=>({entry}));
     if(mounted.current)onVisibilityChange(changes,enable);
   }catch(e){if(mounted.current)setGeometryFailure({detail:String(e),retry:()=>void changeVisibility(entries,enable)});}
   finally{if(mounted.current)setBusy(null);}
 }
 function selectRohgisVersion(version:Rohgis1930Version){
   if(!rohgis)return;
   const parent=version.kind!=='judet'?rohgis.versions.find(v=>v.entityId===version.parentId)?.nameRo:null;
   const sourceReportedParentNames=version.kind==='judet'?{ro:'Regatul României',en:'Kingdom of Romania'}:
     parent?{ro:'Județul '+parent,en:parent+' County'}:undefined;
   onSelect({
     entry:toRohgisGeodataEntry(version),
     loadFeature:()=>loadRohgis1930Feature(rohgis,version,import.meta.env.BASE_URL),
     sourceReportedParentNames
   });
 }
 async function toggleRohgisVersion(version:Rohgis1930Version,enable:boolean){
   if(!rohgis||busy)return;
   setBusy(version.versionId);setGeometryFailure(null);
   try{
     const entry=toRohgisGeodataEntry(version);
     const changes=enable?[{entry,feature:await loadRohgis1930Feature(
       rohgis,version,import.meta.env.BASE_URL)}]:[{entry}];
     if(mounted.current)onVisibilityChange(changes,enable);
   }catch(e){if(mounted.current)setGeometryFailure({detail:String(e),retry:()=>void toggleRohgisVersion(version,enable)});}
   finally{if(mounted.current)setBusy(null);}
 }
 function selectInstitutionalVersion(id:string,groupLinkId:string|null){
   const rohgisVersion=institutionalRohgisVersions.get(id);
   if(rohgisVersion){void selectRohgisVersion(rohgisVersion);return;}
   const entry=institutionalEntries.get(id);if(!entry)return;
   const link=groupLinkId?parentage?.links.find(l=>l.id===groupLinkId)??null:null;
   void selectEntry(entry,link);
 }
 function toggleInstitutionalVersion(id:string,enable:boolean){
   const entry=institutionalEntries.get(id);if(!entry||!sourceMatches(entry,time))return;
   const rohgisVersion=institutionalRohgisVersions.get(id);
   if(rohgisVersion){void toggleRohgisVersion(rohgisVersion,enable);return;}
   void changeVisibility([entry],enable);
 }
 function chooseUnified(row:NativeRow){
   if(row.version.perspectiveId!==activePerspective?.id)return;
   const f=row.version.native.family,id=row.version.native.nativeId;
   // Adapter records are immutable copies. The native runtime requires the exact catalog object.
   if(f==='DOC1897'){onSelect({entry:toDocumentary1897Entry(id)});}
   else if(f==='L5'){const r=l5Record(id);if(r&&l5?.id===r.perspectiveId)chooseL5(r);}
   else if(f==='L6'){const r=l6Record(id);if(r&&l6?.id===r.perspectiveId)chooseL6(r);}
   else if(f==='L7'){const r=l7Record(id);if(r&&l7?.id===r.perspectiveId)chooseL7(r);}
   else if(f==='L8'){const r=l8AtTime(time).find(x=>x.id===id);if(r&&l8?.id===r.perspectiveId)chooseL8(r);}
 }
 function toggleUnified(row:NativeRow,enabled:boolean){
   if(row.version.perspectiveId!==activePerspective?.id||row.version.native.family!=='L5')return;
   const r=l5Record(row.version.native.nativeId);
   if(r&&l5?.id===r.perspectiveId)void toggleL5(r,enabled);
 }
 function choosePerspective(id:string,next:TemporalQuery){
   setPendingHit(null);setQuery('');
   if(id==='L1:normative1851'||id==='ROHGIS:rohgis1930'){
     jumpToConfiguration(id==='L1:normative1851'?'1851':'1930');
   }else{setConfigurationJump(null);setPerspective(next);setYearDraft(String(next.year));}
 }
 async function loadSearchModel(_scope:string){
   if(!unifiedModel||!index||!rohgis||!parentage||!documentaryParents)throw Error('Historical catalogue unavailable');
   return unifiedModel;
 }
 function chooseSearchHit(hit:SearchHit){
   if(hit.sourceFamily){
     setPendingHit(hit);setPerspective(temporalQuery('all',time.year));setQuery(hit.nativeId);return;
   }
   const p=hit.perspectiveId?resolvePerspective(hit.perspectiveId):null;
   if(!p)return;
   choosePerspective(p.id,nativeQuery(p.id) as unknown as TemporalQuery);setPendingHit(hit);
   if(hit.versionId)setQuery(hit.nativeId);
 }
 useEffect(()=>{
   if(externalHit){chooseSearchHit(externalHit);onExternalHitConsumed?.();}
 },[externalHit]);
 useEffect(()=>{
   if(!pendingHit||!unifiedModel)return;
   const hit=pendingHit;
   if(hit.sourceFamily){
     if(time.mode!=='all'){setPendingHit(null);return;}
     if(hit.sourceFamily==='OHM'){const r=index?.entries.find(x=>x.id===hit.nativeId);if(r)selectEntry(r,null);}
     else if(hit.sourceFamily==='ROHGIS'){const r=rohgis?.versions.find(x=>x.versionId===hit.nativeId);if(r)selectRohgisVersion(r);}
     setPendingHit(null);return;
   }
   if(activePerspective?.id!==hit.perspectiveId){setPendingHit(null);return;}
   if(!hit.versionId){setPendingHit(null);return;}
   let live=true;
   loadSearchModel(activePerspective.id).then(model=>model.loadPerspective(activePerspective.id)).then(slice=>{
     if(!live)return;
     const r=[...slice.rows,...slice.normative].find(x=>x.version.id===hit.versionId);
     if(r){
       const f=r.version.native.family,id=r.version.native.nativeId;
       if(['L5','L6','L7','L8','DOC1897'].includes(f))chooseUnified(r);
       else if(f==='OHM'){const x=index?.entries.find(v=>v.id===id);if(x)selectEntry(x,null);}
       else if(f==='ROHGIS'){const x=rohgis?.versions.find(v=>v.versionId===id);if(x)selectRohgisVersion(x);}
       else if(f==='L2'){const x=approximationRecords.find(v=>v.entry.id===id);if(x)chooseApproximation(x);}
       else if(f==='L3'){const x=documentary1922AtTime(time).find(v=>v.id===id);if(x)onSelect({entry:toDocumentary1922Entry(x)});}
       else if(f==='L4'){const x=documentary1938AtTime(time).find(v=>v.id===id);if(x)onSelect({entry:toDocumentary1938Entry(x)});}
       else if(f==='L1'&&id.startsWith('hist3b:1851:'))onSelect(normative1851Selection(r.nativeRecord as unknown as NormativeNode));
     }
     setPendingHit(null);
   }).catch(()=>{if(live)setPendingHit(null)});
   return()=>{live=false};
 },[pendingHit,unifiedModel,activePerspective?.id,time,index,rohgis]);
 function renderRohgisTree(navigateInstitution:(id:string)=>void){
   const groups=rohgisCounties.filter(group=>
     matchesRohgisVersion(group.county)||[...group.plasi,...group.urban].some(v=>matchesRohgisVersion(v)));
   return <div className="history-tree-children history-rohgis-tree" role="list" tabIndex={-1} aria-label={lang==='ro'?'Configurația RoHGIS 1930':'RoHGIS 1930 configuration'}>
     <p className="history-documentary-label">
       {lang==='ro'?'Județe, plăși și unități urbane (1930) · RoHGIS · hotare-sursă necertificate':
         'Counties, plăși and urban units (1930) · RoHGIS · uncertified source boundaries'}
       {' · '}{groups.length} / 71
     </p>
     <p className="history-documentary-label">{lang==='ro'?'Contoare per județ: plăși / unități urbane.':'Counts per county: plăși (county subdivisions) / urban units.'}</p>
     {time.mode==='date'&&<p className="history-documentary-label">{lang==='ro'?'Configurație anuală de referință: geometria nu este calificată pentru o zi exactă.':'Annual snapshot: geometry is not qualified for an exact day.'}</p>}
     <div role="listitem">{exploratoryBorders}</div>
     {groups.map(({county,plasi,urban})=>{
       const parentMatch=matchesRohgisVersion(county);
       const shownPlasi=exactInstitutionalQuery?[]:parentMatch&&!sourceAlias?plasi:plasi.filter(v=>matchesRohgisVersion(v));
       const shownUrban=exactInstitutionalQuery?[]:parentMatch&&!sourceAlias?urban:urban.filter(v=>matchesRohgisVersion(v));
       const institution=institutionForVersion(county.versionId);
       const shownMunicipii=shownUrban.filter(v=>v.urbanClassification?.subtype==='municipiu');
       const shownOrase=shownUrban.filter(v=>v.urbanClassification?.subtype==='oraș');
       const open=term?!(searchExpansion.term===term&&searchExpansion.ids.has(county.entityId)):opened.has(county.entityId);
       const isSelected=selectedId===county.versionId;
       return <div key={county.entityId} className="history-tree-node" role="listitem" data-rohgis-version={institution?undefined:county.versionId}>
         <div className="history-tree-row" style={{paddingLeft:10}}>
           <button type="button" className="history-tree-expand" aria-expanded={open}
             aria-label={(open?(lang==='ro'?'Restrânge ':'Collapse '):(lang==='ro'?'Extinde ':'Expand '))+county.nameRo}
             onClick={()=>toggleRohgisExpansion(county.entityId)}>
             <span aria-hidden="true">{open?'▾':'▸'}</span>
           </button>
           {institution?<>
             <span aria-hidden="true" title={lang==='ro'?'Referință instituțională':'Institutional reference'}>↗</span>
             <button type="button" className="history-tree-name history-review-reference"
               aria-label={institution.names[lang]+(lang==='ro'?' · Referință instituțională':' · Institutional reference')}
               data-institution-reference={institution.id} onClick={()=>navigateInstitution(institution.id)}>{county.nameRo}</button>
           </>:<>
           <input type="checkbox" checked={visibleSet.has(county.versionId)} disabled={busy!==null||!sourceMatches(toRohgisGeodataEntry(county),time)}
             aria-label={(lang==='ro'?'Afișează județul ':'Show county ')+county.nameRo}
             onChange={e=>void toggleRohgisVersion(county,e.target.checked)}/>
           <button type="button" className={'history-tree-name'+(isSelected?' is-selected':'')}
             aria-current={isSelected?'true':undefined} onClick={()=>selectRohgisVersion(county)}>{county.nameRo}</button>
           </>}
           <span className="history-source-version-count">
             <span aria-hidden="true">{plasi.length} / {urban.length}</span>
             <span className="sr-only">{lang==='ro'?
               'Plăși: '+plasi.length+' · Unități urbane: '+urban.length:
               'Plăși (county subdivisions): '+plasi.length+' · Urban units: '+urban.length}</span>
           </span>
         </div>
         {open&&<div className="history-tree-children" role="list" aria-label={lang==='ro'?'Subdiviziuni · '+county.nameRo:'Subdivisions · '+county.nameRo}>
           {([['plasa',shownPlasi],['municipiu',shownMunicipii],['oraș',shownOrase]] as const).map(([kind,units])=>units.length>0&&<Fragment key={kind}>
             <p className="history-documentary-label" role="presentation">{kind==='plasa'?'Plăși':kind==='municipiu'?(lang==='ro'?'Municipii (clasificare documentară)':'Municipalities (documentary classification)'):(lang==='ro'?'Orașe (clasificare documentară)':'Towns (documentary classification)')} · {units.length}</p>
             {units.map(unit=><div key={unit.entityId} data-rohgis-kind={unit.kind} data-urban-subtype={unit.urbanClassification?.subtype} className="history-tree-row" role="listitem" data-rohgis-version={unit.versionId} style={{paddingLeft:25}}>
               <span className="history-tree-leaf" aria-hidden="true"/>
               <input type="checkbox" checked={visibleSet.has(unit.versionId)} disabled={busy!==null||!sourceMatches(toRohgisGeodataEntry(unit),time)}
                 aria-label={(kind==='plasa'?(lang==='ro'?'Afișează plasa ':'Show plasa '):(lang==='ro'?'Afișează '+kind+' ':'Show '+(kind==='municipiu'?'municipality':'town')+' '))+unit.nameRo}
                 onChange={e=>void toggleRohgisVersion(unit,e.target.checked)}/>
               <button type="button" className={'history-tree-name'+(selectedId===unit.versionId?' is-selected':'')}
                 aria-current={selectedId===unit.versionId?'true':undefined} onClick={()=>selectRohgisVersion(unit)}>{unit.nameRo}</button>
             </div>)}
           </Fragment>)}
         </div>}
       </div>;
     })}
   </div>;
 }
 function setPerspective(next:TemporalQuery){
   if(next.mode!=='all'&&next.year===1930&&(time.mode==='all'||year!==1930)){
     setOpened(old=>new Set([...old,'romania','rohgis:1930']));
   }
   onTime(next);
 }
 function jumpToConfiguration(configuration:'1851'|'1930'){
   setQuery('');
   onTime(configuration==='1851'?temporalQuery('date',1851,'1851-05-16'):temporalQuery('year',1930));
   setYearDraft(configuration);
   setConfigurationJump(configuration);
 }
 function toggleRohgisExpansion(id:string){
   if(!term){toggleExpansion(id);return;}
   setSearchExpansion(previous=>{
     const ids=new Set(previous.term===term?previous.ids:[]);
     if(ids.has(id))ids.delete(id);else ids.add(id);
     return {term,ids};
   });
 }
 function toggleExpansion(id:string){
   setOpened(old=>{
     const next=new Set(old);
     if(next.has(id))next.delete(id);else next.add(id);
     return next;
   });
 }
 return <section className="tree-content history-geodata-pane" aria-label={headings.title}>
   <div className="history-catalog-filters">
     <label className="sr-only" htmlFor="history-catalog-search">{headings.search}</label>
     <div className="history-filter-search">
       <span className="history-search-symbol" aria-hidden="true">⌕</span>
       <input id="history-catalog-search" type="search" value={query}
         placeholder={headings.searchHint} autoComplete="off"
         onChange={event=>setQuery(event.target.value)}/>
       {query&&<button type="button" className="history-search-clear"
         onClick={event=>{setQuery('');event.currentTarget.parentElement?.querySelector('input')?.focus();}} aria-label={headings.clear} title={headings.clear}>×</button>}
     </div>
           <UnifiedHistoricalSelector time={time} lang={lang} onSelect={choosePerspective} mapCounts={catalogueReady&&<span className="history-catalog-mark history-map-counts" role="status">
         <span data-history-entity-count={territorialEntityCount}>{territorialEntityCount} {lang==='ro'
           ?territorialEntityCount===1?'entitate pe hartă':'entități pe hartă'
           :territorialEntityCount===1?'entity on map':'entities on map'}</span>
         {exploratoryBorderCount!==undefined&&<span data-history-segment-count={exploratoryBorderCount}>{exploratoryBorderCount} {lang==='ro'
           ?exploratoryBorderCount===1?'segment exploratoriu':'segmente exploratorii'
           :exploratoryBorderCount===1?'exploratory segment':'exploratory segments'}</span>}
       </span>}/>
      <div className="history-compact-actions">
      {unifiedModel&&<UnifiedHistoricalSearch key={activePerspective?.id??'source-filter'} model={unifiedModel} loadModel={loadSearchModel} scope={activePerspective?.id??null} lang={lang} onChoose={chooseSearchHit} onActual={onActualSearch}/>}
      <details className="history-advanced-controls" open={advancedOpen} onToggle={event=>{if(event.target===event.currentTarget)setAdvancedOpen(event.currentTarget.open);}}>
        <summary><span>{lang==='ro'?'Filtre temporale':'Time filters'}</span><span className="sr-only">{lang==='ro'?' avansate ale surselor':' (advanced source filters)'}</span></summary>
<div className="history-perspective-options">
        <div className="history-year-options">
         <label className="history-filter-year">{headings.year}
           <input type="number" min={1000} max={2100} value={yearDraft}
             onChange={event=>{
               const raw=event.target.value,value=Number(raw);
               setYearDraft(raw);
               if(/^\d{4}$/.test(raw)&&Number.isInteger(value)&&value>=1000&&value<=2100){
                 setPerspective(temporalQuery('year',value));
               }
             }} onBlur={()=>setYearDraft(String(year))}/>
         </label>
         {time.mode==='date'&&<button type="button" className="history-current-year"
           onClick={()=>setPerspective(temporalQuery('year',year))}>{lang==='ro'?'Folosește anul':'Use year'}</button>}
        </div>
         <div className="history-exact-date">
           <label>{lang==='ro'?'Dată exactă':'Exact date'} <input type="date" min="1000-01-01" max="2100-12-31" value={time.date??''} onChange={event=>{
             const iso=event.target.value,b=dateBounds(iso),y=Number(iso.slice(0,4));
             if(!iso){setPerspective(temporalQuery('year',year));return;}
             if(b?.precision==='day'&&y>=1000&&y<=2100)setPerspective(temporalQuery('date',y,iso));
           }}/></label>
           <button type="button" className="history-all-periods" aria-pressed={time.mode==='all'} onClick={()=>setPerspective(temporalQuery('all',year))}>{lang==='ro'?'Toate perioadele':'All periods'}</button>
         </div>
       </div>
               <p className="history-documentary-label" data-temporal-context={time.mode}>{lang==='ro'?'Filtrele de an și dată consultă sursele și rutele istorice moștenite; nu definesc o reformă nouă.':'Year and date filters consult sources and legacy historical routes; they do not define a new reform.'}</p>
</details>
      </div>
           <p className="history-unified-basemap" data-unified-basemap-note>{lang==='ro'?'Fundal actual · straturi istorice separate.':'Current backdrop · separate historical layers.'}</p>
    </div>
    {catalogueReady&&useUnifiedTree&&activePerspective&&unifiedModel&&<Suspense fallback={<p role="status">{t.loading}</p>}><UnifiedHistoricalTree key={activePerspective.id} model={unifiedModel} perspective={activePerspective} lang={lang} query={query} selectedId={selectedId} visibleIds={visibleIds} busy={busy!==null} onChoose={chooseUnified} onToggle={toggleUnified}/></Suspense>}
    {catalogueReady&&(l5||l6||l7||l8)&&<HistoricalNativeDetails key={activePerspective?.id??temporalKey(time)} collapsed={useUnifiedTree} lang={lang}>
      {l5&&<HistoricalL5Tree key={l5.id} lang={lang} time={time} query={query} selectedId={selectedId} visibleIds={visibleIds} busy={busy!==null} onChoose={chooseL5} onToggle={(r,e)=>void toggleL5(r,e)}/>}
      {l6&&<HistoricalL6Tree key={l6.id} lang={lang} time={time} query={query} selectedId={selectedId} onChoose={chooseL6}/>}
      {l7&&<HistoricalL7Tree key={l7.id} lang={lang} time={time} query={query} selectedId={selectedId} onChoose={chooseL7}/>}
      {l8&&(l8.axis==='source'||l8.kind==='rpl'||l8.id==='L8-M-ILFOV')&&<p className="history-documentary-label" data-unified-reference-kind={l8.axis}>{lang==='ro'?'Fișă de referință, nu identitate instituțională.':'Reference record, not an institutional identity.'} · {l8.axis}</p>}
      {l8&&<HistoricalL8Tree key={l8.id} lang={lang} time={time} query={query} selectedId={selectedId} onChoose={chooseL8}/>}
    </HistoricalNativeDetails>}
{!catalogueReady&&!error&&<p className="history-catalog-loading" role="status">{t.loading}</p>}
   {error&&<p className="history-catalog-error" role="alert">{error}</p>}
   {geometryFailure&&<HistoricalGeometryError lang={lang} detail={geometryFailure.detail} onRetry={geometryFailure.retry}/>}
   {busy&&<p className="history-catalog-loading" role="status">{t.loadGeom}</p>}
   {catalogueReady&&documentary1922&&<HistoricalDocumentary1922Tree records={shownDocumentary1922} lang={lang} selectedId={selectedId}
     onChoose={record=>onSelect({entry:toDocumentary1922Entry(record),documentaryType:'county_judet'})}/>}
   {catalogueReady&&(documentary1938||documentary1940)&&<HistoricalDocumentary1938Tree lang={lang} selectedId={selectedId} query={query} eventsOnly={documentary1940}
     onChoose={record=>onSelect({entry:toDocumentary1938Entry(record),documentaryType:record.kind==='county'?'county_judet':record.kind==='territory'?'tinut':record.kind==='root'?'kingdom':undefined})}/>}
   {catalogueReady&&time.mode==='year'&&year===1926&&<details className="history-geodata-category history-1926-preview" data-approximate-perspective="1926" open>
     <summary>{lang==='ro'?'1926 · aproximări geometrice documentate':'1926 · documented geometric approximations'} · {shownApproximations.length}/13</summary>
     <p className="source-caveat">{lang==='ro'?'Grup editorial, nu ierarhie administrativă certificată. 13 din 71 de județe-sursă: geometrii RoHGIS 1930 reutilizate aproximativ. Existența și apartenența în 1926 nu sunt deduse din geometrie.':'Editorial group, not a certified administrative hierarchy. 13 of 71 source counties: 1930 RoHGIS geometries reused approximately. Existence and membership in 1926 are not inferred from geometry.'}</p>
     <p className="history-documentary-label">{lang==='ro'?'Hotare și intervale necertificate; celelalte 58 de geometrii nu sunt admise pentru 1926.':'Uncertified boundaries and intervals; the other 58 geometries are not admitted for 1926.'}</p>
     {shownApproximations.map(record=><div key={record.entry.id} className="history-tree-version-row" data-approximation-id={record.entry.id}>
       <input type="checkbox" aria-label={(lang==='ro'?'Afișează aproximarea ':'Show approximation ')+record.version.nameRo} checked={visibleSet.has(record.entry.id)} disabled={busy!==null} onChange={e=>void toggleApproximation(record,e.target.checked)}/>
       <button type="button" className={'history-tree-name'+(selectedId===record.entry.id?' is-selected':'')} aria-current={selectedId===record.entry.id?'true':undefined} onClick={()=>chooseApproximation(record)}>{record.version.nameRo}<small> · {lang==='ro'?'aprox.':'approx.'}</small></button>
     </div>)}
     {!shownApproximations.length&&<p role="status">{lang==='ro'?'Nicio aproximare potrivită.':'No matching approximation.'}</p>}
     <p className="source-caveat"><a href="https://rohgis.ro/despre/" target="_blank" rel="noopener noreferrer">RoHGIS · Andrei Nacu, Cezar Buterez</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a></p>
   </details>}
   {rec30.length>0&&<details className="history-catalog-method" data-rec30-observations>
     <summary>{lang==='ro'?'Atestări statistice REC30 · 29.12.1930':'REC30 statistical observations · 29 Dec 1930'} · {rec30.length}/16</summary>
     <p className="source-caveat">{lang==='ro'?'Fapte statistice neaditive; nu certifică transferuri, componența teritorială sau rangul administrativ.':'Non-additive statistical facts; no certification of transfers, territorial scope or administrative rank.'}</p>
     <ul>{rec30.map(f=><li key={f.id} data-rec30-id={f.id}><strong>{f.subject}</strong> · {f.countyLabel} · {f.plasa==='NEVERIFICATĂ'?(lang==='ro'?'Plasă neverificată':'Plasa unverified'):f.plasa} · {f.population.toLocaleString(lang==='ro'?'ro-RO':'en-GB')}<br/>
       <a href={'https://bibgtkneamt.ebibliophil.ro/d.php?l=bjn_recensamant-1930-vol-2-pdf-jwg553k9#page='+f.pdfPage} target="_blank" rel="noopener noreferrer">REC30 II · p. {f.printedPage} / PDF {f.pdfPage} · {lang==='ro'?'rând':'row'} {f.row}</a>
       <details><summary>{lang==='ro'?'Nota sursei':'Source note (RO)'}</summary><p>{f.sourceNote}</p></details></li>)}</ul>
   </details>}
    {catalogueReady&&!documentaryOnly&&<Suspense fallback={<p className="history-catalog-loading" role="status">{t.loading}</p>}><HistoricalInstitutionalNavigation time={time} lang={lang} query={query} entries={institutionalEntries} selectedId={selectedId} visibleIds={visibleIds} busy={busy!==null} onSelect={selectInstitutionalVersion} onToggle={toggleInstitutionalVersion} showRohgis={hasRohgisMatch} configurationJump={configurationJump} onConfigurationJumpHandled={handleConfigurationJump} opened={opened} setOpened={setOpened} onInstitutionQuery={setQuery} onTime={setPerspective} sourceAlias={sourceAlias}
       onSelectDocumentary={onSelect} documentaryRecords={documentaryRecords} qualifiedEvidence={qualifiedEvidence} supplementalMatches={shownApproximations.length>0||rec30.length>0} rohgisTree={renderRohgisTree}/></Suspense>}
   {catalogueReady&&!documentaryOnly&&<details className="history-catalog-method history-temporal-timeline">
     <summary>{lang==='ro'?'Cronologia dovezilor':'Evidence timeline'} · {timeline.length}</summary>
     <p>{lang==='ro'?'Începutul și sfârșitul dovezii, nu evenimente de înființare, desființare sau transfer certificate.':'Evidence starts and ends, not certified establishment, dissolution or transfer events.'}</p>
     <ul>{timeline.map(marker=><li key={marker.id}>{marker.date} · {marker.kind==='evidence_window_start'?(lang==='ro'?'început':'start'):(lang==='ro'?'sfârșit':'end')} · {historicalGroupName(marker.relationship.childSourceGroup,lang,documentaryRecords.get(marker.relationship.childSourceGroup)?.names)} → {historicalGroupName(marker.relationship.parentSourceGroup,lang,documentaryRecords.get(marker.relationship.parentSourceGroup)?.names)}</li>)}</ul>
   </details>}
   {catalogueReady&&<details className="history-catalog-method">
     <summary>{headings.methodological}</summary>
     <p>{headings.methodologicalBody}</p>
   </details>}
 </section>;
}

function HistoricalNativeDetails({collapsed,lang,children}:{collapsed:boolean;lang:Locale;children:import('react').ReactNode}){
 const [open,setOpen]=useState(false);
 if(!collapsed)return <>{children}</>;
 return <details className="history-catalog-method history-native-reference" data-unified-native-details open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>{lang==='ro'?'Structura și dovezile specifice sursei':'Source-specific structure and evidence'}</summary>
  {open&&children}
 </details>;
}

export function HistoricalVersionUnavailable({lang,id,onReveal}:{lang:Locale;id:string;onReveal:()=>void}){
 return <div className="history-version-unavailable" data-unavailable-version={id}>
  <p role="status">{lang==='ro'?'Versiunea nu este disponibilă în perioada selectată.':'This version is unavailable in the selected period.'} <strong>{id}</strong></p>
  <button type="button" onClick={onReveal}>{lang==='ro'?'Vezi perioada versiunii':'Show version period'}</button>
 </div>;
}
function HistoricalGeometryError({lang,detail,onRetry}:{lang:Locale;detail:string;onRetry:()=>void}){
 return <div className="history-geometry-error">
  <p role="alert" title={detail}>{lang==='ro'?'Geometria istorică nu a putut fi încărcată.':'The historical geometry could not be loaded.'}</p>
  <button type="button" onClick={onRetry}>{lang==='ro'?'Reîncearcă încărcarea geometriei':'Retry loading the geometry'}</button>
 </div>;
}

function NativeHistoricalGeodataEntityCard({selection,lang,time,onLocate,onRelated,onActual,geometryError,onRetryGeometry}:{
 selection:HistoricalGeodataSelection;
 lang:Locale;
 time:TemporalQuery;
 onLocate:()=>void;
 onRelated:()=>void;
 onActual?:(id:string)=>void;
 geometryError:string|null;
 onRetryGeometry:()=>void;
}){
 const {entry}=selection,t=labels[lang];
 if(entry.documentary1897){
  const r=entry.documentary1897,ro=lang==='ro';
  return documentaryViewKey(time)==='1897'?<section className="history-entity-detail" data-documentary1897-card={r.id}>
    <h3>{r.displayName[lang]}</h3>
    <p>{ro?r.warningRo:r.warningEn}</p>
    {r.seatRo&&<p>{ro?'Reședință atestată':'Documented seat'} · {r.seatRo}</p>}
    {r.seatRo==='Fălticeni'&&<p>{ro?'Suceava moldovenească, distinctă de Suceava bucovineană.':'Moldavian Suceava, distinct from Bukovinian Suceava.'}</p>}
    {r.administrativeRegime==='SPECIAL_DOBROGEA'&&<p>{ro?'Regim administrativ special al Dobrogei':'Special administrative regime of Dobruja'}</p>}
    {r.kind==='county'&&<p>{ro?'Apartenență documentară la Regatul României, fără afirmația subordonării nemijlocite.':'Documentary membership in the Kingdom of Romania, without an assertion of direct subordination.'}</p>}
    {r.notesRo&&ro&&<p>{r.notesRo}</p>}
    <ul>{r.references.map((ref,i)=><li key={i}>{ref}</li>)}</ul>
  </section>:null;
 }
 if(entry.historicalL8)return documentaryEntryViewKey(entry)===documentaryViewKey(time)?<HistoricalL8Card record={entry.historicalL8} lang={lang} onActual={id=>onActual?.(id)}/>:null;
 if(entry.historicalL7)return documentaryEntryViewKey(entry)===documentaryViewKey(time)?<HistoricalL7Card record={entry.historicalL7} lang={lang} onActual={id=>onActual?.(id)}/>:null;
 if(entry.historicalL6)return documentaryEntryViewKey(entry)===documentaryViewKey(time)?<HistoricalL6Card record={entry.historicalL6} lang={lang}/>:null;
 if(entry.historicalL5)return l5ViewKey(time)===documentaryEntryViewKey(entry)?<HistoricalL5Card record={entry.historicalL5} lang={lang} loaded={Boolean(selection.feature)} onLocate={onLocate} geometryError={geometryError} onRetry={onRetryGeometry}/>:null;
 if(entry.documentary1938)return documentaryEntryViewKey(entry)===documentaryViewKey(time)?<HistoricalDocumentary1938Card record={entry.documentary1938} lang={lang}/>:null;
 if(entry.documentary1922)return isDocumentary1922Time(time)?<HistoricalDocumentary1922Card record={entry.documentary1922} lang={lang}/>:null;
 const approx=entry.approximate1926;
 const sameTime=selection.evidenceTimeKey===temporalKey(time);
 const parentEvidence=sameTime?selection.parentEvidence:null;
 const sourceReportedParent=entry.sourceFamily==='ROHGIS'||sameTime?(selection.sourceReportedParentNames?.[lang]??selection.sourceReportedParent):undefined;
 const sourceRelations=sameTime?selection.sourceRelations??[]:[];
 const documentary=entry.sourceFamily==='DOCUMENTARY';
 const documentaryRecord=selection.documentaryRecord;
 const documentaryWindows=documentaryRecord?.documentedWindows??selection.documentaryWindows??[];
 const periodLabel=historicalCardPeriodLabel(entry,lang);
 const eligible=Boolean(entry.geometryId)&&sourceMatches(entry,time);
 const canLocate=eligible&&Boolean(selection.feature);
 const citation=entry.sourceCitation;
 const urban=entry.urbanClassification;
 const institutionalLabel=historicalEntryNames(entry)[lang];
 const institution=institutionForVersion(entry.id);
 return <section id="history-source-reference" className="detail-content history-entity-detail" data-historical-card-id={entry.id}>
   <div className="entity-card" key={entry.id}>
     <header className="entity-title">
       <div><p className="history-card-family">{documentary?(lang==='ro'?'Instituție documentară':'Documentary institution'):
        approx?(lang==='ro'?'RoHGIS · aproximare 1926':'RoHGIS · 1926 approximation'):entry.sourceFamily==='ROHGIS'?'RoHGIS':entry.sourceFamily==='HISTOGIS'?'HistoGIS':entry.sourceFamily}</p>
        <h3>{institutionalLabel}</h3>{periodLabel&&<small>{periodLabel}</small>}</div>
     </header>
     <p className="source-caveat"><strong>{entry.geometryId?t.warning:lang==='ro'?'Referință documentară fără geometrie activă':'Documentary reference without active geometry'}</strong></p>
     {eligible&&geometryError&&<HistoricalGeometryError lang={lang} detail={geometryError} onRetry={onRetryGeometry}/>}
     {eligible&&!selection.feature&&!geometryError&&selection.loadFeature&&<p className="history-catalog-loading" role="status">{t.loadGeom}</p>}
     {!!entry.geometryId&&!eligible&&<p className="source-caveat" role="status">{lang==='ro'?'Geometria nu este afișată în perspectiva temporală selectată; fișa rămâne consultabilă.':'Geometry is not displayed in the selected temporal perspective; the record remains available.'}</p>}
     {!sameTime&&Boolean(selection.parentEvidence||selection.sourceRelations?.length)&&<p className="source-caveat">{lang==='ro'?'Perspectiva temporală s-a schimbat. Reselectează entitatea pentru relațiile curente.':'Temporal perspective changed. Reselect the entity for current relationships.'}</p>}
     <div className="entity-actions">
       {entry.geometryId&&<button type="button" onClick={onLocate} disabled={!canLocate}>{t.recenter}</button>}
       {!approx&&<button type="button" onClick={onRelated}>{lang==='ro'?'Caută în alte cataloage':'Search other catalogues'}</button>}
     </div>
     {approx&&<EntityCardSection title={lang==='ro'?'Calificarea perspectivei 1926':'1926 perspective qualification'} kind="cartographic">
       <dl className="metadata" data-approximation-card>
         <dt>{lang==='ro'?'Existență instituțională în 1926':'Institutional existence in 1926'}</dt><dd>{lang==='ro'?'Necertificată în dosarul staging':'Not certified in staging'}</dd>
         <dt>{lang==='ro'?'Apartenență administrativă în 1926':'Administrative membership in 1926'}</dt><dd>{lang==='ro'?'Necertificată; fără părinte atribuit':'Not certified; no parent assigned'}</dd>
         <dt>{lang==='ro'?'Geometrie':'Geometry'}</dt><dd>{lang==='ro'?'Aproximare pentru anul 1926; sursă 1930':'1926 year approximation; source 1930'}</dd>
         <dt>{lang==='ro'?'Interval de valabilitate':'Validity interval'}</dt><dd>{lang==='ro'?'Necunoscut; fără certificare cadastrală':'Unknown; not cadastral certification'}</dd>
         <dt>{lang==='ro'?'Versiune-sursă':'Source version'}</dt><dd>{approx.sourceVersionId}</dd>
       </dl>
       <p className="source-caveat">{lang==='ro'?approx.reasonRo:approx.reasonEn}</p>
     </EntityCardSection>}
     {documentaryWindows.length>0&&<EntityCardSection title={lang==='ro'?'Atestare documentară':'Documentary attestation'} kind="administrative">
       <div data-documentary-attestation={entry.id}>
         <ul>{documentaryWindows.map(window=><li key={window.start+'-'+window.end}>{historicalPeriodLabel(window,lang)}</li>)}</ul>
         <p className="source-caveat">{lang==='ro'?'Ferestre ale dovezilor. Limitele existenței instituției și hotarele juridice nu sunt certificate.':'Evidence windows. Institutional lifespan and legal boundaries are not certified.'}</p>
         {documentaryRecord?.evidence.length ? <ul className="history-documentary-sources">
           {documentaryRecord.evidence.map((item,i)=><li key={item.url+'-'+i}>
             <a href={item.url} target="_blank" rel="noopener noreferrer" data-documentary-source>
               {item.type==='independent_historical_reference'?(lang==='ro'?'Referință istorică independentă':'Independent historical reference'):(lang==='ro'?'Sursă documentară':'Documentary source')}</a>
             <span> · {item.detail}</span>
           </li>)}
         </ul>:null}
       </div>
     </EntityCardSection>}
     <EntityCardSection title={t.identity} kind="identity">
       <dl className="metadata">
         {institution&&<>
           <dt>{lang==='ro'?'Identitate instituțională consolidată':'Consolidated institutional identity'}</dt>
           <dd data-card-institution={institution.id}>{institution.names[lang]}</dd>
           <dt>{lang==='ro'?'Dovadă documentară':'Documentary evidence'}</dt>
           <dd><a href={institution.evidence.documentarySource} target="_blank" rel="noopener noreferrer">{institution.evidence.locator}</a></dd>
         </>}
         <dt>{lang==='ro'?'Tip instituțional (editorial)':'Institutional type (editorial)'}</dt><dd>{historicalTypeLabel(selection.documentaryType??historicalEntryType(entry),lang)}</dd>
       </dl>
     </EntityCardSection>
     {!documentary&&<EntityCardSection title={lang==='ro'?'Datarea versiunii':'Version dating'} kind="cartographic">
       <dl className="metadata">
         <dt>{t.period}</dt><dd data-source-period>{historicalPeriodLabel(entry.sourcePeriod,lang)} ({t.uncertain})</dd>
       </dl>
     </EntityCardSection>}
     {parentEvidence&&<div data-history-relation-status="qualified"><EntityCardSection
       title={lang==='ro'?'Apartenență administrativă calificată a grupului':'Qualified administrative group membership'} kind="administrative">
       <p>{historicalGroupName(parentEvidence.parentSourceGroup,lang)} · {parentEvidence.start} — {parentEvidence.end}</p>
       <p className="source-caveat">{lang==='ro'?'Calificarea privește grupul. Versiunea, tipul instituțional și hotarul rămân necertificate.':'Qualification applies to the group. Version, institutional type and boundary remain uncertified.'}</p>
       <details className="history-parentage-sources">
         <summary>{lang==='ro'?'Dovezi pentru apartenența administrativă':'Administrative membership evidence'}</summary>
         <ul>{parentEvidence.evidence.map(item=><li key={item.url}>
           <a href={item.url} target="_blank" rel="noopener noreferrer">{item.type.replaceAll('_',' ')}</a>
           <span> — {item.detail}</span>
         </li>)}</ul>
       </details>
     </EntityCardSection></div>}
     {sourceReportedParent&&<div data-history-relation-status="source"><EntityCardSection
       title={lang==='ro'?'Relație declarată de sursă':'Source-reported relation'} kind="administrative">
       <dl className="metadata">
         <dt>{lang==='ro'?'Părinte declarat de RoHGIS':'RoHGIS-reported parent'}</dt>
         <dd>{sourceReportedParent}</dd>
       </dl>
       <p className="source-caveat">{lang==='ro'?'Atributul sursei. Apartenența și hotarul juridic nu sunt certificate.':'Source attribute. Membership and legal boundary are not certified.'}</p>
     </EntityCardSection></div>}
     {sourceRelations.map(relation=><div key={relation.id} data-history-relation-status={relation.underReview?'review':'source'}><EntityCardSection
       title={relation.underReview?(lang==='ro'?'Relație în revizuire · HOLD':'Relation under review · HOLD'):
        (lang==='ro'?'Relație declarată de sursă':'Source-reported relation')} kind="administrative">
       <p>{relation.name[lang]}{relation.start&&relation.end&&' · '+relation.start+' — '+relation.end}</p>
       <p className="source-caveat">{lang==='ro'?'Relație-sursă HistoGIS necertificată.':'Uncertified HistoGIS source relation.'}</p>
     </EntityCardSection></div>)}
     {!parentEvidence&&!sourceReportedParent&&!sourceRelations.length&&!documentary&&
       <p className="history-documentary-label" data-history-relation-status="unknown">{lang==='ro'?'Apartenență administrativă necunoscută în această perspectivă.':'Administrative membership unknown in this perspective.'}</p>}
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
     {!documentary&&<EntityCardSection title={t.source} kind="cartographic">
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
           <dt>{lang==='ro'?'Adaptare':'Adaptation'}</dt><dd>{approx&&lang==='ro'?'Geometria-sursă din 1930 este reutilizată aproximativ pentru perspectiva anului 1926; fără interval sau hotar juridic certificat.':citation.adaptation}</dd>
           <dt>{lang==='ro'?'Baza drepturilor':'Reuse rights basis'}</dt><dd>{approx&&lang==='ro'?'CC BY 4.0 documentată; identitatea WKB a geometriilor județene ale editorului și a copiilor locale verificată 71/71':citation.basis}</dd>
           <dt>{lang==='ro'?'Referințe originale':'Original references'}</dt>
           <dd>{citation.sourceUrls.map((url,i)=><Fragment key={url}>
             {i>0?' · ':''}<a href={url} target="_blank" rel="noopener noreferrer">{lang==='ro'?'Sursa':'Source'} {i+1}</a>
           </Fragment>)}</dd>
         </>}
         <dt>{entry.sourceFamily==='HISTOGIS'?(lang==='ro'?'Referință originală · Zenodo':'Original reference · Zenodo'):
           citation?t.original:entry.sourceDriveFileId?(lang==='ro'?'Fișier sursă · Drive':'Source file · Drive'):
           entry.sourceRelationId?(lang==='ro'?'Relație originală · OHM':'Original relation · OHM'):t.original}</dt>
         <dd>{!entry.geometryId?(entry.sourceFamily==='HISTOGIS'?
           <a href="https://doi.org/10.5281/zenodo.4432081" target="_blank" rel="noopener noreferrer">HistoGIS v9.0 · CC BY 4.0</a>:entry.sourceFilename):
           citation?<a href={citation.url} target="_blank" rel="noopener noreferrer">{entry.sourceFilename}</a>:entry.sourceDriveFileId ?
           <a href={'https://drive.google.com/file/d/'+entry.sourceDriveFileId+'/view'}
             target="_blank" rel="noopener noreferrer">{entry.sourceFilename}</a> :
           <a href={'https://www.openhistoricalmap.org/relation/'+entry.sourceRelationId}
             target="_blank" rel="noopener noreferrer">{entry.sourceFilename}</a>}
             <small> · {entry.sourcePath}</small></dd>
       </dl>
       {entry.sourcePeriod.notes&&<p className="source-caveat">{entry.sourcePeriod.notes}</p>}
       {entry.sourceTagWarnings.length>0&&
         <details><summary>{t.notes}</summary><ul>{entry.sourceTagWarnings.map(x=><li key={x}>{x}</li>)}</ul></details>}
     </EntityCardSection>}
     <details className="history-source-metadata">
       <summary>{lang==='ro'?'Metadate sursă':'Source metadata'}</summary>
       <dl className="metadata">
         <dt>{t.sourceId}</dt><dd>{entry.sourceFamily==='OHM'? (lang==='ro'?'Relație OHM ':'OHM relation ')+entry.sourceRelationId : entry.sourceExternalId??entry.id}</dd>
         <dt>{lang==='ro'?'Identificatorul versiunii-sursă':'Source version identifier'}</dt><dd data-card-source-version={entry.id}>{entry.id}</dd>
         <dt>{t.kind}</dt><dd>{entry.sourceType||'—'}{entry.sourceRank&&<small> ({lang==='ro'?'rang-sursă':'source rank'} {entry.sourceRank})</small>}</dd>
         <dt>{lang==='ro'?'Denumiri originale de sursă':'Original source names'}</dt><dd>{entry.displayName.ro===entry.displayName.en?entry.displayName.ro:<>{entry.displayName.ro} <small>(RO)</small> / {entry.displayName.en} <small>(EN)</small></>}<small> · {lang==='ro'?'Eticheta editorială nu certifică identitatea sau tipul instituțional.':'Editorial label does not certify identity or institutional type.'}</small></dd>
         {institution&&<><dt>{lang==='ro'?'ID instituțional':'Institutional ID'}</dt><dd>{institution.id}</dd></>}
         {entry.geometryId&&<><dt>{t.geometry}</dt><dd>{entry.geometryId}</dd></>}
         {documentaryRecord&&<><dt>{lang==='ro'?'Proveniența registrului':'Registry provenance'}</dt><dd>{documentaryRecord.provenance}</dd></>}
       </dl>
     </details>
   </div>
 </section>;
}

export function HistoricalGeodataEntityCard(props:Parameters<typeof NativeHistoricalGeodataEntityCard>[0]){
 const {selection,lang,time}=props,entry=selection.entry,active=perspectiveForTime(time);
 const scope=active?.id??temporalKey(time),key=scope+':'+entry.id;
 const [state,setState]=useState<{key:string;projection:CardProjection|null}|null>(null);
 const exact=documentaryEntryViewKey(entry),valid=entry.id.startsWith('hist3b:1851:')?active?.id==='L1:normative1851':!exact||exact===documentaryViewKey(time);
 useEffect(()=>{
   let live=true;if(!valid)return;
   historicalCatalogue(import.meta.env.BASE_URL).then(async catalogue=>{
     const model=sharedUnifiedModel(catalogue.index,catalogue.rohgis,catalogue.parentage,catalogue.documentaryParents);
     let projection:CardProjection|null=null;
     if(active){
       const slice=await model.loadPerspective(active.id);
       const row=[...slice.rows,...slice.normative].find(r=>r.version.native.nativeId===entry.id);
       if(row){projection=await model.getNormalizedCard(active.id,row.version.id) as CardProjection|null;if(projection)projection={...projection,assertedEntities:row.entityAssertions,assertedVersions:row.versionAssertions};if(projection&&row.version.native.family==='L7')projection={...projection,actualCount:(await model.getActualLinks(active.id,row)).length};}
     }
     if(!projection&&(entry.sourceFamily==='OHM'||entry.sourceFamily==='ROHGIS')&&!entry.approximate1926){
       const g=model.getSourceGraph(entry.sourceFamily,entry.id);
       if(g?.versions.length)projection={entity:g.entities.find(e=>e.id===g.versions[0].entityId),version:g.versions[0],relationships:g.relationships,sources:g.sources,geometryUses:g.geometryUses,unresolved:g.unresolved};
     }
     if(live)setState({key,projection});
   }).catch(()=>{if(live)setState({key,projection:null})});
   return()=>{live=false};
 },[key,valid]);
 if(!valid)return null;
 const family=entry.id.startsWith('hist3b:1851:')?'HIST-L1 · RGBl 117/1851':entry.historicalL8?'HIST-L8':entry.historicalL7?'HIST-L7':entry.historicalL6?'HIST-L6':entry.historicalL5?'HIST-L5':entry.documentary1938?'HIST-L4':entry.documentary1922?'HIST-L3':entry.approximate1926?'HIST-L2':entry.sourceFamily;
 return <UnifiedEntityPresentation key={key} lang={lang} name={historicalEntryNames(entry)[lang]} nativeId={entry.id} family={family} scope={scope} projection={state?.key===key?state.projection:null} loading={state?.key!==key}><NativeHistoricalGeodataEntityCard {...props}/></UnifiedEntityPresentation>;
}
