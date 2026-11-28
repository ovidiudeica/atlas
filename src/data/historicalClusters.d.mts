import type {OhmTreeNode} from './historicalOhmTree.mjs';
import type {SupplementalTree} from './historicalSupplemental.mjs';
export type ClusterId='romania'|'moldavia'|'wallachia'|'transylvania'|'hungary'|'habsburg'|'russian_empire'|'soviet'|'czechoslovakia'|'review';
export interface HistoricalCluster {readonly id:ClusterId;readonly ro:string;readonly en:string;}
export const CLUSTERS:readonly HistoricalCluster[];
export function ohmClusterHints(group:string):ClusterId[];
export function supplementalClusterHint(id:string):ClusterId;
export function ohmRootCluster(node:Pick<OhmTreeNode,'group'>):ClusterId;
export function projectHistoricalClusters<T extends Pick<OhmTreeNode,'group'|'category'>>(roots:T[],supplemental:SupplementalTree[]):Array<HistoricalCluster&{roots:T[];unattached:T[];supplemental:Array<{collection:SupplementalTree['collection'];group:SupplementalTree['groups'][number]}>}>;
