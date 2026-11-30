export interface ConsolidatedHistoricalInstitution {
 readonly id:string;
 readonly names:Readonly<{ro:string;en:string}>;
 readonly ohmVersionId:string;
 readonly rohgisEntityId:string;
 readonly rohgisVersionId:string;
 readonly evidence:Readonly<{stage:'HIST-GEO-CLEAN.2.0';verdict:'SAME-ENTITY';documentarySource:string;locator:string}>;
}
export const consolidatedInstitutions:ReadonlyArray<ConsolidatedHistoricalInstitution>;
export function institutionForVersion(versionId:string):ConsolidatedHistoricalInstitution|undefined;
export function resolveInstitutionalIdentityQuery(term:string):{institution:ConsolidatedHistoricalInstitution;versionId:string|null}|undefined;
export function countPrimaryCountyInstitutions(ohmCountyIds:Iterable<string>, rohgisCountyVersionIds:Iterable<string>):number;
