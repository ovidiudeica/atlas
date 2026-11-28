import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEGACY_MODULES, MODULE_KEYS, TARGET_MODULES, TARGET_MODULE_KEYS, targetModuleId } from '../src/data/moduleRegistry.mjs';
import { MODULE_KEYS as resetKeys, makeModuleVisibility, setModuleGeometry, resetModuleGeometry } from '../src/data/moduleReset.mjs';

test('ATLAS-CORE.1: live ownership follows the approved five-module registry', () => {
  assert.deepEqual(MODULE_KEYS, ['administrative','historical','regions','reform','communities']);
  assert.strictEqual(MODULE_KEYS,TARGET_MODULE_KEYS);
  assert.strictEqual(resetKeys, MODULE_KEYS);
  assert.deepEqual(Object.keys(makeModuleVisibility()), MODULE_KEYS);
  assert.equal(new Set(MODULE_KEYS).size, TARGET_MODULES.length);
  assert.equal(LEGACY_MODULES.length,6);
  assert.ok(Object.isFrozen(LEGACY_MODULES) && LEGACY_MODULES.every(Object.isFrozen));
});

test('ATLAS-CORE.1: target architecture is five distinct bilingual modules, communities last', () => {
  assert.deepEqual(TARGET_MODULE_KEYS, ['administrative','historical','regions','reform','communities']);
  assert.equal(new Set(TARGET_MODULE_KEYS).size, 5);
  assert.ok(TARGET_MODULES.every(m => m.en && m.ro && m.shortEn && m.shortRo && m.symbol));
  assert.equal(TARGET_MODULES[2].ro, 'Regiuni istorice și culturale');
  assert.equal(TARGET_MODULES[4].ro, 'Comunități românești istorice');
  assert.ok(Object.isFrozen(TARGET_MODULES) && TARGET_MODULES.every(Object.isFrozen));
});

test('ATLAS-CORE.1: legacy alias is explicit and does not mutate live selections', () => {
  assert.equal(targetModuleId('ethnographic'), 'regions');
  for (const id of TARGET_MODULE_KEYS) assert.equal(targetModuleId(id), id);
  assert.equal(targetModuleId('unknown'), null);
  let state = makeModuleVisibility(['root']);
  assert.throws(()=>setModuleGeometry(state,'ethnographic',['e']),/Unknown module/);
  state = setModuleGeometry(state,'regions',['r']);
  state = setModuleGeometry(state,'communities',['c']);
  assert.deepEqual(resetModuleGeometry(state,'regions',['root']).regions,[]);
  assert.deepEqual(resetModuleGeometry(state,'regions',['root']).communities,['c']);
  assert.deepEqual(state.regions,['r']);
  assert(!Object.hasOwn(state,'ethnographic'));
});

test('ATLAS-CORE.1: architecture target drives the live UI', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url),'utf8');
  assert.match(app,/TARGET_MODULES as MODULES/);
  assert.doesNotMatch(app,/LEGACY_MODULES|targetModuleId/);
  assert.match(app,/data-module-id=\{item.id\}/);
  assert.match(app,/item.shortRo:item.shortEn/);
});
