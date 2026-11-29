// HIST-UI.6f.1: one locale-independent search vocabulary; no identity inference.
import {historicalNames,historicalGroupName,historicalTypeLabel,historicalContextLabel,historicalNormativeName} from './historicalTerminology.mjs';
export const foldHistoricalSearch=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const locales=['ro','en'];
const typeWords=type=>[type,...locales.map(lang=>historicalTypeLabel(type,lang))];
const words=fields=>foldHistoricalSearch(fields.filter(x=>typeof x==='string'&&x).join(' '));
export const matchesHistoricalSearch=(fields,term)=>!term||words(fields).includes(term);
export function matchesHistoricalContext(context,term){
 if(!term)return false;
 return [context.id,context.ro,context.en,...locales.map(lang=>historicalContextLabel(context.id,lang,context[lang]))].some(x=>typeof x==='string'&&foldHistoricalSearch(x)===term);
}
export function createHistoricalSearchIndex(projection,inventory){
 const versions=new Map(inventory.versions.map(v=>[v.sourceRecord.id,v]));
 const nodes=new Map(projection.forest.nodes.map(n=>[n.id,n]));
 const contextByNode=new Map();
 for(const c of projection.contexts){
  const visit=id=>{contextByNode.set(id,c);for(const child of nodes.get(id)?.children??[])visit(child)};
  for(const id of Object.values(c.sections).flat())visit(id);
 }
 const index=new Map();
 for(const n of nodes.values()){
  const fields=[n.id,n.sourceKey,n.family,...(n.type?typeWords(n.type):[])];
  if(n.kind==='documentary'){
   fields.push(n.record?.names.ro,n.record?.names.en,...typeWords(n.record?.kind),...locales.map(lang=>historicalGroupName(n.id,lang,n.record?.names)),'Instituție documentară','Documentary institution');
   for(const w of n.record?.documentedWindows??[])fields.push(w.start,w.end);
  }
  if(n.kind==='source_group_scope')fields.push(...locales.map(lang=>historicalGroupName(n.sourceKey??n.id,lang)),'Grup documentar','Documentary scope');
  for(const v of n.versions){
   const r=versions.get(v.id);if(!r)continue;
   const original=r.sourceRecord.sourceName;
   const display=historicalNames({family:r.family,sourceKey:r.sourceKey,type:r.sourceRecord.proposedType,original});
   fields.push(v.id,r.family,r.sourceKey,display.ro,display.en,...(typeof original==='string'?[original]:[original.ro,original.en]),...typeWords(r.sourceRecord.proposedType),r.sourceRecord.period.start,r.sourceRecord.period.end);
  }
  index.set(n.id,words(fields));
 }
 return Object.freeze({matches:(id,term)=>!term||Boolean(index.get(id)?.includes(term))||Boolean(contextByNode.has(id)&&matchesHistoricalContext(contextByNode.get(id),term))});
}
export function matchesNormativeBranch(root,children,term){
 return matchesHistoricalSearch(['1851','1851-05-16','Structura normativă din 16 mai 1851','Normative structure of 16 May 1851',...[root,...children].flatMap(n=>[n.id,n.name,...locales.map(lang=>historicalNormativeName(n.name,lang)),...typeWords(n.kind)])],term);
}
export function matchesRohgisSearch(v,term){
 if(!term)return true;
 if(matchesHistoricalContext({id:'romania',ro:'România',en:'Romania'},term))return true;
 const type=v.kind==='judet'?'county_judet':v.kind==='plasa'?'plasa':v.urbanClassification?.subtype==='municipiu'?'municipality':v.urbanClassification?.subtype==='oraș'?'town':'urban_unit';
 const plural=v.kind==='judet'?'județe counties':v.kind==='plasa'?'plăși plasas':type==='municipality'?'municipii municipalities':type==='town'?'orașe towns':'unități urbane urban units';
 return matchesHistoricalSearch([v.nameRo,v.entityId,v.versionId,v.start,v.end,'RoHGIS',...typeWords(type),plural,v.urbanClassification?.pointAlias,v.urbanClassification?.subtype,'Regatul României — configurația administrativă de referință 1930','Kingdom of Romania — 1930 reference administrative configuration'],term);
}
