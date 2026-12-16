import {useLayoutEffect,useRef,useState} from 'react';
import {EntityCardSection} from './EntityCardSection';
import {documentary1938Root,documentary1938Groups,documentary1940Events,documentary1938Names,type Documentary1938Record} from '../data/historical1938.mjs';
import type { Locale } from '../data/territories';
type Props={lang:Locale;selectedId:string|null;query:string;onChoose:(r:Documentary1938Record)=>void;eventsOnly:boolean};
const fold=(s:string)=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
export function HistoricalDocumentary1938Tree({lang,selectedId,query,onChoose,eventsOnly}:Props){
 const ro=lang==='ro',term=fold(query.trim());
 const [expanded,setExpanded]=useState<Set<string>>(()=>new Set());
 const match=(r:Documentary1938Record)=>!term||fold([r.id,r.name,r.sourceName,r.seat,r.parentName,...Object.values(documentary1938Names(r))].join(' ')).includes(term);
 const row=(r:Documentary1938Record)=><div className="history-tree-version-row history-1938-row" data-documentary-1938-id={r.scope==='1938'?r.id:undefined} data-documentary-1940-event-id={r.scope==='1940-events'?r.id:undefined} key={r.id}>
   <button type="button" className={'history-tree-name'+(selectedId===r.id?' is-selected':'')} aria-current={selectedId===r.id?'true':undefined} onClick={()=>onChoose(r)}>{r.kind==='root'?documentary1938Names(r)[lang]:r.scope==='1938'?r.sourceName:documentary1938Names(r)[lang]}</button>
 </div>;
 if(eventsOnly){
  const events=documentary1940Events.filter(match);
  return <details className="history-geodata-category history-1938-preview" data-documentary-perspective="1940-events" open>
   <summary>{ro?'16.09.1940 · Evenimente normative':'16 Sep 1940 · Normative events'} · {events.length}/9</summary>
   <p className="source-caveat">{ro?'Patru modificări de apartenență și cinci delimitări; nu reprezintă configurația administrativă completă a României în 1940.':'Four membership changes and five delimitations; not a complete administrative configuration of Romania in 1940.'}</p>
   <h4 className="history-documentary-label">{ro?'Modificări de apartenență':'Membership changes'}</h4>{events.filter(r=>r.kind==='membership_event').map(row)}
   <h4 className="history-documentary-label">{ro?'Delimitări județene':'County delimitations'}</h4>{events.filter(r=>r.kind==='delimitation_event').map(row)}
   {!events.length&&<p role="status">{ro?'Niciun eveniment potrivit.':'No matching event.'}</p>}
  </details>;
 }
 const groups=documentary1938Groups.map(g=>({...g,children:match(g.record)?g.children:g.children.filter(match)})).filter(g=>match(g.record)||g.children.length);
 return <details className="history-geodata-category history-1938-preview" data-documentary-perspective="1938" open>
  <summary>{ro?'14.08.1938 · Configurație documentară':'14 Aug 1938 · Documentary configuration'}</summary>
  <p className="source-caveat">{ro?'Art. 53: 10 ținuturi și 71 județe. Constituirea juridică: 13.08.1938; implementare etapizată. Nu este un interval de valabilitate continuă.':'Art. 53: 10 territories and 71 counties. Legal establishment: 13 Aug 1938; phased implementation. Not a continuous validity interval.'}</p>
  {row(documentary1938Root)}
  <div className="history-tree-children history-1938-groups">
   {groups.map(g=>{
    const open=Boolean(term)||expanded.has(g.record.id);
    const names=documentary1938Names(g.record);
    return <div className="history-tree-node history-1938-group" key={g.record.id} data-documentary-1938-group={g.record.id}>
     <div className="history-tree-row history-1938-row" data-documentary-1938-id={g.record.id}>
      <button type="button" className="history-tree-expand" aria-expanded={open} aria-controls={g.record.id+'-children'} aria-label={(open?(ro?'Restrânge ':'Collapse '):(ro?'Extinde ':'Expand '))+names[lang]} onClick={()=>setExpanded(old=>{const next=new Set(old);if(next.has(g.record.id))next.delete(g.record.id);else next.add(g.record.id);return next;})}><span aria-hidden="true">{open?'▾':'▸'}</span></button>
      <button type="button" className={'history-tree-name'+(selectedId===g.record.id?' is-selected':'')} aria-current={selectedId===g.record.id?'true':undefined} onClick={()=>onChoose(g.record)}>{names[lang]}</button>
      <span className="history-source-version-count">{g.children.length}</span>
     </div>
     <div id={g.record.id+'-children'} className="history-tree-children" hidden={!open}>{g.children.map(row)}</div>
    </div>;
   })}
  </div>
  {!groups.length&&<p role="status">{ro?'Nicio entitate potrivită.':'No matching entity.'}</p>}
 </details>;
}
const enDescriptions:Record<string,string>={
 'T40-1':'Communes remaining in Romania from Bihor County.',
 'T40-2':'Turda, the communes remaining from Cluj, and specified communes transferred from Mureș.',
 'T40-3':'Remaining Târnava Mică territory after the cession of Bălăușeri and Chendul Mare; Cerghid and Cerghizel from Mureș.',
 'T40-4':'Remaining Târnava Mare territory after the cession of Drăușeni; specified communes from Odorhei.',
 'T40-5':'Existing Brașov territory and specified communes from Trei Scaune.'
};
export function HistoricalDocumentary1938Card({record:r,lang}:{record:Documentary1938Record;lang:Locale}){
 const ro=lang==='ro',event=r.scope==='1940-events',territory=r.kind==='territory',county=r.kind==='county',e=r.event,ref=useRef<HTMLElement>(null);
 useLayoutEffect(()=>{const card=ref.current,panel=card?.closest<HTMLElement>('.detail-sidebar,.drawer-detail');if(!card||!panel)return;for(let n:HTMLElement|null=card;n;n=n.parentElement){n.scrollTop=0;if(n===panel)break;}},[r.id]);
 const jump=()=>{const a=ref.current?.querySelector<HTMLElement>('[data-doc-1938-locator] a');a?.focus({preventScroll:true});a?.scrollIntoView({block:'center',behavior:'instant'});};
 return <section ref={ref} id="history-source-reference" className="detail-content history-entity-detail" data-historical-card-id={r.id}>
 <div className="entity-card history-1938-card" key={r.id} data-documentary-1938-card={event?'1940-events':'1938'}>
  <header className="entity-title"><div><p className="history-card-family">{event?(ro?'Eveniment normativ · 1940':'Normative event · 1940'):(ro?'Configurație documentară · 1938':'Documentary configuration · 1938')}</p><h3>{documentary1938Names(r)[lang]}</h3><small>{event?'1940-09-16':'1938-08-14'}</small></div></header>
  <p className="source-caveat"><strong>{ro?'Referință documentară fără geometrie activă':'Documentary reference without active geometry'}</strong></p>
  <button type="button" className="history-1922-source-jump" onClick={jump}>{ro?'Surse și locatori':'Sources and locators'} · {r.locators.length}</button>
  <EntityCardSection title={ro?'Identitate și statut juridic':'Identity and legal status'} kind="identity">
   <dl className="metadata">
    <dt>{ro?'Denumire din sursă':'Source name'}</dt><dd>{r.sourceName}</dd>
    {r.sourceName!==r.name&&<><dt>{ro?'Formă normalizată':'Normalised form'}</dt><dd>{r.name}</dd></>}
    <dt>{ro?'Existență / identitate':'Existence / identity'}</dt><dd>{event?(ro?'Eveniment normativ, nu entitate nou certificată în arbore':'Normative event, not a newly certified tree entity'):r.kind==='root'?(ro?'Rădăcină contextuală, nu versiune statală nou certificată':'Contextual root, not a newly certified state version'):(ro?'Atestare normativă; identitate documentară distinctă':'Normative attestation; distinct documentary identity')}</dd>
    {!event&&r.kind!=='root'&&<><dt>{ro?'Personalitate juridică':'Legal personality'}</dt><dd>{territory?(ro?'Da — ținut, art. 1':'Yes — territory, art. 1'):(ro?'Nu — circumscripție administrativă, art. 1':'No — administrative circumscription, art. 1')}</dd><dt>{ro?'Apartenență normativă (art. 53)':'Normative membership (art. 53)'}</dt><dd data-doc-1938-parent>{county?r.parentName:(ro?'Regatul României':'Kingdom of Romania')}</dd></>}
    {(territory||county||r.seat)&&<><dt>{ro?'Reședință':'Seat'}</dt><dd data-doc-1938-seat>{r.seat||(ro?'Necertificată în această proiecție':'Not certified in this projection')}</dd></>}
   </dl>
  </EntityCardSection>
  <EntityCardSection title={ro?'Calificare temporală':'Temporal qualification'} kind="administrative">
   <dl className="metadata">
    <dt>{event?(ro?'Publicarea actului':'Act publication'):(ro?'Data perspectivei':'Snapshot date')}</dt><dd>{event?'1940-09-16':'1938-08-14'}</dd>
    {event?<><dt>{ro?'Data decretului':'Decree date'}</dt><dd>1940-09-13</dd>{e?.data_atestare_aplicare&&<><dt>{ro?'Atestare de aplicare':'Implementation attestation'}</dt><dd>{e.data_atestare_aplicare}</dd></>}</>:<><dt>{ro?'Constituirea cadrului juridic':'Legal framework established'}</dt><dd>1938-08-13</dd>{territory&&<><dt>{ro?'Decret de desființare / publicare':'Dissolution decree / publication'}</dt><dd>1940-09-21 / 1940-09-22</dd></>}</>}
    <dt>{ro?'Interval complet':'Complete interval'}</dt><dd data-doc-1938-temporal-hold>{ro?'HOLD — efect exact și continuitate necertificate':'HOLD — exact effect and continuity uncertified'}</dd>
   </dl>
   <p className="source-caveat">{event?(ro?'Eveniment distinct; nu este o perspectivă teritorială completă pentru 1940.':'Separate event; not a complete territorial perspective for 1940.'):(ro?'Aplicare etapizată; fără extrapolare la întreaga perioadă 1938–1940.':'Phased implementation; no extrapolation to all of 1938–1940.')}</p>
  </EntityCardSection>
  {event&&e&&<EntityCardSection title={ro?'Conținut normativ':'Normative content'} kind="administrative">
   {r.kind==='membership_event'?<><dl className="metadata"><dt>{ro?'Apartenență anterioară':'Former membership'}</dt><dd>{e.parinte_anterior||(ro?'Entitate nou constituită':'Newly constituted entity')}</dd><dt>{ro?'Apartenență ulterioară raportată':'Subsequent reported membership'}</dt><dd>{e.parinte_raportat}</dd></dl>{r.name==='Cluj-Turda'&&<p className="source-caveat">{ro?'Nu este echivalent cu județele Cluj sau Turda din 1930.':'Not equivalent to Cluj or Turda counties in 1930.'}</p>}</>:<>{!ro&&<p>{enDescriptions[r.sourceId??'']}</p>}<p>{ro?'Descriere documentară: ':'Source description (RO): '}{e.descriere}</p><p className="source-caveat">{ro?'Identificarea individuală a comunelor rămâne HOLD.':'Individual commune matching remains HOLD.'}</p></>}
   {r.kind==='membership_event'&&e.nota&&<details><summary>{ro?'Nota documentară':'Documentary note (RO)'}</summary><p>{e.nota}</p></details>}
  </EntityCardSection>}
  <EntityCardSection title={ro?'Geometrie, hotare și drepturi':'Geometry, boundaries and rights'} kind="cartographic">
   <dl className="metadata"><dt>{ro?'Geometrie':'Geometry'}</dt><dd data-doc-1938-geometry-hold>HOLD — {ro?'nicio admitere':'no admission'}</dd><dt>{ro?'Precizia hotarelor':'Boundary accuracy'}</dt><dd>{ro?'Necertificată':'Uncertified'}</dd><dt>{ro?'Relații cu ACTUAL':'ACTUAL relations'}</dt><dd>{ro?'Niciuna':'None'}</dd><dt>{ro?'Republicarea activelor':'Asset republication'}</dt><dd data-doc-1938-rights-hold>HOLD — {ro?'numai fapte și referințe':'facts and references only'}</dd></dl>
   <p className="source-caveat">{ro?'Facsimilele integrale MO și textul regulamentului din 1939 rămân nerecuperate. Edițiile oficiale contemporane susțin conținutul normativ verificat.':'Complete Official Gazette issues and the 1939 regulation text remain unrecovered. Contemporary official editions support the verified normative content.'}</p>
  </EntityCardSection>
  <EntityCardSection title={ro?'Surse și locatori individuali':'Individual sources and locators'} kind="records">
   <ul className="history-documentary-sources">{r.locators.map(l=><li key={l.id} data-doc-1938-locator={l.id}>{l.url.startsWith('https://')?<a href={l.url} target="_blank" rel="noopener noreferrer">{l.sursa} · {l.locator}</a>:<span>{l.sursa} · {l.locator}</span>}<small>{l.id} · {l.referinta_temporala} · {l.stare}</small><p>{ro?'Limită: ':'Source limitation (RO): '}{l.limita}</p></li>)}</ul>
  </EntityCardSection>
  <details className="history-source-metadata"><summary>{ro?'Metadate sursă':'Source metadata'}</summary><dl className="metadata"><dt>ID</dt><dd data-card-source-version={r.id}>{r.id}</dd>{r.sourceId&&<><dt>{ro?'ID sursă':'Source ID'}</dt><dd>{r.sourceId}</dd></>}{r.relationship&&<><dt>{ro?'ID apartenență':'Membership ID'}</dt><dd>{String(r.relationship.id)}</dd></>}</dl></details>
 </div></section>;
}
