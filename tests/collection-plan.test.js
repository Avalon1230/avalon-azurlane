import test from 'node:test';
import assert from 'node:assert/strict';
import {SHIP_GROUPS} from '../src/account-identities.js';
import {collectionPlan,collectionRoutes,matchesGoal} from '../src/collection-plan.js';
import {filteredRows,planBatch,workspace} from '../src/account-batch.js';
import {registrationView} from '../src/account-registration.js';

const data={ships:{
  30702:{copies:[{id:'first',level:90},{id:'second'}]},
  60107:{copies:[]},40303:{copies:[{id:'third',level:120}]}
},acquisition:{30701:false,30702:false,60107:true,30706:true,999999:false},equipment:{}};
const ids=['30701','30702','60107','40303','30706','30314'];
const ships=new Map(ids.map(id=>[id,{id:'lyc-'+id,sourceId:id,name:'<Ship '+id+'>',hull:'DD'}]));

test('Collection tasks separate confirmed gaps, conflicts, retired copies and unknown records',()=>{
  const find=goal=>ids.filter(id=>matchesGoal(goal,id,data));
  assert.deepEqual(find('missing'),['30701']);
  assert.deepEqual(find('conflict'),['30702']);
  assert.deepEqual(find('duplicate'),['30702']);
  assert.deepEqual(find('levels'),['30702']);
  assert.deepEqual(find('unlogged'),['40303']);
  assert.deepEqual(find('reacquire'),['60107']);
  assert.deepEqual(find('constructor'),[]);
  const html=collectionPlan(data,ships,false);
  assert.match(html,/Partial catalog/);
  assert.match(html,/Targets with reviewed routes · 1 of 1/);
  assert.match(html,/&lt;Ship 30701&gt;<\/a> · Boss only/);
  assert.doesNotMatch(html,/999999|<Ship|<img|30702|tech-report/);
});

test('EN permanent routes rank shared targets and count a clear reward and drop only once',()=>{
  const {routes,covered}=collectionRoutes(new Set(['60107','30701','30702','30706','999999']));
  assert.equal(covered.size,4);
  assert.equal(routes[0].entry.id,'en-campaign-304');
  assert.equal(routes[0].items.length,2);
  assert.ok(routes.every(r=>r.entry.region==='EN'&&!r.entry.historical));
  const tower=routes.filter(r=>r.entry.run?.event==='virtual-tower');
  assert.equal(tower.length,1);
  assert.equal(tower[0].items.length,1);
  assert.equal(tower[0].items[0].clears,60);
  assert.equal(tower[0].items[0].node,undefined);
  const visitors=routes.filter(r=>r.entry.run?.event==='visitors-dyed-in-red');
  assert.deepEqual(visitors.map(r=>[r.entry.stage.code,r.items[0].clears]),[['B3',undefined],['D3',60]]);
  const all=collectionRoutes(new Set(SHIP_GROUPS.map(String)));
  assert.deepEqual([all.covered.size,all.routes.length],[61,9]);
});

test('Personal task filters keep portraits local and scope batch review to matching identities',()=>{
  const before=JSON.stringify(data);
  const state={...workspace('archives'),filters:{goal:'conflict'},view:'grid',selected:new Set(['30702'])};
  const html=registrationView({data},{ships},state);
  assert.match(html,/inventory-glyph/);
  assert.doesNotMatch(html,/<img|data-pick="30701"/);
  assert.deepEqual(planBatch({data},{ships},state).changes.map(x=>x.id),['30702']);
  state.selected.add('30701');
  assert.throws(()=>planBatch({data},{ships},state),/roster changed/);
  assert.deepEqual(filteredRows(ids.map(id=>({id})),{goal:'levels',history:'Acquired'},data),[]);
  assert.equal(JSON.stringify(data),before);
});
