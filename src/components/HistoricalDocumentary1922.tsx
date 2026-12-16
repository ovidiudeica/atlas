import {useLayoutEffect,useRef,useState} from 'react';
import {EntityCardSection} from './EntityCardSection';
import {documentary1922Groups,type Documentary1922Record} from '../data/historical1922.mjs';
import type { Locale } from '../data/territories';
export function HistoricalDocumentary1922Tree({records,lang,selectedId,onChoose}:{records:readonly Documentary1922Record[];lang:Locale;selectedId:string|null;onChoose:(r:Documentary1922Record)=>void}){
 const ro=lang==='ro';
 const filtered=records.length!==76;
 const signature=filtered?records.map(e=>e.id).join('|'):'all';
 const available=documentary1922Groups.filter(g=>records.some(e=>e.source_group===g.label));
 const selectedGroup=available.find(g=>records.some(e=>e.id===selectedId&&e.source_group===g.label));
 const [state,setState]=useState<{signature:string;opened:string[]}>(()=>({signature,opened:filtered?available.map(g=>g.id):selectedGroup?[selectedGroup.id]:[]}));
 const opened=state.signature===signature?state.opened:filtered?available.map(g=>g.id):[];
 const toggle=(id:string)=>setState({signature,opened:opened.includes(id)?opened.filter(x=>x!==id):filtered?[...opened,id]:[id]});
 return <details className="history-geodata-category history-1922-preview" data-documentary-perspective="1922" open>
  <summary>{ro?'1922 · Atestări documentare':'1922 · Documentary attestations'} · {records.length}/76</summary>
  <div className="history-1922-group-controls" role="group" aria-label={ro?'Grupuri editoriale':'Editorial groups'}>
   {available.map(g=>{
    const label=ro?g.label:g.labelEn;
    const short=g.id==='TR'?(ro?'Transilvania și Banat':'Transylvania and Banat'):label;
    const count=records.filter(e=>e.source_group===g.label).length;
    return <button key={g.id} type="button" id={'doc-1922-control-'+g.id} data-doc-group-control={g.id}
     aria-expanded={opened.includes(g.id)} aria-controls={'doc-1922-group-'+g.id} aria-label={label+' · '+count+'/'+g.count}
     title={label} onClick={()=>toggle(g.id)}><span>{short}</span><span className="history-source-version-count">{count}/{g.count}</span></button>;
   })}
  </div>
  <p className="source-caveat">{ro?'Organizarea politico-administrativă atestată în anul 1922. Cele patru grupuri sunt editoriale, nu părinți administrativi. Fără geometrii, hotare sau intervale juridice certificate.':'Political and administrative organisation attested in 1922. The four groups are editorial, not administrative parents. No certified geometries, boundaries or legal intervals.'}</p>
  {available.map(g=>{
   const rows=records.filter(e=>e.source_group===g.label);
   return <section key={g.id} id={'doc-1922-group-'+g.id} className="history-1922-group history-geodata-entity" data-documentary-group={g.id}
    hidden={!opened.includes(g.id)} aria-labelledby={'doc-1922-control-'+g.id}>
    <h4 className="history-1922-group-heading">{ro?g.label:g.labelEn}</h4>
    <div className="history-tree-children" role="list" aria-label={ro?g.label:g.labelEn}>
     {rows.map(e=><div className="history-tree-version-row" key={e.id} data-documentary-1922-id={e.id} role="listitem">
      <button type="button" className={'history-tree-name'+(selectedId===e.id?' is-selected':'')} aria-current={selectedId===e.id?'true':undefined} onClick={()=>onChoose(e)}>{e.name}</button>
     </div>)}
    </div>
   </section>;
  })}
  {!records.length&&<p role="status">{ro?'Nicio atestare potrivită.':'No matching attestation.'}</p>}
 </details>;
}
export function HistoricalDocumentary1922Card({record:e,lang}:{record:Documentary1922Record;lang:Locale}){
 const ro=lang==='ro',group=documentary1922Groups.find(g=>g.label===e.source_group);
 const cardRef=useRef<HTMLElement>(null);
 useLayoutEffect(()=>{
  const card=cardRef.current,panel=card?.closest<HTMLElement>('.detail-sidebar,.drawer-detail');
  if(!card||!panel)return;
  for(let node:HTMLElement|null=card;node;node=node.parentElement){node.scrollTop=0;if(node===panel)break;}
 },[e.id]);
 const jumpToSources=()=>{
  const first=cardRef.current?.querySelector<HTMLElement>('[data-doc-locator] a');
  first?.focus({preventScroll:true});first?.scrollIntoView({block:'center',behavior:'instant'});
 };
 return <section ref={cardRef} id="history-source-reference" className="detail-content history-entity-detail" data-historical-card-id={e.id}>
  <div className="entity-card history-1922-card" key={e.id} data-documentary-1922-card>
   <header className="entity-title"><div><p className="history-card-family">{ro?'Atestare documentară · 1922':'Documentary attestation · 1922'}</p><h3>{ro?'Județul '+e.name:e.nameEn}</h3><small>{ro?'Atestat în 1922 · precizie anuală':'Attested in 1922 · year precision'}</small></div></header>
   <p className="source-caveat"><strong>{ro?'Referință documentară fără geometrie activă':'Documentary reference without active geometry'}</strong></p>
   <button type="button" className="history-1922-source-jump" onClick={jumpToSources}>{ro?'Surse și locatori · 2':'Sources and locators · 2'}</button>
   <EntityCardSection title={ro?'Identitate și calificare':'Identity and qualification'} kind="identity">
    <dl className="metadata">
     <dt>{ro?'Denumire istorică':'Historical name'}</dt><dd>{e.name}</dd>
     <dt>{ro?'Grup editorial':'Editorial group'}</dt><dd>{ro?group?.label:group?.labelEn}</dd>
     <dt>{ro?'Existență':'Existence'}</dt><dd>{ro?'Atestată în tabelul oficial pentru 1922':'Attested in the official table for 1922'}</dd>
     <dt>{ro?'Apartenență documentară':'Documentary membership'}</dt><dd>{ro?'România; fără părinte administrativ direct certificat':'Romania; no certified direct administrative parent'}</dd>
     <dt>{ro?'Interval juridic':'Legal validity interval'}</dt><dd>{ro?'Necunoscut; fără extrapolare la alte date':'Unknown; no extrapolation to other dates'}</dd>
     <dt>{ro?'Geometrie și hotar':'Geometry and boundary'}</dt><dd>{ro?'Nicio geometrie admisă; hotar necertificat':'No admitted geometry; boundary uncertified'}</dd>
    </dl>
   </EntityCardSection>
   <EntityCardSection title={ro?'Reședință raportată':'Reported seat'} kind="administrative">
    <dl className="metadata">
     <dt>{ro?'Localitate raportată de harta 2833':'Place reported by map 2833'}</dt><dd data-reported-seat>{e.reportedSeat.name}</dd>
     <dt>{ro?'Denumire cartografică':'Cartographic name'}</dt><dd>{e.reportedSeat.mapName}</dd>
     <dt>{ro?'Fereastra sursei':'Source reference window'}</dt><dd>{e.reportedSeat.referenceWindow}</dd>
     <dt>{ro?'Comune urbane reședințe (Anuar)':'Urban seat communes (Yearbook)'}</dt><dd>{e.reportedSeat.officialUrbanSeatCount}</dd>
    </dl>
    <p className="source-caveat" data-seat-warning>{ro?'Harta retrospectivă nu certifică data reședinței în 1922. Anuarul indică numărul comunelor urbane reședințe, nu numele lor.':'The retrospective map does not certify the seat date in 1922. The Yearbook reports the number of urban seat communes, not their names.'}</p>
    {e.reportedSeat.officialUrbanSeatCount===0&&<p className="source-caveat" data-seat-zero-warning>{ro?'Anuarul nu înregistrează nicio comună urbană reședință. Localitatea raportată de hartă nu este certificată ca reședință în 1922.':'The Yearbook records no urban seat commune. The place reported by the map is not certified as a seat in 1922.'}</p>}
    <a href={e.reportedSeat.source} target="_blank" rel="noopener noreferrer">{ro?'Harta 2833 · Andrei Nacu (2012)':'Map 2833 · Andrei Nacu (2012)'}</a>
    <p className="source-caveat">{ro?'Drepturile de republicare a imaginii rămân HOLD; numai referință, fără reproducere.':'Image republication rights remain HOLD; reference only, no reproduction.'}</p>
   </EntityCardSection>
   <EntityCardSection title={ro?'Surse oficiale și locatori':'Official sources and locators'} kind="records">
    <ul className="history-documentary-sources">{e.sources.map(s=><li key={s.edition} data-doc-locator={s.edition} data-printed-page={s.printedPage} data-pdf-page={s.pdfPage} data-source-row={s.row}>
     <a href={s.url+'#page='+s.pdfPage} target="_blank" rel="noopener noreferrer">{ro?'Anuarul statistic':'Statistical Yearbook'} {s.edition} · {ro?'p.':'p.'} {s.printedPage} / PDF {s.pdfPage} · {ro?'rând':'row'} {s.row}</a>
     <span> · {s.nameTranscription}</span>
    </li>)}</ul>
    <p className="source-caveat">{ro?'Facsimilele ambelor ediții verificate vizual; același an de referință 1922. Nu sunt dovezi independente ale hotarului.':'Both editions visually checked; same reference year 1922. Not independent boundary evidence.'}</p>
   </EntityCardSection>
   <details className="history-source-metadata"><summary>{ro?'Metadate sursă':'Source metadata'}</summary><dl className="metadata"><dt>{ro?'Identificator documentar':'Documentary identifier'}</dt><dd data-card-source-version={e.id}>{e.id}</dd></dl></details>
  </div>
 </section>;
}
