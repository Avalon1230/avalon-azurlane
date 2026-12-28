import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../data/events/catalog.json' with {type:'json'};
import hashes from '../docs/reconciliation/prism-icons.json' with {type:'json'};
import {eventPreviews} from '../src/event-previews.js';
import {eventRows,DEFAULT_EVENT_FILTERS} from '../src/events.js';
import {renderEvents} from '../src/events-view.js';

const now=Date.parse('2026-12-28T00:00:00Z');
test('all preview icons are pinned, unique per run and traceable to the reviewed set',()=>{
  const ids=new Set();
  for(const event of catalog.events)for(const run of event.occurrences){
    const icons=eventPreviews(event,run);
    assert.equal(new Set(icons.map(([url])=>url)).size,icons.length);
    for(const [url,label] of icons){
      assert.ok(label);
      const id=url.match(/images\/(?:skin|equipment)\/(\d+)/)[1];
      assert.match(hashes[id],/^[a-f0-9]{64}$/);
      ids.add(id);
    }
  }
  assert.deepEqual(ids,new Set(Object.keys(hashes)));
});
test('previews do not cross regions or substitute unverified skin IDs',()=>{
  const event=catalog.events.find(e=>e.id==='heartful-remedies-outfit-shop');
  assert.equal(eventPreviews(event,event.occurrences.find(o=>o.region==='JP')).length,0);
  const run=event.occurrences.find(o=>o.region==='EN');
  assert.equal(eventPreviews(event,run).length,3);
  assert.deepEqual(eventPreviews({...event,content:event.content.map(i=>({...i,skinId:'unknown'}))},run),[]);
});
test('search accepts a straight apostrophe and an empty search result offers one recovery action',()=>{
  assert.equal(eventRows(catalog,{region:'EN',query:"Guardian's Heart"},now)[0].event.id,'fantasque-clue-hunt');
  const html=renderEvents({catalog,filters:{...DEFAULT_EVENT_FILTERS,query:'no-match-12345'},now});
  assert.equal(html.match(/events-show-all/g)?.length,1);
  assert.doesNotMatch(html,/event-section-title/);
});
test('cards without art skip the banner and expose a single navigation link',()=>{
  const html=renderEvents({catalog,filters:DEFAULT_EVENT_FILTERS,now});
  const card=html.split('data-event-card="hero-commemorative-album"')[1].split('</article>')[0];
  assert.doesNotMatch(card,/event-art/);
  assert.equal(card.match(/<a href=/g)?.length,1);
  assert.match(html,/equipment\/91420.png/);
});
