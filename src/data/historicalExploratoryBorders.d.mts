import type { Feature, FeatureCollection, LineString } from 'geojson';
import type { TemporalQuery } from './atlasTemporal.mjs';

export type BorderFamily = 'osm' | 'rohgis';
export type ExploratoryBorder = {
  id: string; family: BorderFamily; border: 'RO–HU' | 'RO–PL' | 'RO–YU'; sector: string;
  year: 1930; yearPrecision: 'year'; qualification: 'ACCEPT_APPROXIMATION'; reconciliation: string;
  contextId: string; donorContextEntityId: string | null; donorContextVersionId: string | null;
  evidence: string; donor: string; sourceEpoch: string; geometrySha256: string; uncertainty: 'approximation' | 'iam-scale';
  eligible: true;
};
export type ExploratoryBorders = {
  entries: ExploratoryBorder[];
  collections: Record<BorderFamily, FeatureCollection<LineString>>;
  byId: Map<string, Feature<LineString>>;
};
export const EXPLORATORY_BORDER_FAMILIES: Record<BorderFamily, {
  file: string; licence: string; licenceUrl: string; credit: string; sourceUrl: string;
}>;
export function exploratoryBorderTime(time: TemporalQuery): boolean;
export function exploratoryBorderUrl(base: string, filename: string): string;
export function validateExploratoryBorders(index: unknown, collections: unknown): ExploratoryBorders;
export function loadExploratoryBorders(base: string, signal: AbortSignal): Promise<ExploratoryBorders>;
