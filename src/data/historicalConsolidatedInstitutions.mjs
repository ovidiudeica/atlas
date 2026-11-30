// HIST-GEO-CLEAN.2: only the three institutional identities qualified in HIST-GEO-CLEAN.2.0.
function county(key, ro, en, ohmVersionId, documentarySource, locator) {
 const rohgisEntityId = 'rohgis:county:1930:' + key;
 return Object.freeze({
  id: 'historical:institution:county:' + key,
  names: Object.freeze({ro, en}),
  ohmVersionId,
  rohgisEntityId,
  rohgisVersionId: rohgisEntityId + ':version:1930',
  evidence: Object.freeze({stage:'HIST-GEO-CLEAN.2.0', verdict:'SAME-ENTITY', documentarySource, locator})
 });
}

export const consolidatedInstitutions = Object.freeze([
 county('arad', 'Județul Arad', 'Arad County', 'ohm-r2829529',
  'https://biblioteca-digitala.ro/reviste/carte/arhivele-nationale/Indrumator-arhivele-statului-arad_vol_II_2009.pdf',
  'Îndrumătorul Arhivelor Statului Arad, vol. II, Preturile plaselor'),
 county('maramures', 'Județul Maramureș', 'Maramureș County', 'ohm-r2829519',
  'https://www.biblioteca-digitala.ro/reviste/carte/arhivele-nationale/Indrumator-arhivele-statului-maramures_1974.pdf',
  'Îndrumătorul Arhivelor Statului Maramureș, pp. 22–23'),
 county('timis-torontal', 'Județul Timiș-Torontal', 'Timiș-Torontal County', 'ohm-r2829528',
  'https://biblioteca-digitala.ro/reviste/carte/arhivele-nationale/Indrumator-arhivele-statului-banat_vol_I_1966.pdf',
  'Îndrumătorul Arhivelor Statului din Banat, vol. I, pp. 20–23')
]);

const versions = new Map(consolidatedInstitutions.flatMap(institution => [
 [institution.ohmVersionId, institution], [institution.rohgisVersionId, institution]
]));
export const institutionForVersion = versionId => versions.get(versionId);

const exactQueries = new Map(consolidatedInstitutions.flatMap(institution => [
 [institution.id, {institution, versionId:null}],
 [institution.ohmVersionId, {institution, versionId:institution.ohmVersionId}],
 [institution.rohgisVersionId, {institution, versionId:institution.rohgisVersionId}],
 [institution.rohgisEntityId, {institution, versionId:institution.rohgisVersionId}]
]));
export const resolveInstitutionalIdentityQuery = term => exactQueries.get(term);

export function countPrimaryCountyInstitutions(ohmCountyIds, rohgisCountyVersionIds) {
 return new Set([...ohmCountyIds, ...rohgisCountyVersionIds].map(id => institutionForVersion(id)?.id ?? id)).size;
}
