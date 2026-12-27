import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPermalink,readPermalink,clearGeometryPermalink,clearDocumentaryPermalink,documentaryShare} from '../src/data/phase5.mjs';
import {DOC1897_ID,documentary1897AtTime,toDocumentary1897Entry} from '../src/data/documentary1897.mjs';
import {nativeQuery,resolveQuery,listPerspectives,resolvePerspective} from '../src/data/unifiedHistorical.mjs';
import {temporalQuery} from '../src/data/atlasTemporal.mjs';
import registry from '../src/data/unifiedHistoricalRegistry.mjs';

const url='https://example.org/atlas/?utm=kept&view=all#anchor';
const camera={entity:null,view:'administrative',lang:'ro',simple:true,basemap:'standard',lng:25.4,lat:46.05,zoom:5.5};
const q=nativeQuery(DOC1897_ID),rows=documentary1897AtTime(q);
const perspective=encodeURIComponent(DOC1897_ID);
const parse=href=>readPermalink(new URL(href).search);
const address=entry=>buildPermalink(url,{...camera,documentary:documentaryShare(q,entry)});
test('Documentary URL: scoped perspective and all observations round trip without geometry',()=>{
  assert.equal(rows.length,33);
  for(const row of [null,...rows]){
    const entry=row?toDocumentary1897Entry(row.id):null;
    const href=address(entry),link=new URL(href),state=parse(href);
    assert.equal(link.searchParams.get('docPerspective'),DOC1897_ID);
    assert.equal(link.searchParams.get('docObservation'),row?.id??null);
    assert.equal(link.searchParams.has('entity'),false);
    assert.equal(link.hash,'#anchor');
    assert.equal(link.searchParams.get('utm'),'kept');
    assert.equal(state.entity,null);
    assert.deepEqual(state.documentary.time,q);
    assert.equal(resolveQuery(state.documentary.time).id,DOC1897_ID);
    assert.equal(state.documentary.entry?.id??null,row?.id??null);
    if(row){
      assert.equal(state.documentary.entry.documentary1897,row);
      assert.equal(state.documentary.entry.geometryId,'');
      assert.equal(state.documentary.entry.geometryValidSource,false);
      assert.equal(row.identity,'HOLD_NOT_ASSERTED');
    }
    assert.equal(buildPermalink(href,state),href);
    assert.deepEqual(parse(clearDocumentaryPermalink(href)),camera);
    assert.equal(parse(clearGeometryPermalink(href)).documentary,undefined);
    assert.equal(parse(clearGeometryPermalink(href)).zoom,null);
  }
});
test('Documentary URL: ambiguous or unknown scope fails closed; ACTUAL retains ownership',()=>{
  const x='docPerspective='+perspective,o='docObservation='+encodeURIComponent(rows[1].id);
  for(const query of [o,'year=1897','docPerspective=1897','docPerspective=1950','docPerspective=unknown',x+'&docObservation=',x+'&docObservation=620-2.940:1930',x+'&docObservation=__proto__',x+'&docObservation=%ff',x+'&'+x,x+'&'+o+'&'+o,x+'&entity=wrong%3A1897',x+'&docObservation=RO',x+'&docObservation=DOC1897:RO:1897']){
    const s=readPermalink('?'+query+'&lang=en');assert.equal(s.documentary,undefined,query);assert.equal(s.entity,null);assert.equal(s.lang,'en');
  }
  const actual=readPermalink('?entity=osm-r1699033&'+x+'&'+o);
  assert.equal(actual.entity,'osm-r1699033');assert.equal(actual.documentary,undefined);
  const reissued=buildPermalink(address(toDocumentary1897Entry(rows[1].id)),{...camera,entity:'osm-r1699033'});
  assert.deepEqual(parse(reissued),{...camera,entity:'osm-r1699033'});
  assert(!reissued.includes('docPerspective')&&!reissued.includes('docObservation'));
  assert.equal(documentaryShare(q,{id:rows[1].id}),null);
  assert.equal(documentaryShare({...q,l8Axis:'source'},null),null);
  assert.equal(documentaryShare(temporalQuery('year',1897),null),null);
  assert.equal(parse(buildPermalink(url,{...camera,documentary:{perspective:DOC1897_ID,observation:'malformed'}})).documentary,undefined);
});
test('Documentary URL: non-documentary perspectives and aliases remain outside this route',()=>{
  const original=listPerspectives().filter(v=>v.id!==DOC1897_ID);
  assert.equal(original.length,191);
  for(const v of original){
    assert.equal(resolvePerspective(v.id).id,v.id);
    assert.equal(documentaryShare(nativeQuery(v.id),null),null);
    assert.equal(readPermalink('?docPerspective='+encodeURIComponent(v.id)).documentary,undefined);
  }
  assert(registry.aliases.some(a=>a.alias.includes('1950')));
  for(const v of registry.aliases)assert.equal(resolvePerspective(v.alias).id,v.target);
  assert.deepEqual(parse(buildPermalink(url,camera)),camera);
});
