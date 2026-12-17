import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {eventRows,occurrenceStatus,eventCountdown,normalizeEventFilters,validateEventCatalog} from '../src/events.js';
import {renderEventDetail} from '../src/events-view.js';
import {bridgeOperations,SERVER_ZONES} from '../src/bridge.js';

const catalog=JSON.parse(readFileSync(new URL('../data/events/catalog.json',import.meta.url)));
const event=id=>catalog.events.find(e=>e.id===id);
const hero=event('to-you-my-hero'), black=event('call-to-arms-black-sun');
const run=(e,region)=>e.occurrences.find(o=>o.region===region);
const phase=(o,id)=>o.phases.find(p=>p.id===id).at;
const observed=Date.parse('2026-12-17T04:00:00Z');
const regions=[
  ['EN','-07:00','2026-12-16T15:06:29Z'],
  ['JP','+09:00','2026-12-16T10:57:30Z'],
  ['CN','+08:00','2026-12-16T08:01:03Z']
];
const visible=(e,region)=>e.content.filter(c=>c.regions.includes(region)&&c.occurrenceIds.includes(run(e,region).id));
const detail=(e,region,now=observed)=>renderEventDetail({catalog,eventId:e.id,filters:normalizeEventFilters({region}),now});

for(const [region,offset,confirmation] of regions){
  const o=run(hero,region),training=run(black,region);
  const deadlines=at=>bridgeOperations(catalog,region,at).deadlines.filter(d=>d.row.occurrence.id===o.id);
  test('SOLSTICE '+region+' · service observations and construction bounds retain publisher precision',()=>{
    assert.deepEqual([o.start.kind,o.start.date,o.start.zone,o.releaseConfirmedAt],['maintenance','2026-12-16',SERVER_ZONES[region],confirmation]);
    assert.equal(occurrenceStatus(o,Date.parse(confirmation)-1),'pending');
    assert.equal(occurrenceStatus(o,Date.parse(confirmation)),'ongoing');
    assert.deepEqual(phase(o,'construction-end'),o.end);
    assert.deepEqual(phase(training,'stage-training-end'),o.end);
    assert.deepEqual(run(event('fantasque-clue-hunt'),region).end,o.end);
    const bridge=bridgeOperations(catalog,region,observed);
    assert(bridge.notices.includes(catalog.sources[region.toLowerCase()+'-update-20261216']));
    assert(bridge.notices.every(n=>!n.region||n.region===region));
    const focus=bridge.maintenance.filter(m=>m.row.occurrence.id===o.id);
    if(region==='EN'){
      assert.equal(o.end.value,'2027-01-06T23:59:00-07:00');
      const at=Date.parse(o.end.value);
      assert.equal(occurrenceStatus(o,at-1),'ongoing');
      assert.equal(occurrenceStatus(o,at),'ended');
      assert.equal(deadlines(at-1).filter(d=>Date.parse(d.at.value)===at).length,1);
      assert.equal(focus.length,0);
    }else{
      assert.deepEqual([o.end.kind,o.end.date,o.end.zone,o.end.value],['maintenance-close','2027-01-07',SERVER_ZONES[region],undefined]);
      assert.equal(occurrenceStatus(o,Date.parse('2027-01-06T23:59:59'+offset)),'ongoing');
      assert.equal(occurrenceStatus(o,Date.parse('2027-01-07T12:00:00'+offset)),'maintenance');
      assert.equal(occurrenceStatus(o,Date.parse('2027-01-08T00:00:00'+offset)),'ended');
      assert.equal(focus.length,1);
      assert.match(focus[0].label,/construction/);
      assert.match(eventCountdown(o.end,observed),/exact time TBA/);
      assert.match(eventCountdown(o.end,Date.parse('2027-01-08T00:00:00'+offset)),/Closure date passed/);
    }
  });
  test('SOLSTICE '+region+' · exchange, milestone and frame claims remain visible after the maps close',()=>{
    const cutoff='2027-01-13T23:59:00'+offset,at=Date.parse(cutoff);
    for(const end of [phase(o,'shop-end'),phase(o,'milestone-claims'),phase(training,'claim-frame')]){
      assert.deepEqual([end.value,end.zone],[cutoff,SERVER_ZONES[region]]);
    }
    assert.deepEqual(deadlines(at-1).map(d=>d.id).sort(),['phase-milestone-claims','phase-shop-end']);
    assert.deepEqual(deadlines(at),[]);
    assert.match(detail(hero,region,at-1),/This run has ended. Remaining deadlines include Shop exchanges.*Final cumulative reward claims/);
    assert.doesNotMatch(detail(hero,region,at),/Remaining deadlines include/);
    const frame=now=>bridgeOperations(catalog,region,now).deadlines.filter(d=>d.row.event===black&&/portrait frame/.test(d.label));
    assert.equal(frame(at-1).length,1);
    assert.equal(frame(at).length,0);
    assert.equal(occurrenceStatus(training,at-1),region==='CN'?'ended':'ongoing');
  });
  test('SOLSTICE '+region+' · only the six confirmed ship routes and supported construction rates are offered',()=>{
    const ships=visible(hero,region).filter(i=>i.kind==='ship');
    assert.deepEqual(ships.map(s=>s.shipId).sort(),['80110','80205','80504','90115','90116','970511']);
    const ship=id=>ships.find(i=>i.shipId===id);
    assert.match(ship('80504').description,/1\.2%.*200.*up to four/);
    assert.match(ship('80110').description,/200.*300.*does not establish ownership/);
    assert.match(ship('90116').description,/10,000, 20,000, 40,000 and 60,000/);
    assert.equal(ship('970511').cost,8000);
    for(const [id,rate] of [['80205','2%'],['90115','2.5%'],['970511','0.5%']]){
      const text=ship(id).description;
      if(region==='EN')assert.doesNotMatch(text,/%/);
      else assert(text.includes(rate));
    }
    assert.match(ship('970511').description,region==='EN'?/no rate or stage drop location/:/drop rate and exact stages are unverified/);
    assert(hero.stages.every(stage=>stage.dropRate==null&&!stage.shipId));
    const html=detail(hero,region);
    for(const {shipId} of ships)assert(html.includes('href="#/ships/'+shipId+'"'));
    assert(html.includes('#/ships/10213'));
    assert(html.includes('#/events/fantasque-clue-hunt?occurrence='+run(event('fantasque-clue-hunt'),region).id));
    assert(detail(event('fantasque-clue-hunt'),region).includes('#/equipment/91420'));
    assert(eventRows(catalog,{region,query:"Guardian's Heart"},observed).some(r=>r.event.id==='fantasque-clue-hunt'));
  });
}

test('SOLSTICE · Black Sun distinguishes the five sortie ships from the five collection tasks',()=>{
  for(const [region] of regions){
    const tasks=visible(black,region).filter(i=>i.kind==='mission');
    assert.equal(tasks.length,10);
    assert.equal(phase(run(black,region),'training-missions').date,'2026-12-16');
    assert.match(visible(black,region).find(i=>i.id==='training-frame').description,/2,800/);
    for(const [ship,stages] of [['90502','A2 or C2'],['970708','A3 or C3'],['10716','B2 or D2'],['20516','B3 or D3'],['40704','B3 or D3']]){
      const task=tasks.find(i=>i.shipId===ship);
      assert(task.name.endsWith(stages));
      assert.match(task.description,/boss fleet 10 times.*maximum limit break.*must survive.*300 Training Points/);
    }
    for(const [ship,verb,points] of [['80504','Obtain',800],['970511','Obtain',600],['80205','Fully limit break',600],['90115','Fully limit break',400],['90116','Fully limit break',400]]){
      const task=tasks.find(i=>i.shipId===ship);
      assert.equal(task.description,verb+' '+task.name+' for '+points+' Training Points.');
    }
  }
});

test('SOLSTICE · one dual-form outfit offer and separate CN / EN / JP availability',()=>{
  const shop=event('romance-outfit-shop'),gift=event('yorktown-ii-gift-box');
  assert.equal(shop.content.filter(i=>i.kind==='outfit'&&i.shipId==='80110').length,1);
  assert.match(shop.content.find(i=>i.shipId==='80110').description,/single purchase/);
  assert.deepEqual(run(gift,'CN').end.value,'2027-12-15T23:59:00+08:00');
  assert.equal(phase(run(gift,'CN'),'shop-debut').date,'2026-12-24');
  for(const [region,offset] of regions){
    assert.equal(run(shop,region).end.value,(region==='CN'?'2026-12-23':'2027-01-06')+'T23:59:00'+offset);
    assert.equal(run(event('port-fashion-romance-i'),region).end.value,(region==='CN'?'2026-12-30':'2027-01-06')+'T23:59:00'+offset);
    assert.equal(detail(event('port-fashion-romance-i'),region).includes('daily allowance rises to two'),region==='JP');
    assert.equal(Boolean(run(event('romance-rental-outfits'),region)),region!=='CN');
    assert.equal(detail(gift,region).includes('#/ships/10710?skin=107104'),region==='CN');
    const code=visible(event('romance-supplies'),region).find(i=>i.name.includes('FANTASQUE'));
    assert.equal(Boolean(code),region==='EN');
    if(code)assert.equal(code.kind,'gear-skin');
    for(const query of ['To You, My Hero','私の主人公へ','致我的主角']){
      assert(eventRows(catalog,{region,query},observed).some(r=>r.event===hero));
    }
  }
});

test('SOLSTICE · reject cross-region side links and invented exact maintenance timestamps',()=>{
  const invalid=structuredClone(catalog);
  const copy=invalid.events.find(e=>e.id===hero.id);
  copy.content.find(i=>i.relatedEventId==='yorktown-ii-gift-box').regions.push('EN');
  phase(run(copy,'JP'),'construction-end').value='2027-01-07T00:00:00+09:00';
  const issues=validateEventCatalog(invalid);
  assert(issues.some(i=>i.includes('related event requires a matching regional occurrence')));
  assert(issues.some(i=>i.includes('non-exact date must not carry an instant')));
});
