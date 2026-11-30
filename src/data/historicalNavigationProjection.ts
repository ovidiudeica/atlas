import {evidenceMatches,sourceTemporalStatus,type TemporalQuery} from './atlasTemporal.mjs';
import {createHistoricalDisplayOrder,HISTORICAL_SECTION_ORDER} from './historicalDisplayOrder.mjs';
import {createHistoricalSearchIndex,foldHistoricalSearch,matchesHistoricalContext,matchesNormativeBranch} from './historicalSearch.mjs';
import {projectInstitutionalContexts,type ProjectionNode,type ReviewInventory} from './historicalInstitutionalContexts.mjs';

import {institutionForVersion,resolveInstitutionalIdentityQuery} from './historicalConsolidatedInstitutions.mjs';
import type {GeodataSourceEntry} from './historicalGeodata.mjs';

export function createHistoricalNavigationProjection(inventory:ReviewInventory,time:TemporalQuery,entries:ReadonlyMap<string,GeodataSourceEntry>){
 const projection=projectInstitutionalContexts(inventory,time);
 const {forest,contexts}=projection;
 const nodes=new Map(forest.nodes.map(node=>[node.id,node]));
 const order=createHistoricalDisplayOrder(projection,inventory);
 const search=createHistoricalSearchIndex(projection,inventory);
 const versionsById=new Map(inventory.versions.map(version=>[foldHistoricalSearch(version.sourceRecord.id),version]));
 const qualifiedEdges=new Map(forest.edges.map(edge=>[edge.child,edge]));
 const edgeParents=new Set(forest.edges.map(edge=>edge.parent));
 const normativeIds=new Set(forest.normativeNodes.map(node=>node.id));
 const normativeChildren=new Map(forest.normativeNodes.filter(node=>!normativeIds.has(node.parentId))
  .map(root=>[root,forest.normativeNodes.filter(node=>node.parentId===root.id)]));
 const branches=new Map(forest.nodes.map(node=>{
  const key=node.kind==='documentary'?node.id:node.sourceKey;
  const windows=node.kind==='review_group'&&node.family!=='OHM'?[]:
   forest.documentaryWindows.filter(window=>window.child===key);
  const versions=order.versions(node.versions.filter(version=>
   time.mode==='all'||version.status==='match'||(version.status==='uncertain'&&windows.length>0)));
  const institution=node.family==='OHM'&&node.versions.length===1?institutionForVersion(node.versions[0].id):undefined;
  const rohgisEntry=institution&&(time.mode==='all'||time.year===1930)?entries.get(institution.rohgisVersionId):undefined;
  const rohgisVersion=rohgisEntry?{id:rohgisEntry.id,status:sourceTemporalStatus(rohgisEntry,time)}:undefined;
  const versionIds=new Set(versions.map(version=>version.id));
  const candidates=forest.candidates.filter(candidate=>candidate.childVersion&&versionIds.has(candidate.childVersion));
  const qualified=qualifiedEdges.get(node.id);
  const dated={
   review_group:versions.length>0||Boolean(rohgisVersion),
   source_group_scope:time.mode==='all'||windows.length>0||edgeParents.has(node.id),
   documentary:time.mode==='all'||Boolean(node.record?.documentedWindows.some(window=>evidenceMatches(window,time)))||
    edgeParents.has(node.id)||Boolean(qualified)
  }[node.kind];
  return [node.id,{versions,windows,candidates,qualified,dated,institution,rohgisVersion}];
 }));
 function filter(term:string,sourceAlias?:string){
  const exact=resolveInstitutionalIdentityQuery(term);
  const exactVersion=versionsById.get(foldHistoricalSearch(exact?.versionId??sourceAlias??term));
  const wanted=exactVersion?.sourceRecord.id;
  const permitsVersion=(id:string)=>!wanted||wanted===id;
  const ownMatch=(id:string)=>{
   const branch=branches.get(id);
   if(!branch?.dated)return false;
   if(wanted)return branch.versions.some(v=>v.id===wanted)||branch.rohgisVersion?.id===wanted;
   if(exact)return branch.institution?.id===exact.institution.id;
   return search.matches(id,term)||Boolean(branch.institution&&
    Object.values(branch.institution.names).some(name=>foldHistoricalSearch(name).includes(term)));
  };
  const visibility=new Map<string,boolean>();
  function shown(id:string):boolean{
   const cached=visibility.get(id);
   if(cached!==undefined)return cached;
   const node=nodes.get(id),branch=branches.get(id);
   if(!node||!branch||node.family==='ROHGIS')return false;
   const result=ownMatch(id)||node.children.some(shown)||
    (node.reviewRefs??[]).some(ref=>nodes.get(ref)?.kind==='review_group'&&ownMatch(ref));
   visibility.set(id,result);
   return result;
  }
  const visibleContexts=contexts.map(context=>{
   const roots=Object.values(context.sections).flat().filter(shown);
   const sections=HISTORICAL_SECTION_ORDER.map(key=>{
    const ids=key==='references'?roots.filter(id=>nodes.get(id)?.kind==='source_group_scope'):
     (context.sections[key]??[]).filter(id=>nodes.get(id)?.kind!=='source_group_scope'&&shown(id));
    return {key,ids:order.nodes(ids,key)};
   });
   return {context,sections};
  });
  const transylvania=contexts.find(context=>context.id==='transylvania');
  const normativeBranches=exact||wanted?[]:[...normativeChildren].filter(([root,children])=>
   Boolean(transylvania&&matchesHistoricalContext(transylvania,term))||matchesNormativeBranch(root,children,term));
  return {shown,visibleContexts,normativeBranches,permitsVersion,exactVersion};
 }
 function parentLink(node:ProjectionNode){
  return node.family==='OHM'?qualifiedEdges.get('scope:OHM:'+node.sourceKey)?.link.id??null:null;
 }
 return {projection,nodes,order,branches,filter,parentLink};
}
