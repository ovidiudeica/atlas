// ATLAS-CORE.1: single source of truth for current module ownership and
// the approved target navigation. The target is not activated by this change.
const define = entries => Object.freeze(entries.map(entry => Object.freeze(entry)));

export const LEGACY_MODULES = define([
  { id: 'administrative', symbol: '▤', en: 'Administrative', ro: 'Administrativ' },
  { id: 'historical', symbol: '◷', en: 'Historical', ro: 'Istoric' },
  { id: 'communities', symbol: '♙', en: 'Historical Romanian Communities', ro: 'Comunități istorice românești' },
  { id: 'regions', symbol: '⬡', en: 'Historical Regions', ro: 'Regiuni istorice' },
  { id: 'ethnographic', symbol: '✦', en: 'Ethnographic Areas', ro: 'Zone etnografice' },
  { id: 'reform', symbol: '⇄', en: 'Administrative-Territorial Reform', ro: 'Reformă administrativ-teritorială' }
]);
export const MODULE_KEYS = Object.freeze(LEGACY_MODULES.map(module => module.id));

export const TARGET_MODULES = define([
  { id: 'administrative', symbol: '▤', en: 'Administrative & Statistical', ro: 'Administrativ și statistic', shortEn: 'Administrative', shortRo: 'Administrativ' },
  { id: 'historical', symbol: '◷', en: 'Political & Administrative History', ro: 'Istoric politico-administrativ', shortEn: 'Historical', shortRo: 'Istoric' },
  { id: 'regions', symbol: '⬡', en: 'Historical & Cultural Regions', ro: 'Regiuni istorice și culturale', shortEn: 'Regions', shortRo: 'Regiuni' },
  { id: 'reform', symbol: '⇄', en: 'Administrative-Territorial Reform', ro: 'Reformă administrativ-teritorială', shortEn: 'Reform', shortRo: 'Reformă' },
  { id: 'communities', symbol: '♙', en: 'Historical Romanian Communities', ro: 'Comunități românești istorice', shortEn: 'Communities', shortRo: 'Comunități' }
]);
export const TARGET_MODULE_KEYS = Object.freeze(TARGET_MODULES.map(module => module.id));

// Only for explicit target migration; never use to reinterpret live ownership.
export function targetModuleId(id) {
  if (id === 'ethnographic') return 'regions';
  return TARGET_MODULE_KEYS.includes(id) ? id : null;
}
