import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {depot} from '../src/depot-data.js';
import {designBill,depotEvidence,pinnedEquipment,renderDepot} from '../src/depot.js';
import {renderEquipmentAcquisition} from '../src/equipment-acquisition.js';

const gear=id=>({source:'fernando',sourceId:String(id),name:depot[id].name});
test('Depot math uses the exact design and counts finished copies only once',()=>{
  assert.deepEqual(designBill(49080,2,71),{required:100,missing:29,coins:3000});
  assert.deepEqual(designBill(43120,1,99),{required:5,missing:0,coins:60});
  for(const args of [[43100,1,0],[49080,0,1],[49080,.5,0],[49080,1,NaN],[49080,2,-1],['constructor',1,0]])assert.equal(designBill(...args),null);
  assert.equal(Object.values(depot).filter(x=>x.design).length,316);
  assert.equal(renderDepot().match(/<option value="[0-9]+"/g).length,316);
});
test('37 unique IDs have routes, 9 more have warnings and 28 are unresolved',()=>{
  const report=JSON.parse(readFileSync(new URL('../docs/reconciliation/report.json',import.meta.url)));
  const gaps=report.equipment.gearLab.withoutEitherRoute.map(id=>depot[id]);
  const rows=gaps.filter(r=>r&&(r.design||r.ships||r.mission||r.points||r.shop||r.box||r.phaseReward));
  assert.equal(rows.length,37);
  assert.equal(gaps.filter(r=>r?.unavailable&&!rows.includes(r)).length,9);
  assert.equal(gaps.filter(r=>!r?.unavailable&&!rows.includes(r)).length,28);
  assert.equal(gaps.filter(r=>r?.related).length,34);
  assert.equal(rows.filter(r=>r.design).length,14);
  assert.equal(rows.filter(r=>r.ships).length,5);
  assert.equal(rows.filter(r=>r.mission||r.points||r.shop).length,13);
  assert.equal(rows.filter(r=>r.box).length,5);
  assert.equal(rows.filter(r=>r.phaseReward).length,1);
});
test('Wiki routes match only exact variant IDs and preserve regional uncertainty',()=>{
  const offline=id=>renderEquipmentAcquisition(pinnedEquipment(id),{status:'error'});
  for(const id of ['constructor','-1','6020a',99999999])assert.equal(pinnedEquipment(id),null);
  assert.match(offline(6020),/T2 Eagle or Royal Tech Box.*oldid=295799/);
  assert.match(offline(35020),/T1 or T2 Sakura Tech Box.*oldid=295797/);
  assert.doesNotMatch(offline(35000),/Sakura Tech Box/);
  for(const id of [85720,85760,85820])assert.match(offline(id),/Northern Parliament Gear Development Pack.*on your server/);
  assert.match(offline(151240),/Historical EN event.*joint-operation-big-shots-proclamation.*0% gauge remaining.*No current availability confirmed.*yo-star.*oldid=304285/);
  assert.equal(depotEvidence({...gear(6020),ambiguous:true}),'');
  assert.equal(depotEvidence({...gear(6020),name:'Wrong'}),'');
});
test('Unobtainable warnings and related links do not transfer acquisition between tiers',()=>{
  assert.match(depotEvidence(gear(2720)),/unobtainable.*access to its blueprints is unverified.*10 matching blueprints/);
  assert.match(depotEvidence(gear(2700)),/T1 as unobtainable.*equipment\/2740/);
  assert.doesNotMatch(depotEvidence(gear(2700)),/matching blueprints/);
  assert.match(depotEvidence(gear(1320)),/No verified route for T2.*equipment\/1340/);
  assert.doesNotMatch(depotEvidence(gear(1320)),/unobtainable|Tech Box/);
  assert.doesNotMatch(depotEvidence(gear(7320)),/Compare other variants/);
  assert.equal(designBill(95740,1,0),null);
});
test('Offline EN routes distinguish initial loadouts, designs and past events from live access',()=>{
  const offline=id=>renderEquipmentAcquisition(gear(id),{status:'error'});
  assert.match(offline(35120),/ships\/30306">Chikuma/);
  assert.match(offline(151320),/Historical EN event.*8,000 × Romantic Grail.*No current availability confirmed.*events\/transfer-student-veritas-academy/);
  assert.match(offline(151280),/10 matching blueprints.*1,000 × Flask of Fog/);
  assert.match(offline(49080),/Series 9/);
  assert.doesNotMatch(renderEquipmentAcquisition(gear(49080),{status:'ready',index:new Map()}),/no confirmed location/);
  for(const extra of [{name:'Other variant'},{source:'editorial'},{ambiguous:true}])assert.equal(depotEvidence({...gear(49080),...extra}),'');
});
