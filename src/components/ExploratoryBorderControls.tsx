import { useState } from 'react';
import { EXPLORATORY_BORDER_FAMILIES, exploratoryBorderUrl, type ExploratoryBorder } from '../data/historicalExploratoryBorders.mjs';

export type ExploratoryBorderControlsProps = {
  lang: 'ro' | 'en';
  eligibleTime: boolean;
  enabled: boolean;
  setEnabled: (value: boolean) => void;
  entries: ExploratoryBorder[] | undefined;
  failed: boolean;
  retry: () => void;
  locate: (id: string) => void;
};

const labels = {
  ro: {
    title: 'Frontiere exploratorii', toggle: 'Afișează segmentele aproximative', annual: 'Selectează anul 1930 pentru a afișa segmentele. Probele au precizie anuală.',
    scope: 'Linii parțiale. Golurile dintre segmente rămân deschise.', loading: 'Se încarcă segmentele…',
    failed: 'Segmentele nu au putut fi încărcate.', retry: 'Reîncearcă', list: 'Segmente și dovezi', locate: 'Localizează pe hartă',
    approx: 'Aproximare istorică · referință 1930', evidence: 'Localizatorul probei', donor: 'Donator geometric', epoch: 'Perioada consemnată în dosar', sources: 'Surse și date descărcabile',
    terms: 'Proveniență, transformări și licențe', access: 'GeoJSON complet', donorCounty: 'Județ donator',
    caras: 'Caraș', maramures: 'Maramureș',
    iam: 'Utilizează la scara atlasului. Harta de control Berlistye este posterioară configurației din 1930. Diferențele locale între surse limitează interpretarea traseului și a capetelor.',
    border: { 'RO–HU': 'România–Ungaria', 'RO–PL': 'România–Polonia', 'RO–YU': 'România–Iugoslavia' }
  },
  en: {
    title: 'Exploratory borders', toggle: 'Show approximate segments', annual: 'Select the year 1930 to display the segments. The evidence has year-level precision.',
    scope: 'Partial lines. Gaps between segments remain open.', loading: 'Loading segments…',
    failed: 'The segments could not be loaded.', retry: 'Retry', list: 'Segments and evidence', locate: 'Locate on map',
    approx: 'Historical approximation · 1930 reference', evidence: 'Evidence reference', donor: 'Geometry donor', epoch: 'Period recorded in the dossier', sources: 'Sources and downloadable data',
    terms: 'Provenance, transformations and licences', access: 'Complete GeoJSON', donorCounty: 'Donor county',
    caras: 'Caraș', maramures: 'Maramureș',
    iam: 'Use at atlas scale. The Berlistye control map postdates the 1930 configuration. Local differences between sources limit interpretation of the route and endpoints.',
    border: { 'RO–HU': 'Romania–Hungary', 'RO–PL': 'Romania–Poland', 'RO–YU': 'Romania–Yugoslavia' }
  },
};

export function ExploratoryBorderControls({ lang, eligibleTime, enabled, setEnabled, entries, failed, retry, locate }: ExploratoryBorderControlsProps) {
  const t = labels[lang];
  const [selectedId, setSelectedId] = useState('');
  const selected = entries?.find(record => record.id === selectedId) ?? entries?.[0];
  const source = selected && EXPLORATORY_BORDER_FAMILIES[selected.family];
  const base = import.meta.env.BASE_URL;
  return <details className="history-catalog-method history-exploratory-borders">
    <summary>{t.title}</summary>
    <p>{t.scope}</p>
    {!eligibleTime ? <p>{t.annual}</p> : <>
      <label><input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)}/>{t.toggle}</label>
      {enabled && (failed
        ? <p role="alert">{t.failed} <button type="button" onClick={retry}>{t.retry}</button></p>
        : !entries ? <p role="status">{t.loading}</p> : null)}
      {enabled && !failed && selected && source && <>
        <label className="history-exploratory-select">{t.list}
          <select value={selected.id} onChange={event => setSelectedId(event.target.value)}>
            {entries?.map(record => <option key={record.id} value={record.id}>{t.border[record.border]} · {record.id}</option>)}
          </select>
        </label>
        <p><strong>{t.approx}</strong><br/>{t.evidence}: {selected.evidence}</p>
        <p>{t.donor}: {selected.donor}<br/>{t.epoch}: {selected.sourceEpoch}</p>
        {selected.donorContextEntityId && <p>{t.donorCounty}: {selected.uncertainty === 'iam-scale' ? t.caras : t.maramures}</p>}
        {selected.uncertainty === 'iam-scale' && <p>{t.iam}</p>}
        <p><a href={source.sourceUrl}>{source.credit}</a> · <a href={source.licenceUrl}>{source.licence}</a></p>
        <button type="button" onClick={() => locate(selected.id)}>{t.locate}</button>
      </>}
    </>}
    <details className="history-catalog-method">
      <summary>{t.sources}</summary>
      <ul>{Object.entries(EXPLORATORY_BORDER_FAMILIES).map(([key, family]) => <li key={key}>
        <a href={family.sourceUrl}>{family.credit}</a> · <a href={family.licenceUrl}>{family.licence}</a>
        {' · '}<a href={exploratoryBorderUrl(base, family.file)} download>{t.access}</a>
      </li>)}</ul>
      <p><a href={exploratoryBorderUrl(base, 'NOTICE.txt')}>{t.terms}</a></p>
    </details>
  </details>;
}
