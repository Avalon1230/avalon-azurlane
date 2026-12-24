import test from 'node:test';
import assert from 'node:assert/strict';
import {activationProfile,formationRun,hoodWindows,referenceShips,scanWindows,schedule,STAGE,timingRun,timingStage} from '../src/combat-timing.js';
import {COMBAT_DATA} from '../src/combat-data.js';
import {differences,referenceView,timingPanel} from '../src/combat-timing-view.js';
const options={scenario:STAGE,duration:180,from:0,reload:100,sg:false,radar:true};
const run=(overrides={})=>timingRun({...options,ships:referenceShips(),...overrides});

test('only 3-4 Normal maps to the audited dungeon and unknowns fail closed',()=>{
  assert.equal(timingStage(STAGE).stage.bosses[0].id,304000);
  for(const scenario of ['en-campaign-10304','en-campaign-1204','en-opsi-43002','',null]){
    assert.equal(run({scenario}).status,'unknown');
    assert(!timingPanel(scenario).includes('clock-panel'));
  }
  for(const values of [{from:180},{duration:0},{duration:181},{from:-1},{duration:NaN},
    {reload:Infinity},{reload:'100'},{reload:null},{sg:1},{radar:undefined},{personal:true}])
    assert.equal(run(values).status,'unknown');
  assert.equal(run({ships:[{...referenceShips()[0],dev:30}]}).lanes.length,0);
  assert.equal(run({ships:[referenceShips()[0],referenceShips()[0]]}).status,'unknown');
});
test('half-open activation and target intervals, overlapping windows count once',()=>{
  const profile={status:'estimate',first:0,cycle:5};
  const windows=[{id:'a',start:5,end:15},{id:'b',start:10,end:20}];
  assert.deepEqual(schedule(profile,25,0,windows).map(e=>e.inside),[false,true,true,true,false]);
  assert.deepEqual(schedule(profile,25,10,windows).map(e=>e.at),[10,15,20]);
  assert.equal(schedule({...profile,cycle:0},25,0,windows),null);
  assert.equal(schedule(profile,25,0,[{start:4,end:4,id:'x'}]),null);
  assert.equal(schedule(profile,25,0,[null]),null);
});
test('Radar Scan Plus has distinct opening rolls, no carry-in to later spawns and no roll at stop',()=>{
  assert.deepEqual(scanWindows(60,0,false).map(w=>w.start),[20,40]);
  assert.deepEqual(scanWindows(60,0,true).map(w=>w.start),[16,36,56]);
  assert.deepEqual(scanWindows(60,20,false).map(w=>w.start),[20,40]);
  assert.deepEqual(scanWindows(60,20.001,false).map(w=>w.start),[40]);
  assert.equal(scanWindows(60,0,true).at(-1).end,60);
  assert.deepEqual(run({radar:false}).scans,[]);
});
test('Hood starts on cooldown and only eligible successes reset the illustrative timer',()=>{
  assert.deepEqual(hoodWindows([11.99,12,23.99,24,36],36).map(w=>[w.start,w.end]),[[12,20],[24,32]]);
  assert.equal(hoodWindows([20,10],60),null);
  assert.equal(hoodWindows([NaN],60),null);
});
test('Aquila needs a whole wing. Slot two changes reload and grants exactly one opening attack',()=>{
  const {group,gear}=referenceShips()[2];
  const strike=activationProfile(group,gear,100);
  const fighter=activationProfile(group,[gear[0],gear[0],gear[2]],100);
  assert.equal(strike.first,0);
  assert.equal(strike.preload,1);
  assert.equal(fighter.first,fighter.cycle);
  assert.equal(fighter.preload,0);
  assert(strike.cycle<fighter.cycle);
  assert.deepEqual(schedule(strike,30,0,[]).map(e=>e.at),[0,strike.cycle]);
  assert.equal(activationProfile(group,gear.slice(0,2),100).status,'unknown');
  assert.equal(activationProfile(group,[gear[1],gear[0],gear[2]],100).status,'unknown');
});
test('a faster gun launches more often but loses scan opportunities without changing Nelson',()=>{
  const a=run(),b=run({ships:referenceShips(true)});
  const [slow,other]=a.lanes,fast=b.lanes[0];
  assert.equal(slow.cycle,slow.first+0.2);
  assert.deepEqual([slow.events.length,slow.aligned,fast.events.length,fast.aligned],[7,5,9,4]);
  assert.deepEqual(other.events,b.lanes[1].events);
  assert.match(differences(a,b),/5 → 4.*Loses coverage/);
  assert.match(referenceView(options),/Multiple ships/);
});
test('missing and contradictory pinned inputs suppress the lane',()=>{
  const {group,gear}=referenceShips()[0];
  for(const change of [d=>d.equipment[14340].weapon.reload[10]++,d=>d.equipment[14340].weapon.delay=1,
    d=>d.conflicts={14340:{field:'reload'}},d=>d.equipment[14340].skills.push(100),
    d=>d.equipment[14340].hull_restriction.push(4),d=>delete d.equipment[14340].weapon]){
    const data=structuredClone(COMBAT_DATA);change(data);
    assert.equal(activationProfile(group,gear,100,data).status,'unknown');
  }
  assert.equal(activationProfile(group,[{...gear[0],name:'wrong'}],100).status,'unknown');
  assert.equal(activationProfile('29901',gear,100).status,'unknown');
});
test('boss formation excludes mob skills and uses recomputed picks including emptied slots',()=>{
  const current={fleet:'boss',selected:referenceShips()[0].gear[0]};
  const models=[{sourceId:'20403',slots:[current]},{sourceId:'10205',slots:[{fleet:'mob'}]}];
  assert.equal(formationRun(options,models).radar,false);
  models[1].slots[0].fleet='boss';
  const after=formationRun(options,models,new Map([[current,referenceShips(true)[0].gear[0]]]));
  assert.equal(after.radar,true);
  assert.equal(after.lanes[0].aligned,4);
  assert.equal(formationRun(options,models,new Map()).lanes.length,0);
  assert.equal(current.selected.id,'fer-14340');
});
