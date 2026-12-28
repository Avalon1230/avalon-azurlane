import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../data/events/catalog.json' with {type:'json'};
import {eventDeadlines,DEFAULT_EVENT_FILTERS} from '../src/events.js';
import {renderEvents} from '../src/events-view.js';

const now=Date.parse('2026-12-28T00:00:00Z');
test('regional deadlines respect search, sort and run links',()=>{
  for(const region of ['EN','JP','CN']){
    const filters={...DEFAULT_EVENT_FILTERS,region};
    const rows=eventDeadlines(catalog,filters,now);
    assert.ok(rows.length);
    const html=renderEvents({catalog,filters,now}).split('class="event-agenda"')[1].split('</section>')[0];
    for(const [i,{event,occurrence,time}] of rows.entries()){
      assert.equal(occurrence.region,region);
      assert.ok(time>now&&(!i||time>=rows[i-1].time));
      assert.ok(html.includes('#/events/'+event.id+'?occurrence='+occurrence.id));
    }
    assert.deepEqual(eventDeadlines(catalog,{...filters,query:'unmatchedXYZ'},now),[]);
  }
});
test('EN exchange survives stage closure, expires at the exact instant',()=>{
  const ids=t=>eventDeadlines(catalog,{region:'EN'},t).map(r=>r.phase.id);
  const stage=Date.parse('2027-01-06T23:59:00-07:00');
  const shop=Date.parse('2027-01-13T23:59:00-07:00');
  assert.ok(ids(stage-1).includes('stage-training-end'));
  assert.ok(!ids(stage).includes('stage-training-end'));
  assert.ok(ids(shop-1).includes('shop-end'));
  assert.ok(!ids(shop).includes('shop-end'));
});
