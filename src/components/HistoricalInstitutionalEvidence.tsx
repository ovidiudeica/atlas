// HIST-UI.3e — inherited documentary locators; no legal-duration inference.
import {EntityCardSection} from './EntityCardSection';
import type {GeodataSourceEntry} from '../data/historicalGeodata.mjs';
import raw from '../../docs/historical/classification/HIST-UI.3a.1-EVIDENCE-LOCATORS.json?raw';
type Row=[string,string,string,string,string,string,string,string,string,string,string,string,string];
const registry=JSON.parse(raw) as {rows:Row[]};
const byVersion=new Map(registry.rows.map(r=>[r[2],r]));
const statuses:Record<string,{ro:string;en:string}>={
 OFFICIAL_NOMINAL_TEXT_ATTESTATION:{ro:'Atestare nominală textuală (OCR / text indexat)',en:'Nominal textual attestation (OCR / indexed text)'},
 OFFICIAL_NOMINAL_VARIANT_CANDIDATE:{ro:'Variantă nominală candidată',en:'Candidate name variant'},
 INHERITED_STATISTICAL_REGISTER_CANDIDATE:{ro:'Candidat din registrul statistic',en:'Statistical register candidate'}
};
export default function HistoricalInstitutionalEvidence({entry,lang}:{entry:GeodataSourceEntry;lang:'ro'|'en'}){
 const r=byVersion.get(entry.id);
 if(entry.sourceFamily!=='ROHGIS'||!r||r[1]!==entry.featureId||r[3]!==entry.geometryId)return null;
 return <EntityCardSection title={lang==='ro'?'Atestare instituțională':'Institutional attestation'} kind="administrative">
   <dl className="metadata" data-institutional-evidence={r[7]} data-institutional-evidence-version={r[2]}>
    <dt>{lang==='ro'?'Statut probatoriu':'Evidence status'}</dt><dd>{statuses[r[7]]?.[lang]??r[7]}</dd>
    <dt>{lang==='ro'?'Data documentară':'Documentary date'}</dt><dd>{r[8]||(lang==='ro'?'Nedeterminată':'Undetermined')}</dd>
    <dt>{lang==='ro'?'Perioada declarată a colecției':'Declared collection period'}</dt><dd>{r[9]}</dd>
    <dt>{lang==='ro'?'Locator probatoriu':'Evidence locator'}</dt><dd>{r[10]}</dd>
    {r[12]&&<><dt>{lang==='ro'?'Locator suplimentar':'Additional locator'}</dt><dd>{r[11]?<a href={r[11]} target="_blank" rel="noopener noreferrer">{r[12]}</a>:r[12]}</dd></>}
   </dl>
   <p className="source-caveat">{lang==='ro'?'Calificare moștenită din registrul 3a.0c; facsimilul și continuitatea juridică nu sunt certificate. Perioada colecției nu dovedește valabilitatea continuă a hotarului.':'Inherited qualification from the 3a.0c register; facsimile and legal continuity are not certified. Collection period does not prove continuous boundary validity.'}</p>
 </EntityCardSection>;
}
