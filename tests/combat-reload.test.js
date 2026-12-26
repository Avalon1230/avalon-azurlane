import test from 'node:test';
import assert from 'node:assert/strict';
import {rescaleReload,attachHood,queuedTimeline} from '../src/combat-reload.js';
import {referenceShips,timingRun,formationRun,STAGE} from '../src/combat-timing.js';
import {differences,referenceView} from '../src/combat-timing-view.js';
import {encounterAdvice} from '../src/tactician-advice.js';
import {SCENARIOS} from '../src/fleet-suggest.js';
import {ENCOUNTERS} from '../src/encounters.js';
import {MODES,FLEET_BLUEPRINTS} from '../src/catalog.js';

const options={scenario:STAGE,from:0,duration:180,reload:100,sg:false,radar:true,queued:true,feedback:true};
const run=(patch={})=>timingRun({...options,ships:referenceShips(),...patch});
const close=(a,b)=>assert(Math.abs(a-b)<1e-9,a+' ≠ '+b);
const synthetic=(group,load,preload=0)=>({group,raw:load*6*Math.sqrt(200*3.14),reload:100,preload});

test('expiry inverts the previous total, preserving CD start even across two transitions',()=>{
  const raw=3611,normal=raw/(6*Math.sqrt(200*3.14)),fast=raw/(6*Math.sqrt(240*3.14));
  const applied=rescaleReload(raw,normal,5,140);
  close(applied,5+fast*(1-5/normal));
  const expired=rescaleReload(raw,applied,13,100);
  close(expired,13+normal*(1-13/applied));
  assert(expired>applied&&expired<normal);
  assert.notEqual(expired,normal-8*(normal/fast-1));
  for(const t of [normal,normal+1])for(const rld of [100,140])
    assert.equal(rescaleReload(raw,normal,t,rld),normal);
  for(const args of [[raw,0,0,100],[NaN,10,1,100],[raw,10,-1,100],[raw,10,1,Infinity]])
    assert.equal(rescaleReload(...args),null);
});

test('same-ID reapplication extends one capped effect, expiry at the new start permits a fresh attach',()=>{
  const windows=[];
  assert(attachHood(windows,12,30));
  assert(!attachHood(windows,16,30));
  assert(attachHood(windows,24,30));
  assert.deepEqual(windows.map(w=>[w.start,w.end]),[[12,24],[24,30]]);
});

test('shared gun gate delays activation, never a completed load. Air preload waits independently',()=>{
  const a=run(),[hood,nelson,air]=a.lanes;
  assert.equal(hood.events[0].ready,nelson.events[0].ready);
  close(hood.events[0].at,24.015764498438198);
  close(nelson.events[0].at,25.015764498438198);
  close(hood.events[1].at,47.267968076793736);
  close(air.events[0].ready,0);
  close(air.events[0].at,0.5);
  close(air.events[1].at,21.481007299748846);
  close(air.events[2].at,42.085048208671864);
  assert.deepEqual(air.transitions.slice(0,2).map(t=>t.rld),[140,100]);
  assert(air.events[1].at<air.transitions[0].at);
  assert.deepEqual(a.lanes.map(l=>l.aligned),[4,4,8]);
  const miss=run({feedback:false});
  assert.equal(miss.buffs.length,0);
  assert.deepEqual(miss.lanes.map(l=>l.aligned),[5,5,6]);
  assert(miss.lanes.every(l=>!l.transitions.length));
  const changed=run({ships:referenceShips(true)});
  assert.match(differences(a,changed),/Nelson · fleet timing shift/);
  assert.match(differences(a,changed),/Aquila · fleet timing shift/);
  assert.match(referenceView(options),/Reload changes/);
});

test('Hood cooldown starts on success only and expiry cannot move a simultaneous activation',()=>{
  const hood=synthetic('20403',6);
  const hit=queuedTimeline([hood],40,true),miss=queuedTimeline([hood],40,false);
  assert.deepEqual(miss.lanes[0].events.map(e=>e.roll),[false,true,true,true,true,true]);
  assert.equal(hit.buffs[0].start,12);
  assert(hit.buffs[1].start>=24);
  assert(!hit.lanes[0].events[2].roll);
  const other=synthetic('60701',12);
  const simultaneous=queuedTimeline([hood,other],24,true);
  assert.equal(simultaneous.lanes[1].events[0].at,12);
  const expiry=queuedTimeline([synthetic('20403',12),synthetic('60701',12+8*Math.sqrt(1.2))],21,true);
  close(expiry.lanes[1].events[0].at,20);
  assert.deepEqual(expiry.lanes[1].transitions.map(t=>t.at),[12]);
  close(expiry.lanes[1].ready,20+12+8*Math.sqrt(1.2));
  const justLate=queuedTimeline([synthetic('20403',12),synthetic('60701',12+8.001*Math.sqrt(1.2))],21,true);
  assert.equal(justLate.lanes[1].transitions.at(-1).rld,100);
  assert(justLate.lanes[1].events[0].at>20);
  assert.equal(queuedTimeline([hood,hood],30,true),null);
  assert.equal(queuedTimeline([synthetic('20403',12,1)],30,true),null);
  assert.equal(run({queued:false}).status,'unknown');
  assert.equal(run({feedback:'yes'}).status,'unknown');
});

test('pre-target loads and skill rolls persist. Formation projection cannot borrow another fleet’s buff or stats',()=>{
  const a=run(),later=run({from:44,duration:120});
  assert.deepEqual(later.buffs[0],a.buffs[0]);
  assert.deepEqual(later.lanes[1].events,a.lanes[1].events.filter(e=>e.at>=44&&e.at<120).map(e=>({...e,inside:e.at>=60&&e.inside})));
  const models=referenceShips().map(({group,gear},i)=>({sourceId:group,progression:i===1?{}:{timingReload:i===0?112:90},
    slots:gear.map(selected=>({selected,fleet:i===0?'mob':'boss'}))}));
  models.push({sourceId:'10205',slots:[{fleet:'boss'}],progression:{radar:false}});
  const account=formationRun({...options,account:true},models);
  assert.deepEqual(account.lanes.map(l=>l.reload),[90]);
  assert.deepEqual(account.buffs,[]);
  assert.deepEqual(account.scans,[]);
  models[0].slots[0].fleet='boss';
  models.at(-1).progression.radar=true;
  const boss=formationRun({...options,account:true},models);
  assert(boss.scans.length&&boss.buffs.length);
  assert.deepEqual(boss.lanes.map(l=>l.reload),[112,90]);
  assert.deepEqual(formationRun(options,models).lanes.map(l=>l.reload),[100,100,100]);
});

test('every mode and named encounter has bounded advice, including missing armor, regional entry and tuning',()=>{
  function review(modeId,scenario,extra={}){
    const fleets=MODES.find(m=>m.id===modeId).fleetTypes.filter(id=>FLEET_BLUEPRINTS[id].type==='surface')
      .map(id=>({id,ships:[],aa:0,asw:0}));
    return encounterAdvice({modeId,scenario,fleets,...extra})?.advice.join(' ');
  }
  for(const [mode,options] of Object.entries(SCENARIOS))
    for(const o of options)assert(review(mode,o.id)?.length>0,o.id);
  for(const e of ENCOUNTERS)assert(review(e.mode,e.id)?.length>0,e.id);
  assert.match(review('campaign','en-campaign-1504'),/ASW.*AA gun/);
  assert.match(review('campaign','en-campaign-1601'),/submarine support/);
  assert.match(review('campaign','en-campaign-10304'),/AA > 250.*AVI > 300/);
  assert.match(review('events','jp-event-2080026'),/FP > 1600/);
  assert.match(review('opsi','en-opsi-43012'),/156 \/ 156 \/ 156.*Leaving restores/);
  assert.match(review('opsi','en-opsi-43020'),/armor is unverified/);
  assert.equal(review('events',STAGE),undefined);
  const timing={possibleScans:[[20,30],[40,50]],lanes:[{activations:[{at:20},{at:50}]},{activations:[{at:25}]}]};
  assert.match(review('campaign',STAGE,{timing,bossArmor:'medium',armor:'heavy'}),/1 of 2.*1 cover no.*Rerun with medium/);
});
