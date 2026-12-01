import type {TemporalQuery,TemporalStatus} from './atlasTemporal.mjs';
export interface ReviewVersion {
 family:string;reviewKey:string;sourceKey:string;
 sourceRecord:{id:string;sourceName:string|{ro:string;en:string};proposedType:string;geometryId:string;period:{start:string|null;end:string|null};parentId?:string;clusterHint?:string;clusterHints?:string[]};
 institutionalAttestation:{status:string;referenceYear:number;provenance:string}|null;
 sourceCollectionPeriod:string|null;
}
export interface Window {id:string;child:string;parent:string;start:string;end:string;kind:string;evidenceStatus:string}
export interface NormativeNode {id:string;name:string;kind:string;parentId:string;geometryId:null;activeAdministrationVerified:boolean}
export interface ReviewInventory {versions:ReviewVersion[];reviewGroups:unknown[];documentaryNodes:unknown[];relations:unknown;normativeSnapshot:unknown}
export interface ProjectionNode {
 id:string;kind:'review_group'|'documentary'|'source_group_scope';sourceKey?:string;family?:string;type?:string;
 versions:{id:string;status:TemporalStatus}[];children:string[];reviewRefs?:string[];
 record?:{names:{ro:string;en:string};kind:string;documentedWindows:{start:string;end:string}[];clusterHint:string};
}
export interface Projection {
 contexts:{id:string;ro:string;en:string;kind:'editorial_context';geometryId:null;sections:Record<string,string[]>;normativeRefs:string[]}[];
 forest:{nodes:ProjectionNode[];roots:string[];edges:{child:string;parent:string;kind:string;link:Window}[];
 candidates:{child?:string;parent?:string|null;childVersion?:string;parentVersion?:string;kind:string;status?:string;topologyHold?:boolean;qualifiedDirectParent:false;link?:{id:string;start:string;end:string}}[];
 ambiguous:{child:string;links:Window[];reason?:string}[];documentaryWindows:Window[];
 normativeNodes:NormativeNode[];normativeAttestation:unknown;histogisDocumentary:unknown[]};
 placement:Record<string,{contextId:string;section:string}>;
 scopeReferences:Record<string,string[]>;
}
export const INSTITUTIONAL_CONTEXTS:ReadonlyArray<{id:string;ro:string;en:string;kind:'editorial_context';geometryId:null}>;
export function projectInstitutionalContexts(inventory:ReviewInventory,q:TemporalQuery):Projection;
