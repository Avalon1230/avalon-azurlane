import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {occurrenceStatus} from '../src/events.js';
import {bridgeOperations} from '../src/bridge.js';

const catalog=JSON.parse(readFileSync(new URL('../data/events/catalog.json',import.meta.url)));
const event=id=>catalog.events.find(e=>e.id===id);
const run=(id,region)=>event(id).occurrences.find(o=>o.region===region&&o.id.endsWith('20261203'));

test('JP and CN archive openings depend on separate release observations and preserve the regional Zuihou sale terms',()=>{
  const archive=event('whence-flowers-bear-no-fruit');
  for(const [region,source,day] of [['JP','jp-update-20261203','2026-12-01'],['CN','cn-update-20261203','2026-12-02']]){
    const o=run(archive.id,region),observed=Date.parse(o.releaseConfirmedAt);
    assert.equal(catalog.sources[source].publishedAt,day);
    assert.equal(o.start.kind,'maintenance');assert.equal(o.start.value,undefined);
    assert.equal(occurrenceStatus(o,observed-1),'pending');assert.equal(occurrenceStatus(o,observed),'permanent');
    assert(archive.content.some(i=>i.shipId==='30604'&&i.kind==='ship'&&i.occurrenceIds.includes(o.id)));
  }
  const outfit=archive.content.filter(i=>i.skinId==='306041');
  assert(outfit.some(i=>i.regions.includes('JP')));assert(!outfit.some(i=>i.regions.includes('CN')));
  const sale=run('december-2026-capsule-outfit-shop','CN');
  assert.equal(sale.end.value,'2026-12-09T23:59:00+08:00');
  assert(event('december-2026-capsule-outfit-shop').content.some(i=>i.skinId==='306041'&&i.occurrenceIds.includes(sale.id)));
});

test('Capsule maintenance closures and the JP augment mission claim have distinct boundaries',()=>{
  for(const region of ['JP','CN']){
    const capsule=run('capsule-rerun-december-2026',region);
    assert.equal(capsule.end.kind,'maintenance-close');
    assert.equal(capsule.end.date,'2026-12-10');
    assert.equal(run('a-note-through-the-firmament',region).end.date,capsule.end.date);
    assert.equal(occurrenceStatus(capsule,Date.parse('2026-12-10T04:00Z')),'maintenance');
  }
  const raid=run('emergency-module-development','JP'),claim=raid.phases.find(p=>p.kind==='claim');
  const raidEnd=Date.parse(raid.end.value),claimEnd=Date.parse(claim.at.value);
  assert.equal(raidEnd,Date.parse('2026-12-09T23:59+09:00'));
  assert.equal(claimEnd,Date.parse('2026-12-10T23:59+09:00'));
  const visible=now=>bridgeOperations(catalog,'JP',now).deadlines.some(d=>d.row.occurrence.id===raid.id&&d.id==='phase-'+claim.id);
  assert.equal(occurrenceStatus(raid,raidEnd),'ended');assert(visible(claimEnd-1));assert(!visible(claimEnd));
  assert(!(run('emergency-module-development','CN').phases||[]).some(p=>p.kind==='claim'));
});

test('Cruise release observations, the two CN outfit windows and undated CN announcements retain their own evidence',()=>{
  const cruise=event('cruise-missions-december-2026');
  for(const [r,source] of [['JP','jp-update-20261203'],['CN','cn-cruise-hotfix']]){
    const o=cruise.occurrences.find(o=>o.region===r);
    assert.equal(o.releaseState,'released');assert(o.sourceIds.includes(source));assert(Date.parse(o.start.value)<Date.parse(o.releaseConfirmedAt));
    assert.equal(catalog.sources[source].publishedAt,'2026-12-01');
  }
  const [first,second]=event('december-2026-two-window-outfit-return').occurrences;
  const when=Date.parse('2026-12-04T23:59:00+08:00');
  assert.equal(occurrenceStatus(first,when-1),'ongoing');assert.equal(occurrenceStatus(first,when),'ended');
  assert.equal(occurrenceStatus(second,Date.parse('2026-12-06T23:59:59+08:00')),'upcoming');
  assert.equal(occurrenceStatus(second,Date.parse('2026-12-07T00:00:00+08:00')),'ongoing');
  const leTerrible=event('le-terrible-meta-beacon-sync');
  const acquisition=leTerrible.content.find(i=>i.name==='Le Terrible META');
  assert(acquisition);assert.notEqual(acquisition.shipId,'80107','Do not link the non-META ship');
  for(const id of [leTerrible.id,'admiral-nakhimov-blueprint-completion']){
    const o=event(id).occurrences.find(o=>o.region==='CN');
    assert(o.sourceIds.some(key=>catalog.sources[key].publishedAt==='2026-12-04'));
    if(o.start.kind==='tba')assert.equal(o.start.value,undefined);
  }
});
