import { ROOT_IDS, type Territory, type Locale } from './territories';
import type { TreeView } from './phase5.mjs';
import { presentationParentId } from './treeOverlay.mjs';
import { compareTreeSiblings } from './treeOrder.mjs';

export function createHierarchy(nodes: Territory[], view: TreeView, lang: Locale): Map<string, Territory[]> {
  const map = new Map<string, Territory[]>();
  for (const node of nodes) {
    if(view === 'administrative' && !node.roles.includes('administrative')) continue;
    if(view === 'statistical' && !node.statisticalRoles.length && !ROOT_IDS.includes(node.id as typeof ROOT_IDS[number])) continue;
    const parent = presentationParentId(node,view);
    if(!parent) continue;
    const arr=map.get(parent) || [];
    arr.push(node); map.set(parent, arr);
  }
  for(const [parentId,arr] of map)
    arr.sort((a,b)=>compareTreeSiblings(a,b,view,parentId,lang));
  return map;
}
