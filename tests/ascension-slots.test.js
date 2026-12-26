import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ASCENSION_SLOTS} from '../src/ascension-slots.js';
import {gameShipSlots} from '../src/game-slot-manifest.js';
import {loadoutDisplaySlots} from '../src/loadout-intelligence.js';
import {researchProgression} from '../src/research-progression.js';

const read=name=>JSON.parse(readFileSync(new URL('../docs/reconciliation/'+name+'.json',import.meta.url)));
test('every reviewed ship has an exact five-slot reference and independent sixth augment position',()=>{
  const {wiki}=read('ascension-slots');
  assert.deepEqual(Object.keys(ASCENSION_SLOTS),Object.keys(wiki));
  assert.equal(Object.keys(wiki).length,39);
  const {roster}=read('report');
  assert.equal(roster.matches.slots,roster.total);
  assert.deepEqual(roster.unmatched.slots,[]);
  for(const id of Object.keys(wiki)){
    const slots=loadoutDisplaySlots({id});
    assert.equal(slots.length,6,id);
    assert.equal(slots[5].kind,'augment');
    assert(slots.slice(0,5).every(slot=>slot.verified&&!slot.provisional&&slot.source.startsWith('EN client')),id);
    for(const slot of slots.slice(0,3)){
      assert(slot.maxEfficiency>0&&Number.isInteger(slot.maxMounts)&&slot.maxMounts>0,id);
    }
    assert(slots.slice(3,5).every(slot=>slot.maxMounts===null&&slot.maxEfficiency===null));
  }
});
test('verified client hull and alternative mounts survive conflicting shortened labels',()=>{
  const slots=loadoutDisplaySlots({id:'960019'},{sourceId:'960019',hullId:22,slots:[{type:'DD Main Guns'},{},{}]});
  assert.equal(slots[0].maxMounts,6);
  assert.equal(slots[0].hullId,24);
  assert.deepEqual(slots[0].typeCodes,[4]);
  assert.deepEqual(gameShipSlots('49911').slots.slice(1,3).map(slot=>slot.types),[[9,8],[8,7]]);
  const copy=gameShipSlots('40317');
  copy.slots[0].types.length=0;
  assert.deepEqual(gameShipSlots('40317').slots[0].types,[3,11]);
});
test('Dev 30 matches all five research supplements and BB guns follow verified breakouts',()=>{
  for(const id of ['29906','39908','49911','89905','129901']){
    const final=gameShipSlots(id).slots;
    for(const slot of researchProgression(id).slots){
      assert.equal(slot.mounts,final[slot.index].maxMounts);
      assert.equal(Math.round(slot.efficiency*10000),final[slot.index].maxEfficiency*10000);
    }
  }
  for(const id of ['29906','129901']){
    assert.deepEqual([0,9,10,19,20,29,30].map(dev=>researchProgression(id,{dev}).slots[0].mounts),[1,1,2,2,2,2,3]);
  }
});
