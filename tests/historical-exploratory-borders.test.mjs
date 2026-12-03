import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {EXPLORATORY_BORDER_FAMILIES, exploratoryBorderTime, validateExploratoryBorders} from '../src/data/historicalExploratoryBorders.mjs';

const root = new URL('../public/data/historical/v1/', import.meta.url);
const source = new URL('exploratory-borders/', root);
const read = (file, base = source) => readFileSync(new URL(file, base));
const json = (file, base = source) => JSON.parse(read(file, base));
const index = json('index.json');
const collections = { osm: json('osm.geojson'), rohgis: json('rohgis.geojson') };

test('exploratory border shards match the certified geometry and attributes byte for byte', () => {
  for (const [file, expected] of Object.entries({
    'osm.geojson': 'c3eee9b539fe76af45101e9354d80537355b5163c04c1d4c03207381c5790731',
    'rohgis.geojson': 'b13874dabc1698a2d4aeea66ece9c5e1d9336128b587975a2e90d67232e68f33'
  })) assert.equal(createHash('sha256').update(read(file)).digest('hex'), expected, file);
  assert.equal(collections.osm.features.length, 25);
  assert.equal(collections.rohgis.features.length, 7);
  const parsed = validateExploratoryBorders(index, collections);
  assert.equal(parsed.byId.size, 32);
  for (const feature of parsed.byId.values()) {
    assert.equal(feature.geometry.type, 'LineString');
    assert.notDeepEqual(feature.geometry.coordinates[0], feature.geometry.coordinates.at(-1));
    assert.equal(feature.properties.qualification, 'ACCEPT_APPROXIMATION');
    assert.equal(feature.properties.reconciliation, 'PENDING_3.4d');
  }
});

test('the documentary root and donor county references match the canonical catalogue', () => {
  const catalog = json('rohgis/catalog-1930.json', root);
  for (const record of index.entries) {
    assert.equal(record.contextId, catalog.documentaryStateRoot);
    assert.equal(record.year, 1930);
    assert.equal(record.yearPrecision, 'year');
    assert.ok(record.evidence);
    assert.ok(record.sourceEpoch);
    if (record.family === 'rohgis') {
      assert.ok(catalog.versions.some(v => v.entityId === record.donorContextEntityId && v.versionId === record.donorContextVersionId));
    } else {
      assert.equal(record.donorContextEntityId, null);
      assert.equal(record.donorContextVersionId, null);
    }
  }
  assert.equal(index.entries.filter(record => record.uncertainty === 'iam-scale').length, 3);
});

test('overlay is eligible only for the annual 1930 perspective', () => {
  assert.equal(exploratoryBorderTime({mode: 'year', year: 1930}), true);
  for (const query of [{mode: 'all', year: 1930}, {mode: 'date', year: 1930, date: '1930-01-01'},
    {mode: 'year', year: 1929}, {mode: 'year', year: 1931}]) assert.equal(exploratoryBorderTime(query), false);
});

test('diagnostic, unlicensed, and polygon geometry cannot enter the layer', () => {
  for (const override of [{eligible: false}, {qualification: 'HOLD'}, {family: 'diagnostic'}]) {
    assert.throws(() => validateExploratoryBorders({
      ...index, entries: [{...index.entries[0], ...override}, ...index.entries.slice(1)]
    }, collections), /record/);
  }
  const features = [{...collections.osm.features[0], geometry: {type: 'Polygon', coordinates: []}}, ...collections.osm.features.slice(1)];
  assert.throws(() => validateExploratoryBorders(index, {...collections, osm: {...collections.osm, features}}), /feature/);
  assert.throws(() => validateExploratoryBorders(index, {...collections, osm: {...collections.osm, features: []}}), /Missing/);
});

test('distribution notice gives each attribution, licence and direct dataset', () => {
  const notice = read('NOTICE.txt').toString();
  for (const family of Object.values(EXPLORATORY_BORDER_FAMILIES)) {
    assert.ok(notice.includes(family.credit));
    assert.ok(notice.includes(family.licenceUrl));
    assert.ok(notice.includes(family.file));
  }
  assert.match(notice, /complete Atlas derivative database/);
});
