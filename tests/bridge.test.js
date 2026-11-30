import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bridgeOperations} from '../src/bridge.js';
import {renderBridge} from '../src/bridge-view.js';
import {normalizeEventFilters} from '../src/events.js';
import {createEventClock} from '../src/events-clock.js';

const catalog=JSON.parse(readFileSync(new URL('../data/events/catalog.json',import.meta.url)));
const now=Date.parse('2026-11-29T05:00Z');
const rows=(region,time=now)=>bridgeOperations(catalog,region,time);
const render=(region,at=now,extra={})=>renderBridge({catalog,filters:normalizeEventFilters({region,...extra}),status:'ready'},{},at);
const id='autumnal-waterworld-cn-20261124';

test('the Bridge selects regional occurrences irrespective of saved Events searches',()=>{
  for(const [region,n] of [['EN',16],['JP',11],['CN',5]]){
    const data=rows(region);
    assert.equal(data.ongoing.length,n);
    assert(data.ongoing.every(row=>row.occurrence.region===region));
    assert(data.upcoming.every(row=>row.occurrence.region===region));
    const html=render(region,now,{year:'2019',query:'Unrelated',status:'ended'});
    assert(html.includes('href="#/events/transfer-student-veritas-academy?occurrence=transfer-student-veritas-academy-'+region.toLowerCase()+'-20261124"'));
  }
});

test('the exact CN shop cutoff removes both the active operation and its priority deadline',()=>{
  const cutoff=Date.parse('2026-11-29T23:59:00+08:00');
  const before=rows('CN',cutoff-1),after=rows('CN',cutoff);
  assert(before.ongoing.some(row=>row.occurrence.id===id));
  assert(before.deadlines.some(d=>d.row.occurrence.id===id));
  assert(!after.ongoing.some(row=>row.occurrence.id===id));
  assert(!after.deadlines.some(d=>d.row.occurrence.id===id));
  assert(after.recent.some(row=>row.occurrence.id===id));
  const claim=rows('CN',Date.parse('2026-12-11T08:00:00+08:00')).deadlines;
  assert(claim.some(d=>d.id==='phase-medal-claim'&&d.row.status==='ended'));
});

test('uncertain schedules keep their published precision and never gain exact timers',()=>{
  const start=Date.parse('2026-12-01T00:00:00-07:00');
  const get=(region,at)=>rows(region,at).upcoming.find(r=>r.event.id==='cruise-missions-december-2026');
  assert.equal(get('EN',start-1).status,'upcoming');
  assert.equal(get('EN',start).status,'pending');
  const html=render('EN',start);const upcoming=html.split('id="bridge-upcoming"')[1].split('</section>')[0];
  assert.match(upcoming,/Awaiting launch.*time TBA/s);assert(!upcoming.includes('data-event-countdown'));
  assert(rows('JP').maintenance.some(m=>m.at.date==='2026-12-03'&&m.at.kind==='maintenance-close'));
  const maintenance=render('JP').split('id="bridge-maintenance"')[1].split('</section>')[0];
  assert.match(maintenance,/Japan.*maintenance/);assert(!maintenance.includes('data-event-countdown'));
});

test('dispatches use regional publisher evidence, publication dates and distinct URLs',()=>{
  for(const region of ['EN','JP','CN']){
    const {notices,recent}=rows(region);
    assert(notices.every(s=>s.type==='official'));
    assert.equal(notices.length,new Set(notices.map(s=>s.url)).size);
    assert(notices.every((s,i)=>i===0||notices[i-1].publishedAt>=s.publishedAt));
    assert.equal(notices.includes(catalog.sources['cn-nov25-reminder']),region==='CN');
    assert.equal(notices.includes(catalog.sources['en-napoli-correction']),region==='EN');
    assert.equal(notices.includes(catalog.sources['jp-veritas-notice']),region==='JP');
    assert(recent.every(row=>row.occurrence.region===region&&row.occurrence.releaseState==='released'));
  }
  assert(!rows('CN',Date.parse('2026-11-24T12:00Z')).notices.includes(catalog.sources['cn-nov25-reminder']));
});

test('hidden Bridge releases its timer and catches up at a deadline before resuming',()=>{
  let at=Date.parse('2026-11-29T23:58:59+08:00'),transitions=0,allocated=0,cleared=0;
  const doc={hidden:false,addEventListener(type,fn){this.visibility=fn;},removeEventListener(){},querySelectorAll:()=>[]};
  let region='CN',active=true;
  const clock=createEventClock({document:doc,read:()=>({active,catalog,region,scope:'overview:'+region}),now:()=>at,
    onTransition:()=>transitions++,setIntervalFn:()=>++allocated,clearIntervalFn:()=>cleared++});
  clock.sync();clock.sync();assert.equal(allocated,1);
  doc.hidden=true;doc.visibility();at+=2000;clock.tick();assert.equal(transitions,0);assert.equal(cleared,1);
  doc.hidden=false;doc.visibility();assert.equal(transitions,1);assert.equal(allocated,2);
  region='JP';clock.sync();assert.equal(transitions,1);
  active=false;clock.sync();assert.equal(cleared,2);clock.destroy();
});

test('unavailable catalog keeps navigation and a retry action; personal R&D reads tracked missions only',()=>{
  const filters=normalizeEventFilters();
  const down=renderBridge({catalog:null,filters,status:'error'});
  assert.match(down,/Retry event catalog/);assert.match(down,/href="#\/fleet"/);
  assert(!down.includes('data-event-countdown'));
  assert(!render('EN').includes('Your research missions'));
  const personal=renderBridge({catalog,filters},{29901:{start:now,complete:[]}},now);
  assert.match(personal,/Your research missions/);assert.match(personal,/href="#\/ships\/29901">Neptune/);
});
