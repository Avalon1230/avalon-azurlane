import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {depot} from '../src/depot-data.js';
import {designBill,depotEvidence,renderDepot} from '../src/depot.js';
import {renderEquipmentAcquisition} from '../src/equipment-acquisition.js';

const gear=id=>({source:'fernando',sourceId:String(id),name:depot[id].name});
test('Depot math uses the exact design and counts finished copies only once',()=>{
  assert.deepEqual(designBill(49080,2,71),{required:100,missing:29,coins:3000});
  assert.deepEqual(designBill(43120,1,99),{required:5,missing:0,coins:60});
  for(const args of [[43100,1,0],[49080,0,1],[49080,.5,0],[49080,1,NaN],[49080,2,-1],['constructor',1,0]])assert.equal(designBill(...args),null);
  assert.equal(Object.values(depot).filter(x=>x.design).length,316);
  assert.equal(renderDepot().match(/<option value="[0-9]+"/g).length,316);
});
test('31 unique IDs add evidence beyond the two historical sources',()=>{
  const report=JSON.parse(readFileSync(new URL('../docs/reconciliation/report.json',import.meta.url)));
  const rows=report.equipment.gearLab.withoutEitherRoute.map(id=>depot[id]).filter(Boolean);
  assert.equal(rows.length,31);
  assert.equal(rows.filter(r=>r.design).length,14);
  assert.equal(rows.filter(r=>r.ships).length,5);
  assert.equal(rows.filter(r=>r.mission||r.points||r.shop).length,13);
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
