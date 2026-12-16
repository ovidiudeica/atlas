import type { Territory } from './data/territories';

export function visibleGeometryShardPlan(
  mapVisible: readonly string[],
  nodes: ReadonlyMap<string, Pick<Territory, 'geometryShard'>>,
) {
  const groups=new Map<string,string[]>();
  for(const id of mapVisible){
    const node=nodes.get(id);if(!node)continue;
    const list=groups.get(node.geometryShard)||[];list.push(id);groups.set(node.geometryShard,list);
  }
  return groups;
}
