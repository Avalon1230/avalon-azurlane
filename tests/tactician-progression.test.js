import test from 'node:test';
import assert from 'node:assert/strict';
import {affinityPercent,researchProgression,researchForm} from '../src/research-progression.js';
import {RESEARCH_PROGRESSION_DATA as data} from '../src/research-progression-data.js';
import {fleetProgression} from '../src/tactician-progression.js';
import {catalogIdentities} from '../src/account.js';
import {SHIPS} from '../src/catalog.js';
import {createWorkspace} from '../src/domain.js';
import {STAGE,formationRun,referenceShips} from '../src/combat-timing.js';
import {planGear} from '../src/tactician.js';

const snapshot=(group,...copies)=>({data:{schemaVersion:1,revision:7,ships:{[group]:{copies}},equipment:{}}});
const base={id:'example_copy',level:120,affinity:100,oath:false};
const main={...base,breaks:3};
const project=(group,copy)=>fleetProgression(group,snapshot(group,copy));

test('Hood, base Nelson and Aquila use their own level and affinity under explicit zero-bonus assumptions',()=>{
  for(const [group,copy,health,reload] of [['20403',main,8445,112],['20503',{...main,retrofit:false},7654,106],['60701',main,6217,90]]){
    const result=project(group,copy);
    assert.equal(result.status,'calculated');
    assert.deepEqual(result.stats,{health,reload});
    assert.equal(result.timingReload,reload);
    assert.match(result.summary,/no strengthening.*gear stats/);
    assert.doesNotMatch(JSON.stringify(result),/example_copy/);
  }
  // (58 + 99 × .406) × 1.06 = 104.08564, before any gear or tech.
  assert.equal(project('20403',{...main,level:100}).timingReload,104);
  assert.equal(project('20403',{...main,oath:true,affinity:200}).timingReload,119);
});

test('affinity tiers respect whole displayed points, oath floor and incompatible reports',()=>{
  const boundaries=[0,30,31,60,61,80,81,99,100,101,199,200];
  assert.deepEqual(boundaries.map(n=>affinityPercent(n,false)),[100,100,100,100,101,101,103,103,106,null,null,null]);
  assert.deepEqual(boundaries.map(n=>affinityPercent(n,true)),[109,109,109,109,109,109,109,109,109,109,109,112]);
  for(const [n,oath] of [[100,undefined],[100,1],[100.1,true],[-1,true],[201,true],[undefined,false]])
    assert.equal(affinityPercent(n,oath),null);
  assert.match(project('20403',{...main,affinity:101}).reason,/oath/);
  assert.match(project('20403',{...main,awakening:115}).reason,/cap/);
});

test('Aquila slot 2 changes at the third break, no extrapolation from a missing or contradictory form',()=>{
  const partial=project('60701',{...main,level:70,breaks:2});
  assert.deepEqual(partial.slots[1].types,[7]);
  assert.equal(partial.timingReload,undefined);
  assert.match(partial.summary,/fighter/);
  assert.deepEqual(project('60701',{...main,level:70}).slots[1].types,[7,9]);
  const missing=project('60701',{id:'a',breaks:1});
  assert.equal(missing.status,'unknown');
  assert.deepEqual(missing.slots[1].types,[7]);
  assert.equal(missing.stats,undefined);
  for(const [breaks,level] of [[0,71],[1,9],[1,81],[2,29],[2,91],[3,69]]){
    const rejected=project('60701',{...main,level,breaks});
    assert.equal(rejected.status,'unknown');
    assert.equal(rejected.timingReload,undefined);
  }
  assert.equal(project('60701',base).slots,undefined);
});

test('Helena and Nelson retrofit gates preserve base and unknown distinctions',()=>{
  const retro={id:'C',level:85,breaks:3,retrofit:true};
  const helena=project('10205',retro);
  assert.deepEqual([helena.radar,helena.formId,helena.skillId],[true,102284,13400]);
  assert.equal(helena.stats,undefined);
  assert.equal(project('10205',{...main,retrofit:false}).radar,false);
  for(const copy of [main,{...retro,level:84},{...retro,breaks:2},{id:'C',retrofit:true}]){
    assert.equal(project('10205',copy).radar,undefined);
    assert.equal(project('20503',copy).timingReload,undefined);
  }
  assert.match(project('20503',{...main,retrofit:true}).reason,/Big Seven/);
});

test('reported break locks out a saved dive bomber, reference and account timing stay separate',()=>{
  const plan=createWorkspace('campaign');
  plan.fleets.boss['main-1']='aquila';
  const gear=referenceShips()[2].gear.map((g,i)=>({...g,category:['Fighter','Dive Bomber','Torpedo Bomber'][i]}));
  const identities=catalogIdentities(SHIPS,gear);
  const saved={60701:{boss:{0:'fer-17340',1:'fer-19140',2:'fer-28140'}}};
  const state=snapshot('60701',{...main,level:70,breaks:2});
  state.data.equipment=Object.fromEntries(gear.map(g=>[g.sourceId,{quantity:2}]));
  const model=owned=>planGear({plan,identities,owned,snapshot:state,saved,armor:'medium'}).models;
  const clock={scenario:STAGE,duration:120,from:0,sg:false,reload:100,account:true};
  const before=structuredClone({state,saved});
  const partial=model(true);
  assert.equal(partial[0].slots[1].selected.typeCode,7);
  assert.match(partial[0].slots[1].warning,/incompatible/);
  assert.equal(formationRun(clock,partial).lanes.length,0);
  assert.equal(model(false)[0].slots[1].selected.typeCode,9);
  assert.deepEqual({state,saved},before);
  state.data.ships['60701'].copies[0]=main;
  const full=model(true);
  assert.equal(full[0].slots[1].selected.typeCode,9);
  assert.equal(formationRun(clock,full).lanes[0].reload,90);
  assert.equal(formationRun({...clock,account:false},full).lanes[0].reload,100);
});

test('research slots, preloads and Fate skill changes use completed stages on the same reported copy',()=>{
  const neptune=dev=>project('29901',{...base,dev});
  assert.equal(neptune(4).slots[1].preloads,0);
  assert.equal(neptune(5).slots[1].preloads,1);
  assert.equal(neptune(5).slots[1].mounts,2);
  assert.equal(neptune(15).slots[0].efficiency,1.3);
  assert.match(neptune(30).reason,/Fate/);
  const drake=fate=>project('29904',{...base,dev:30,fate});
  assert.deepEqual([0,1,2,3,4,5].map(f=>drake(f).stats.luck),[0,3,7,12,18,25]);
  assert.ok(!drake(2).skillIds.includes(18300));
  assert.ok(drake(3).skillIds.includes(18300));
  assert.match(drake(3).summary,/Flintlock Burst\+/);
  assert.ok(drake(5).skillIds.includes(18290));
  assert.equal(drake(5).timingReload,undefined);
  const incomplete=project('119901',{id:'a',level:110,dev:20});
  assert.equal(incomplete.stats,undefined);
  assert.equal(incomplete.slots[2].mounts,2);
  assert.match(incomplete.summary,/Record affinity/);
  assert.equal(project('119901',{...base,dev:19}).slots[2].mounts,1);
  assert.equal(project('119901',{...base,dev:30}).status,'calculated');
  assert.equal(project('29901',{...base,level:1,dev:30,fate:5}).status,'unknown');
  assert.equal(project('29901',{...base,fate:5}).status,'unknown');
});

test('all 47 max-Dev account projections match reference stats on matched inputs, retaining profile boundaries',()=>{
  for(const group of Object.keys(data.records)){
    const prereq=data.records[group].fate.length?{fate:0}:{};
    const result=project(group,{...base,dev:30,...prereq});
    assert.deepEqual(result.stats,researchProgression(group).stats,group);
    assert.deepEqual(result.slots,researchProgression(group).slots);
  }
  const n={...base,dev:30,fate:5,level:119};
  const reference=project('29901',n);
  assert.equal(reference.stats.health,4616);
  assert.equal(reference.stats.reload,163);
  const oathed=project('29901',{...n,oath:true,affinity:200});
  assert.equal(oathed.stats.luck,reference.stats.luck);
  assert.equal(oathed.stats.speed,reference.stats.speed);
  // Neptune Lv119 has 60 base, 118 × .418 growth and 45 from blueprints.
  assert.equal(oathed.stats.reload,Math.floor((60+118*.418+45)*1.12));
  assert.equal(researchProgression('29901',{level:119}).status,'unknown');
  assert.equal(researchForm('29901',{dev:30,fate:0,level:119}).status,'unknown');
});

test('unavailable, malformed, missing, unsupported and multiple copies never supply account timing',()=>{
  const read=s=>fleetProgression('20403',s);
  const one=snapshot('20403',main),before=structuredClone(one);
  const diagnostics=[null,{...one,error:'unavailable'},snapshot('20403'),snapshot('20403',{id:'test'}),
    snapshot('20403',main,{...main,id:'other'}),snapshot('20403',{...main,level:126}),
    snapshot('20403',{...main,affinity:'100'}),snapshot('20403',{...main,unknown:1})];
  for(const bad of diagnostics){
    assert.equal(read(bad).status,'unknown');
    assert.equal(read(bad).timingReload,undefined);
  }
  assert.match(read(diagnostics[4]).summary,/Multiple copies/);
  for(const key of ['constructor','__proto__','20403 ',20403,null])assert.equal(fleetProgression(key,one).status,'unknown');
  assert.equal(project('80110',{id:'x'}).status,'unknown');
  read(one).slots[0].types.push(99);
  assert.deepEqual(read(one).slots[0].types,[4]);
  assert.deepEqual(one,before);
});
