const ROOT = 'data/historical/v1/exploratory-borders/';
export const EXPLORATORY_BORDER_FAMILIES = {
  osm: { file: 'osm.geojson', licence: 'ODbL 1.0', licenceUrl: 'https://opendatacommons.org/licenses/odbl/1-0/',
    credit: '© OpenStreetMap contributors', sourceUrl: 'https://www.openstreetmap.org/copyright' },
  rohgis: { file: 'rohgis.geojson', licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    credit: 'Andrei Nacu, Cezar Buterez / RoHGIS', sourceUrl: 'https://rohgis.ro/judete_plasi_1930/' },
};

export function exploratoryBorderTime(time) {
  return time.mode === 'year' && time.year === 1930;
}

export function exploratoryBorderUrl(base, filename) {
  return base + ROOT + filename;
}

export function validateExploratoryBorders(index, collections) {
  if (index?.schema !== 'atlas-exploratory-borders-v1' || !Array.isArray(index.entries)) {
    throw Error('Invalid exploratory borders index');
  }
  const entries = new Map();
  for (const row of index.entries) {
    if (!row || typeof row.id !== 'string' || !row.id || entries.has(row.id) ||
        !Object.hasOwn(EXPLORATORY_BORDER_FAMILIES, row.family) || row.eligible !== true ||
        row.qualification !== 'ACCEPT_APPROXIMATION' || row.year !== 1930 || row.yearPrecision !== 'year' ||
        typeof row.contextId !== 'string' || !row.contextId || !row.evidence || !row.donor || !row.sourceEpoch ||
        !/^[a-f0-9]{64}$/.test(row.geometrySha256) || !['RO–HU', 'RO–PL', 'RO–YU'].includes(row.border) ||
        !['approximation', 'iam-scale'].includes(row.uncertainty)) {
      throw Error('Invalid exploratory border record');
    }
    entries.set(row.id, row);
  }
  const byId = new Map();
  for (const family of Object.keys(EXPLORATORY_BORDER_FAMILIES)) {
    const collection = collections[family];
    if (collection?.type !== 'FeatureCollection' || !Array.isArray(collection.features)) {
      throw Error('Invalid exploratory border collection');
    }
    for (const feature of collection.features) {
      const row = entries.get(feature?.id);
      const geometry = feature?.geometry;
      if (row?.family !== family || byId.has(feature.id) || feature.type !== 'Feature' ||
          feature.properties?.qualification !== row.qualification ||
          feature.properties?.reconciliation !== row.reconciliation ||
          geometry?.type !== 'LineString' || !Array.isArray(geometry.coordinates) ||
          geometry.coordinates.length < 2 || !geometry.coordinates.every(p =>
            Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]) &&
            Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90)) {
        throw Error('Invalid exploratory border feature');
      }
      byId.set(feature.id, feature);
    }
  }
  if (byId.size !== entries.size) throw Error('Missing exploratory borders');
  return { entries: index.entries, collections, byId };
}

export async function loadExploratoryBorders(base, signal) {
  const read = async file => {
    const response = await fetch(exploratoryBorderUrl(base, file), { signal });
    if (!response.ok) throw Error(file + ' HTTP ' + response.status);
    return response.json();
  };
  const [index, osm, rohgis] = await Promise.all([
    read('index.json'), read(EXPLORATORY_BORDER_FAMILIES.osm.file), read(EXPLORATORY_BORDER_FAMILIES.rohgis.file)
  ]);
  return validateExploratoryBorders(index, { osm, rohgis });
}
