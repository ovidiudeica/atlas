import {createUnifiedHistoricalModel,resolvePerspective} from '../src/data/unifiedHistoricalContracts.mjs';
import type {UnifiedHistoricalModel,SearchCursor} from '../src/data/unifiedHistoricalContracts.mjs';
import type {NativeRow,MapDecision} from '../src/data/unifiedHistorical.mjs';
const model:UnifiedHistoricalModel=createUnifiedHistoricalModel();
async function compileOnly(row:NativeRow){
 const p=resolvePerspective('L5:1950-sep08');
 if(!p)return;
 const graph=await model.getGraph(p.id);
 const version=graph.versions[0];
 const page=await model.search({scope:p.id,query:'Arad',limit:4});
 const cursor:SearchCursor|null=page.nextCursor;
 if(cursor)await model.search({scope:p.id,query:'Arad',cursor});
 const {token}=await model.acquireGeometry(p.id,row);
 const decision:MapDecision=model.mapAction(p.id,row,'zoom',token,{activeScope:p.id,selectedVersionId:version?.id});
 // @ts-expect-error immutable registry
 p.id='wrong';
 // @ts-expect-error invalid search cursor
 await model.search({scope:p.id,query:'Arad',cursor:{pi:2}});
 // @ts-expect-error immutable graph arrays
 graph.versions.push(row.version);
 return decision;
}
void compileOnly;
