import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogIdentities} from '../src/account.js';
import {SHIPS,EQUIPMENT} from '../src/catalog.js';
import {createWorkspace} from '../src/domain.js';
import {COMBAT_DATA} from '../src/combat-data.js';
import {planGear,distribute,gearResults} from '../src/tactician.js';

const gear=(id,limit=0)=>({id:'fer-'+id,sourceId:id,equipLimit:limit});
const a=gear('1',3),b=gear('2',3),c=gear('3');
const row=(group,candidates,saved)=>({group,position:group,candidates,saved});
test('later saved pick wins over automatic picks across fleets, alternatives consume no copies',()=>{
  const stock=new Map([['1',1],['2',1],['3',1]]);
  const rows=distribute([row('A',[a,b,c]),row('B',[a],a.id),row('C',[a],a.id)],stock);
  assert.deepEqual(rows.map(r=>r.selected),[b,a,undefined]);
  assert.match(rows[2].warning,/used by B/);
  assert.equal(rows[0].alternative,c);
  assert.equal(stock.get('1'),1);
});
test('scarcity first and same-ship limit groups even with unlimited stock',()=>{
  const rows=distribute([row('A',[a,c]),row('B',[a])],new Map([['1',1],['3',1]]));
  assert.deepEqual(rows.map(r=>r.selected),[c,a]);
  assert.deepEqual(distribute([row('A',[a]),row('A',[b,c]),row('B',[b])],null).map(r=>r.selected),[a,c,b]);
});
test('unknown, zero, unavailable and unsafe markup remain distinct',()=>{
  const rows=distribute([row('A',[a],a.id),row('B',[b],b.id),row('C',[],'<bad>')],new Map([['2',0]]));
  assert.deepEqual(rows.map(r=>r.warning),['Saved quantity unknown','Saved quantity zero','Saved pick unavailable or incompatible']);
  assert(!gearResults({models:[],skipped:['<script>']},{}).includes('<script>'));
});
function sample(){
  const plan=createWorkspace('opsi');
  const data={ships:{},equipment:{91420:{quantity:1}}};
  for(const [i,ship] of ['80110','90115','90116','10213'].entries()){
    plan.fleets['opsi-'+'abcd'[i]]['vanguard-1']='lyc-'+ship;
    data.ships[ship]={copies:[{id:ship}]};
  }
  return {plan,snapshot:{data},identities:catalogIdentities(SHIPS,EQUIPMENT),owned:true,armor:'light',saved:{10213:{opsi:{3:'fer-91420'}}}};
}
test('four OpSi fleets share one inventory, skip unreported ships and preserve inputs',()=>{
  const input=sample(),before=structuredClone(input);
  const result=planGear(input);
  assert.equal(result.models.length,4);
  assert.equal(result.filled,1);
  assert.equal(result.models[3].slots[3].selected.id,'fer-91420');
  assert.deepEqual(input,before);
  delete input.snapshot.data.ships['80110'];
  assert.match(planGear(input).skipped[0],/unrecorded/);
  input.snapshot.error='bad';
  assert(planGear(input).error);
  assert.equal(planGear({...input,owned:false}).models.length,4);
});
test('two pinned guns expose armor-sensitive estimates only with matched identities and stats',()=>{
  const input=sample();
  const guns=['11240','31040'].map(id=>({...gear(id),source:'fernando',name:COMBAT_DATA.equipment[id].name,typeCode:1,category:'Destroyer Gun'}));
  input.identities=catalogIdentities(SHIPS,guns);
  input.owned=false;
  const first=()=>planGear(input).models[0].slots[0].estimates;
  const light=first();
  assert.equal(light.length,2);
  input.armor='heavy';
  assert.notEqual(light[0].directTotal,first()[0].directTotal);
  guns[0].name='mismatched';
  assert.equal(first(),undefined);
});
