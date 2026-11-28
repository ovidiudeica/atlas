// HIST-UI.2.0: pure deterministic OHM classification. No canonical writes.
export const inputs = {
  "ohm": {
    "path": "public/data/historical/v1/geodata/index.json",
    "gitBlob": "e78495d726db9d82cfa3c5771fcd5ffbe70f7f3d"
  },
  "doc": {
    "path": "public/data/historical/v1/documentary-parents.json",
    "gitBlob": "e04cb1229155ba408e7d73ce7e43e0d7c7a62774"
  },
  "docExt": {
    "path": "public/data/historical/v1/documentary-parents-extensions.json",
    "gitBlob": "dc3c1d59e8cc7dc46082071461ce8010792af659"
  },
  "parent": {
    "path": "public/data/historical/v1/ohm-parentage.json",
    "gitBlob": "36a8b41dbbcd3eccfab332d6d0896600cc8f495a"
  },
  "parentExt": {
    "path": "public/data/historical/v1/ohm-parentage-extensions.json",
    "gitBlob": "5621a59a2035d863e0f81068a5048285b9dbbdc0"
  },
  "ohmQA": {
    "path": "docs/historical/import/HIST-OHM-TREE.3-DOCUMENTARY-PARENTS-QA.json",
    "gitBlob": "aa304751c2993b2552f421b77dc6ea9209e1b74a"
  }
};
export function classifyOHM(d){
 const anchors={
 'Banatul Timișoarei':['habsburg','banate'],'Bucovina':['habsburg',null],'Districtul Bucovina':['habsburg','district'],'Frontiera Militară a Banatului':['habsburg','military_frontier'],'Gubernia Basarabia':['russian_empire','governorate'],'Principatele Unite':['romania','united_principalities'],'Principatul Moldovei':['moldavia','principality'],'Regatul României':['romania','kingdom'],'Regiunea Akkerman':['soviet','oblast'],'Regiunea Cernăuți':['soviet','oblast'],'Regiunea Ismail':['soviet','oblast'],'Regiunea Transcarpatia':['soviet','oblast'],'RSS Moldovenească':['soviet','union_republic'],'Transcarpatia':['czechoslovakia','territorial_jurisdiction_type_review'],'Transilvania':['transylvania',null],'Voivodina Sârbească și Banatul Timișan':['habsburg','voivodeship'],'Țara Chioarului':['transylvania','district'],'Țara Românească':['wallachia','principality']};
 const docAnchors={'doc:habsburg-monarchy':'habsburg','doc:austrian-empire':'habsburg','doc:galicia-lodomeria':'habsburg','doc:austrian-crownlands':'habsburg','doc:kingdom-hungary':'hungary','doc:kingdom-hungary-interwar':'hungary','doc:habsburg-military-frontier':'habsburg','doc:transnistria-governorate':'romania','doc:ukrainian-ssr':'soviet','doc:ussr':'soviet','doc:czechoslovakia':'czechoslovakia','doc:russian-empire':'russian_empire'};
 const links=[...d.parent.links,...d.parentExt.links];const nodes=[...d.doc.nodes,...d.docExt.nodes];const qa=new Map(d.ohmQA.cases.map(x=>[x.sourceGroup,x]));
 const anchor=g=>anchors[g]?.[0]??docAnchors[g]??null;
 const byChild=new Map();for(const l of links){if(!byChild.has(l.childSourceGroup))byChild.set(l.childSourceGroup,[]);byChild.get(l.childSourceGroup).push(l);}
 const entries=d.ohm.entries.map(e=>{
  const g=e.sourceGroup,a=anchors[g],county=g.startsWith('Județe istorice/'),comitate=g.startsWith('Comitate istorice/');
  if(!a&&!county&&!comitate)throw Error('Unclassified OHM group '+g);
  const type=county?'county_judet':comitate?'county_comitat':a[1]??e.sourceType;
  if(!type)throw Error('Missing type '+e.id);
  const parentLinks=byChild.get(g)||[];
  const hints=[...new Set([anchor(g),...parentLinks.map(l=>anchor(l.parentSourceGroup))].filter(Boolean))].sort();
  const reasons=[];
  if(g==='Bucovina')reasons.push('MIXED_SOURCE_GROUP_DUCHY_AND_MILITARY_DISTRICT');
  if(g==='Transilvania')reasons.push('PRINCIPALITY_AND_GRAND_PRINCIPALITY_IDENTITY_REVIEW');
  if(g==='Principatele Unite')reasons.push('SOURCE_NAME_AND_STATE_PHASE_REVIEW');
  if(g==='Transcarpatia')reasons.push('JURISDICTION_TYPE_REVIEW');
  if(g==='Județe istorice/Județul Suceava')reasons.push('RETRACTED_1930_IDENTITY_CONFLATION');
  if(g==='Județe istorice/Județul Neamț')reasons.push('CROSS_SOURCE_BOUNDARY_AND_IDENTITY_REVIEW');
  if(e.sourcePeriod.end===null||e.sourcePeriod.start===null)reasons.push('INCOMPLETE_SOURCE_INTERVAL');
  if(!parentLinks.length&&!['Principatele Unite','Principatul Moldovei','Regatul României','Țara Românească'].includes(g))reasons.push('NO_QUALIFIED_PARENT_LINK_IN_REGISTER');
  if(e.sourcePeriod.notes)reasons.push('SOURCE_PERIOD_NOTE_RETAINED');
  return {id:e.id,group:g,sourceName:e.displayName,sourceType:e.sourceType,proposedType:type,classificationBasis:county||comitate?'explicit_source_group_label_not_legal_type':a[1]?'editorial_interpretation_of_named_source_formation':'explicit_source_type',scope:'politico_administrative_candidate',geometryId:e.geometryId,period:e.sourcePeriod,sourceStatus:e.status,identityStatus:'source_identity_not_certified',boundaryCertified:false,clusterHints:hints,groupParentLinkIds:parentLinks.map(l=>l.id),priorGroupReview:qa.get(g)?.documentaryStatus??null,reviewFlags:reasons};
 });
 const documentary=nodes.map(n=>{if(!docAnchors[n.id])throw Error('Unmapped documentary node '+n.id);return {id:n.id,names:n.names,kind:n.kind,clusterHint:docAnchors[n.id],documentedWindows:n.documentedWindows,geometryId:null,identityReviewStatus:n.identityReviewStatus,groupParentLinkIds:(byChild.get(n.id)||[]).map(l=>l.id),boundaryCertified:false};});
 const relations=links.map(l=>({id:l.id,child:l.childSourceGroup,parent:l.parentSourceGroup,start:l.start,end:l.end,kind:l.kind,evidenceStatus:l.evidenceStatus,boundaryCertified:l.boundaryCertified,sourceIdentityCertified:l.sourceIdentityCertified}));
 const stats={versions:entries.length,sourceGroups:new Set(entries.map(e=>e.group)).size,geometryAssets:new Set(entries.map(e=>e.geometryId)).size,documentaryNodes:documentary.length,qualifiedMembershipLinks:relations.length,openEnd:entries.filter(e=>e.period.end===null).length,noParentLinkVersions:entries.filter(e=>e.reviewFlags.includes('NO_QUALIFIED_PARENT_LINK_IN_REGISTER')).length,noParentLinkGroups:new Set(entries.filter(e=>e.reviewFlags.includes('NO_QUALIFIED_PARENT_LINK_IN_REGISTER')).map(e=>e.group)).size,types:Object.fromEntries([...new Set(entries.map(e=>e.proposedType))].sort().map(k=>[k,entries.filter(e=>e.proposedType===k).length]))};
 return {schema:'atlas-hist-ui-2-0-ohm-review-v1',policy:'Editorial classification only; group links are not version-specific admissions, cluster hints are not administrative parents or proven period-wide membership. No new legal or identity certification.',stats,entries,documentary,relations,retractedLinks:d.parent.retractedLinks.map(l=>({id:l.id,reason:l.retractedReason,status:l.status}))};
}
