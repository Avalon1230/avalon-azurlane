import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {occurrenceStatus,normalizeEventFilters} from '../src/events.js';
import {bridgeOperations} from '../src/bridge.js';
import {renderEventDetail} from '../src/events-view.js';

const catalog = JSON.parse(readFileSync(new URL('../data/events/catalog.json',import.meta.url)));
const event = id => catalog.events.find(e=>e.id===id);
const run = (id,region) => event(id).occurrences.find(o=>o.region===region && o.id.endsWith('20261203'));
const now = Date.parse(catalog.updatedAt);

test('EN archive uses a maintenance start and only a separate observation can establish permanence',()=>{
  const archive = run('whence-flowers-bear-no-fruit','EN');
  assert.equal(archive.start.kind,'maintenance');
  assert.equal(archive.start.date,'2026-12-03');
  assert.equal(archive.start.value,undefined);
  assert.equal(archive.phases.find(p=>p.id==='maintenance-start').at.value,'2026-12-03T00:00:00-07:00');
  const confirmed=Date.parse(archive.releaseConfirmedAt);
  assert.equal(occurrenceStatus(archive,confirmed-1),'pending');
  assert.equal(occurrenceStatus(archive,confirmed),'permanent');
  assert.equal(occurrenceStatus({...archive,releaseState:'announced'},Date.parse('2026-12-03T16:30Z')),'pending');
  const notices = bridgeOperations(catalog,'EN',now).notices;
  const url = catalog.sources['en-update-20261203'].url;
  assert.equal(notices.filter(n=>n.url===url).length,1);
  for(const region of ['JP','CN']) assert(!bridgeOperations(catalog,region,now).notices.some(n=>n.url===url));
});

test('EN Capsule selection, raid, rentals and supplies retain distinct offers and cutoffs',()=>{
  for(const [id,day] of [['capsule-rerun-december-2026','09'],['a-note-through-the-firmament','09'],
    ['emergency-module-development','09'],['december-2026-supply-packs','09'],['december-2026-rental-outfits','16']]){
    const o=run(id,'EN'), end=Date.parse('2026-12-'+day+'T23:59:00-07:00');
    assert.equal(Date.parse(o.end.value),end);
    assert.notEqual(occurrenceStatus(o,end-1),'ended');
    assert.equal(occurrenceStatus(o,end),'ended');
  }
  const o=run('a-note-through-the-firmament','EN');
  const html=renderEventDetail({catalog,eventId:'a-note-through-the-firmament',occurrenceId:o.id,filters:normalizeEventFilters(),now});
  assert.match(html,/Selecting this event/);
  const offers=event('december-2026-rental-outfits').content.filter(item=>item.regions.includes('EN'));
  assert.deepEqual(offers.map(i=>[i.shipId,i.skinId]),[['30715','307151'],['30225','302251'],['20212','202127']]);
  const supplies=event('december-2026-supply-packs').content.find(i=>i.id==='en-supplies');
  assert.match(supplies.description,/one build supply pack, five strategic supply packs, two décor token packs and two cognitive chip packs/);
});

test('EN Angels reward claim survives stage closure and disappears at the separate claim boundary',()=>{
  const angel=event('angels-azur-stage').occurrences.find(o=>o.region==='EN');
  const at=Date.parse('2026-12-02T23:59:00-07:00');
  assert.equal(angel.end.value,'2026-11-26T23:59:00-07:00');
  const claim=angel.phases.find(p=>p.id==='event-claim-deadline');
  assert.equal(Date.parse(claim.at.value),at);
  const visible=now=>bridgeOperations(catalog,'EN',now).deadlines.some(d=>d.row.occurrence.id===angel.id&&d.id==='phase-'+claim.id);
  assert(visible(at-1)); assert(!visible(at));
});
