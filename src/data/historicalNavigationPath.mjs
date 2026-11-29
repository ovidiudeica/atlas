// HIST-UI.6d — navigation follows only the rendered forest, not reference edges.
export function historicalNavigationPath(projection,targetId){
 const nodes=new Map(projection.forest.nodes.map(n=>[n.id,n]));
 if(!nodes.has(targetId)||nodes.get(targetId).family==='ROHGIS')return null;
 const parents=new Map();
 for(const n of nodes.values())for(const child of n.children){
  if(!nodes.has(child)||parents.has(child))throw Error('Invalid projected child '+child);
  parents.set(child,n.id);
 }
 const path=[],seen=new Set();
 for(let id=targetId;id!==undefined;id=parents.get(id)){
  if(seen.has(id))throw Error('Cycle in historical navigation path');
  seen.add(id);path.unshift(id);
 }
 const root=path[0],place=projection.placement[root];
 if(!place)return null;
 return {contextId:place.contextId,section:nodes.get(root).kind==='source_group_scope'?'references':place.section,nodeIds:path};
}
