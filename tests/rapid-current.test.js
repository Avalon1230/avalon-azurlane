import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {occurrenceStatus} from '../src/events.js';
import {validApproval,validReleaseDate} from '../scripts/release-consistency.mjs';
const {events,sources}=JSON.parse(readFileSync(new URL('../data/events/catalog.json',import.meta.url)));
const event=id=>events.find(e=>e.id===id);
const run=(id,r)=>event(id).occurrences.find(o=>o.region===r);
test('December 24 notices retain local deadlines and regional evidence',()=>{
 for(const id of ['winter-outfits-2026','melodious-message-2026','port-fashion-romance-ii']){
  for(const o of event(id).occurrences){
   assert.equal(o.end.value.slice(0,10),o.region==='CN'?'2026-12-30':'2027-01-06');
   assert(o.sourceIds.every(k=>sources[k].region===o.region));
   assert.equal(occurrenceStatus(o,Date.parse(o.end.value)+60000),'ended');
  }
 }
 assert.equal(run('port-fashion-romance-ii','JP'),undefined);
 for(const id of ['winter-wishes-2026','yorktown-diaries-2026']){
  assert.equal(run(id,'EN').end.value,'2027-01-06T23:59:00-07:00');
  for(const r of ['JP','CN'])assert.equal(run(id,r).end.kind,'maintenance-close');
 }
 const jan=run('capricorn-cn-2027','CN');
 assert.equal(occurrenceStatus(jan,Date.parse('2026-12-31T15:59Z')),'upcoming');
 assert.equal(occurrenceStatus(jan,Date.parse('2026-12-31T16:00Z')),'ongoing');
});
test('preparation provenance requires an immutable repository path and explicit section',()=>{
 const url='https://github.com/Avalon1230/avalon-azurlane/blob/'+'a'.repeat(40)+'/docs/reconciliation/example.md#preparation-authorization';
 assert(validApproval(url));
 assert(!validReleaseDate(url));
 for(const bad of [url.split('#')[0],url.replace('a'.repeat(40),'main'),url.replace('Avalon1230','other')])assert(!validApproval(bad));
});
