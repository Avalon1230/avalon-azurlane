import test from 'node:test';
import assert from 'node:assert/strict';
import {dockRecord,pickerChoices} from '../src/fleet-picker.js';

const ships=Array.from({length:135},(_,i)=>({id:'ship-'+i,sourceId:String(i+1),hull:'BB',name:'Ship '+i}));
const snapshot={data:{ships:{1:{copies:[]},2:{copies:[{level:50}]},135:{copies:[{level:12},{},{level:118}]}}}};
const resolve=ship=>ship.sourceId;
const options={kind:'main',query:'',snapshot,resolve,inUse:new Set(['ship-1','ship-134']),assigned:'ship-134'};

test('picker filters the full catalog before paging and preserves current slot',()=>{
  const page=pickerChoices(ships,options);
  assert.equal(page.total,135);
  assert.equal(page.rows.length,100);
  assert.equal(pickerChoices(ships,{...options,limit:200}).rows.length,135);
  const own=pickerChoices(ships,{...options,ownedOnly:true});
  assert.deepEqual(own.rows.map(r=>r.taken),[true,false]);
  const free=pickerChoices(ships,{...options,ownedOnly:true,availableOnly:true});
  assert.equal(free.total,1);
  assert.equal(free.rows[0].dock.label,'Owned ×3 · Highest recorded Lv. 118');
  assert.equal(pickerChoices(ships,{...options,query:'135'}).rows[0].ship.id,'ship-134');
  assert.equal(pickerChoices(ships,{...options,kind:'carrier'}).total,0);
});
test('picker distinguishes missing records, explicit zero, unresolved identities and storage errors',()=>{
  assert.equal(dockRecord(ships[0],snapshot,resolve).label,'None owned');
  assert.equal(dockRecord(ships[2],snapshot,resolve).label,'Unrecorded');
  assert.equal(dockRecord(ships[1],snapshot,()=>null).label,'Unverified ID');
  assert.equal(dockRecord(ships[1],{error:'blocked'},resolve).label,'Dock unavailable');
  assert.equal(pickerChoices([{...ships[1],ambiguous:true}],options).total,0);
  assert.equal(pickerChoices(ships,{...options,ownedOnly:true,snapshot:{error:'blocked'}}).total,0);
});
