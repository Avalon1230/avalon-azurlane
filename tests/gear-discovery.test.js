import test from 'node:test';
import assert from 'node:assert/strict';
import {allAugmentRecords,augmentRecord} from '../src/augment-manifest.js';
import {gameShipSlots} from '../src/game-slot-manifest.js';
import {filterAugmentRecords,renderAugmentIndex} from '../src/augment-index.js';
import {renderAugmentDetails} from '../src/augment-view.js';
import {ownedRoutes,renderRecipe,renderGearLabPicker} from '../src/forge-view.js';
import {pathCost} from '../src/forge.js';

const records=allAugmentRecords();
test('dated exclusives resolve to a unique GroupID, never to an entire class',()=>{
  const exclusive=records.filter(a=>a.source==='source-augment'&&a.limitGroup>0);
  assert.equal(exclusive.length,215);
  for(const row of exclusive){
    assert.equal(gameShipSlots(row.shipGroupId)?.shipId,row.limitGroup);
    const html=renderAugmentDetails(row);
    assert(html.includes('href="#/ships/'+row.shipGroupId+'"'));
    assert.doesNotMatch(html,/general augment/i);
  }
  assert.match(renderAugmentDetails(records.find(a=>a.limitGroup===0)),/General augment/);
});
test('My Dock checks exact ship copies, handles missing records and supports owner search',()=>{
  const ships=new Map([['10117',{name:'Laffey <DD>'}]]);
  const dock={10117:{copies:[{id:'mine'}]},10324:{copies:[]}};
  const expected=[augmentRecord('10000')];
  assert.deepEqual(filterAugmentRecords(records,{dock,scope:'dock',query:'Laffey',ships}),expected);
  assert.deepEqual(filterAugmentRecords(records,{scope:'dock'}),[]);
  const html=renderAugmentIndex({records,ships,scope:'dock',snapshot:{data:{ships:dock}}});
  assert.match(html,/Laffey &lt;DD&gt;/);
  assert.doesNotMatch(html,/Bremerton|<DD>/);
  assert.match(renderAugmentIndex({records,scope:'dock',snapshot:{error:'Locked'}}),/role="alert">Locked/);
});
test('Gear Lab totals begin at each recorded variant, counting only outstanding steps',()=>{
  const snapshot={data:{equipment:{29040:{quantity:0},28040:{quantity:2},4240:{quantity:1},4260:{quantity:5}}}};
  const routes=ownedRoutes(4260,snapshot);
  assert.deepEqual(routes.map(({steps,quantity})=>[steps[0].from,quantity,pathCost(steps).coins]),[[4240,1,4000],[28040,2,4500]]);
  assert.match(renderRecipe(4260,snapshot),/include equipped copies/);
  assert.match(renderGearLabPicker('',false,snapshot),/4260 · Base owned/);
  assert.deepEqual(ownedRoutes(4260,{...snapshot,error:'Locked'}),[]);
  assert.deepEqual(ownedRoutes(4260),[]);
});
