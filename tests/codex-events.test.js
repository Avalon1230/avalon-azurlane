import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeEventFilters } from '../src/events.js';
import { renderEventDetail } from '../src/events-view.js';
import { artworkSkinsForShip } from '../src/artwork-catalog.js';
import { mergeArtworkSkins } from '../src/artwork-merge.js';
import { reviewedEventArtwork } from '../src/event-artwork.js';
import { renderShipProfile } from '../src/ship-profiles.js';

const catalog = JSON.parse(readFileSync(new URL('../data/events/catalog.json', import.meta.url)));
const event = id => catalog.events.find(e => e.id === id);
const paintings = JSON.parse(readFileSync(new URL('../data/ship-artwork.json', import.meta.url)));
function detail(eventId, run) {
  return renderEventDetail({catalog, eventId, occurrenceId:run.id,
    filters:normalizeEventFilters({region:run.region}), now:Date.parse('2026-12-02T00:00:00Z')});
}

test('each reviewed regional offer opens its ship or the specified outfit', () => {
  const routes = {
    'transfer-student-veritas-academy':['70213','70510'],
    'veritas-point-rewards':['70511'],
    'veritas-outfit-shop':['70213?skin=702131','70510?skin=705101','20235?skin=202352','70511?skin=705111'],
    'cruise-missions-december-2026':['970114','40804?skin=408043'],
  };
  for (const [id, targets] of Object.entries(routes)) {
    for (const run of event(id).occurrences) {
      const html = detail(id, run);
      for (const target of targets) assert.ok(html.includes('href="#/ships/'+target+'"'), run.id+' '+target);
    }
  }
  const cruise = event('cruise-missions-december-2026');
  assert.match(cruise.content.find(item => item.shipId === '970114').description, /regular/i);
  assert.match(cruise.content.find(item => item.skinId === '408043').description, /paid/i);
  assert.equal(cruise.occurrences.find(o => o.region === 'JP').end.kind, 'tba');
  assert.equal(cruise.occurrences.find(o => o.region === 'EN').start.kind, 'date');
});

test('Cleopatra and U-556 event links select the original outfit if optional profile data fails', () => {
  for (const [eventId,shipName,shipId,skinId] of [
    ['veritas-outfit-shop','Cleopatra','20235','202352'],
    ['cruise-missions-december-2026','U-556','40804','408043'],
  ]) {
    const offer = event(eventId).content.find(item => item.skinId === skinId);
    assert.equal(offer.shipId,shipId);
    const skins = mergeArtworkSkins(shipId,artworkSkinsForShip(paintings,shipId),reviewedEventArtwork[shipId]);
    const selected = skins.findIndex(skin => skin.id === offer.skinId);
    assert.ok(selected >= 0);
    const profile = renderShipProfile({data:null,status:'failed',artworkSkins:skins,skinIndex:selected});
    assert.ok(profile.includes('<h1>'+shipName+'</h1>'));
    assert.ok(profile.includes('data-skin-id="'+skinId+'" aria-pressed="true"'));
    assert.ok(profile.includes('/images/skin/'+skinId+'/painting.png'));
    assert.ok(profile.includes('href="#/events/'+eventId+'"'));
  }
});

test('Virtual Tower keeps rerun stage and shop facts out of permanent acquisition', () => {
  const tower = event('virtual-tower');
  for (const run of tower.occurrences) {
    const html = detail(tower.id, run);
    assert.equal(html.includes('id="event-item-en-rerun-pt-shop-pompeo"'), run.kind === 'rerun' && run.region === 'EN');
    assert.equal(html.includes('Daily SP and EX challenge'), run.kind === 'rerun' && run.region === 'EN');
    assert.equal(html.includes('<h3>SP1–SP4</h3>'), run.kind !== 'war-archives');
    if (run.kind === 'war-archives') {
      for (const item of tower.content.filter(item => item.occurrenceIds.includes(run.id))) {
        assert.ok(item.id.startsWith('permanent-en-'));
        assert.equal(item.dropRate, undefined);
      }
    }
  }
  const en = tower.occurrences.find(o => o.region === 'EN' && o.kind === 'rerun');
  assert.equal(en.end.value, '2024-03-20T23:59:00-07:00');
  assert.equal(en.phases.find(p => p.kind === 'shop').at.value, '2024-03-27T23:59:00-07:00');
});
