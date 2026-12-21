import test from 'node:test';
import assert from 'node:assert/strict';
import {ACCOUNT_KEY,readAccount,saveAccount,validAccount,accountBackup,ownership,
  personalCopy,parseQuantity,catalogIdentities,resolvedId,supportsRetrofit} from '../src/account.js';
import {accountPanel,renderAccount,inventoryRows,gearReport} from '../src/account-view.js';
import {SHIP_GROUPS,EQUIPMENT_IDS,RETROFIT_GROUPS} from '../src/account-identities.js';
import {SHIPS,EQUIPMENT} from '../src/catalog.js';
import {mergeShipCatalog,mergeEquipmentCatalog,normalizeShips} from '../src/remote.js';
import {readPlans} from '../src/fleet-plans.js';
import {accountLocks} from './account-locks.js';

const empty=()=>({schemaVersion:1,revision:0,ships:{},equipment:{}});
function local(raw=null){
  return {
    raw,writes:0,
    getItem(key){assert.equal(key,ACCOUNT_KEY);return this.raw;},
    setItem(key,value){assert.equal(key,ACCOUNT_KEY);this.writes++;this.raw=value;}
  };
}
const change=(storage,entry,options={})=>saveAccount({storage,base:readAccount(storage),kind:'ships',id:'40303',
  entry,isCurrent:()=>true,...options});
const ship=sourceId=>({sourceId,id:'lyc-'+sourceId,name:'Same name'});
const gear=sourceId=>({sourceId,id:'fer-'+sourceId,name:'Same name'});

test('account · a first read never creates an account or invents ownership',()=>{
  const storage=local(), snapshot=readAccount(storage);
  assert.deepEqual(snapshot.data,empty());
  assert.equal(storage.writes,0);
  for(const kind of ['ships','equipment']){
    assert.equal(ownership(kind,undefined),'unknown');
    assert.equal(ownership(kind,kind==='ships'?{copies:[]}:{quantity:0}),'none');
    assert.equal(ownership(kind,kind==='ships'?{copies:[{id:'copy'}]}:{quantity:1}),'owned');
  }
});

test('account · every alias and exact ID has a single reviewed binding',()=>{
  const index=catalogIdentities(
    mergeShipCatalog(SHIPS,SHIP_GROUPS.map(String).map(ship)),
    mergeEquipmentCatalog(EQUIPMENT,EQUIPMENT_IDS.map(String).map(gear)));
  assert.deepEqual([index.ships.size,index.equipment.size,RETROFIT_GROUPS.length],[907,938,110]);
  for(const [id,alias] of Object.entries({'30510':'musashi','40303':'lyc-40303','30221':'noshiro','30224':'lyc-30224',
    '10706':'lyc-10706','20232':'lyc-20232','80107':'lyc-80107','970115':'lyc-970115'}))
    assert.equal(index.ships.get(id).id,alias);
  for(const [id,alias] of Object.entries({'4260':'gannet','47200':'fw190g3','25800':'hedgehog','3120':'snorkel','25300':'bidder'}))
    assert.equal(index.equipment.get(id).id,alias);
  assert.equal(EQUIPMENT.filter(item=>!resolvedId(index.equipment,item)).length,6);
});

test('account · reordering, renames, duplicate IDs and ambiguous app IDs never transfer ownership',()=>{
  const renamed={...ship('30224'),name:'Noshiro'};
  const equipment={...gear('33120'),name:'Fairey Gannet'};
  for(const rows of [[renamed,ship('30221')],[ship('30221'),renamed]]){
    const index=catalogIdentities(mergeShipCatalog(SHIPS,rows),mergeEquipmentCatalog(EQUIPMENT,[equipment,gear('4260')]));
    assert.equal(index.ships.get('30221').id,'noshiro');
    assert.equal(index.ships.get('30224').id,'lyc-30224');
    assert.equal(index.equipment.get('4260').id,'gannet');
    assert.equal(index.equipment.get('33120').id,'fer-33120');
    assert.equal(resolvedId(index.ships,{...renamed,id:'noshiro'}),null);
  }
  const bad=catalogIdentities([ship('40303'),{...ship('30224'),id:'lyc-40303'},ship('999999')],
    [gear('33120'),gear('33120'),gear('999999')]);
  assert.equal(bad.ships.size+bad.equipment.size,0);
  const input=SHIP_GROUPS.map(id=>({id:String(id),name:'A'}));
  const duplicate=normalizeShips([...input,{id:'970115',name:'B'},{id:'30510',name:'C'}]);
  const checked=catalogIdentities(mergeShipCatalog(SHIPS,duplicate),[]);
  assert(!checked.ships.has('970115')&&!checked.ships.has('30510'));
});

test('account · levels are optional per copy and retrofit completion is an independent report',()=>{
  assert.deepEqual(personalCopy('a',''),{id:'a'});
  assert.deepEqual(personalCopy('b','125','no'),{id:'b',level:125,retrofit:false});
  assert.deepEqual(personalCopy('c','1','yes'),{id:'c',level:1,retrofit:true});
  assert(supportsRetrofit('20603')&&!supportsRetrofit('30510'));
  for(const value of ['0','126','1e2','-1','12.5',' 1',null])assert.throws(()=>personalCopy('a',value));
});

test('account · strict equipment totals, including safe integer boundary, never imply enhancement',()=>{
  for(const value of ['',null,0,NaN,'-1','+1',' 4','1.0','1e2','0x10','1,000','9007199254740992'])assert.throws(()=>parseQuantity(value));
  assert.equal(parseQuantity('0'),0);
  assert.equal(parseQuantity('9007199254740991'),Number.MAX_SAFE_INTEGER);
  const data=empty();
  data.equipment={'33120':{quantity:0},'4260':{quantity:2}};
  const index=catalogIdentities([],mergeEquipmentCatalog(EQUIPMENT,[gear('33120')]));
  const snapshot={data};
  assert.match(gearReport(gear('33120'),index,snapshot),/None recorded/);
  assert.match(gearReport(index.equipment.get('4260'),index,snapshot),/2 copies/);
  assert.match(gearReport(index.equipment.get('47200'),index,snapshot),/Unrecorded/);
  assert.match(gearReport({id:'aug-15780'},index,snapshot),/unavailable/);
  assert.match(gearReport(index.equipment.get('91420'),index,snapshot),/Unrecorded/);
  for(const [value,n] of [['owned',1],['none',1],['unknown',5]]){
    assert.equal(inventoryRows('equipment',[...index.equipment.values()],value,index,snapshot).length,n);
  }
});

test('account · malformed, duplicate, future, unsupported and unreadable data are protected byte-for-byte',async()=>{
  const invalid=['','{','null','[]','{}','{"revision":3,"revision":0,"schemaVersion":1,"ships":{},"equipment":{}}',
    '{"revision":0,"schemaVersion":1,"ships":{},"equipment":{"4260":{"quantity":1.00000000000000001}}}',
    ...[{schemaVersion:2},{revision:-1},{ships:null},{ships:{'1':{copies:[{id:'a',level:null}]}}},
      {ships:{'1':{copies:[{id:'a'}]},'2':{copies:[{id:'a'}]}}},{ships:{'30510':{copies:[{id:'b',retrofit:true}]}}},
      {ships:{'040303':{copies:[]}}},{equipment:{'4260':{quantity:1,level:0}}},{other:true}]
      .map(overrides=>JSON.stringify({...empty(),...overrides}))];
  for(const raw of invalid){
    const storage=local(raw);
    assert(readAccount(storage).error);
    assert.throws(()=>accountBackup(readAccount(storage)));
    await assert.rejects(change(storage,{copies:[]}));
    assert.equal(storage.writes,0);
    assert.equal(storage.raw,raw);
  }
  const blocked=local();
  blocked.getItem=()=>{throw Error('blocked');};
  await assert.rejects(change(blocked,{copies:[]}),/access/);
  assert.equal(blocked.writes,0);
  assert(readPlans(()=>'{"campaign":{"modeId":"campaign","fleets":{},"fleets":{}}}').warning);
});

test('account · copy ID stability, removal, forget and standalone backup retain unavailable IDs',async()=>{
  const storage=local(JSON.stringify({...empty(),ships:{'999999':{copies:[{id:'held',level:20}]}},equipment:{'999999':{quantity:0}}}));
  const a=personalCopy('first','114'),b=personalCopy('second','70');
  await change(storage,{copies:[a,b]});
  await change(storage,{copies:[b]});
  const snapshot=readAccount(storage);
  assert.deepEqual(snapshot.data.ships['40303'].copies,[b]);
  const exportData=JSON.parse(accountBackup(snapshot));
  assert.equal(exportData.format,1);
  assert.deepEqual(exportData.account,snapshot.data);
  assert.deepEqual(Object.keys(exportData).sort(),['account','app','exportedAt','format','kind']);
  const missing=catalogIdentities([],[]);
  const html=renderAccount(snapshot,missing);
  assert.match(html,/Unresolved ship/);
  assert.match(html,/Equipment ID 999999/);
  assert.doesNotMatch(html,/account-edit|<img/);
  assert.match(accountPanel('ships',ship('40303'),missing,snapshot),/unavailable/);
  assert.match(accountPanel('ships',ship('40303'),catalogIdentities([ship('40303')],[]),snapshot),/Lv. 70/);
  const next=await change(storage,null);
  assert.equal(next.data.revision,3);
  assert.deepEqual(Object.keys(next.data.ships),['999999']);
  assert.equal(next.data.equipment['999999'].quantity,0);
});

test('account · save validates all fields and the resolved identity before writing, including quota failures',async()=>{
  const storage=local(JSON.stringify(empty()));
  await assert.rejects(change(storage,{copies:[{id:'a',level:126}]}));
  await assert.rejects(change(storage,{copies:[]},{id:'999999'}));
  await assert.rejects(change(storage,{copies:[]},{isCurrent:()=>false}));
  await assert.rejects(change(storage,{quantity:-1},{kind:'equipment',id:'4260'}));
  assert.equal(storage.writes,0);
  storage.setItem=()=>{throw Error('quota');};
  await assert.rejects(change(storage,{copies:[]}),/space/);
  assert.deepEqual(JSON.parse(storage.raw),empty());
});

test('account · simultaneous saves admit only the first writer, fallback detects stale data, resets and identical revisions',async()=>{
  const storage=local(),base=readAccount(storage);
  const locks=accountLocks();
  const results=await Promise.allSettled(['a','b'].map(id=>change(storage,{copies:[{id}]},{locks,base})));
  assert.deepEqual(results.map(x=>x.status),['fulfilled','rejected']);
  const saved=readAccount(storage);
  assert(validAccount(saved.data));
  storage.raw=JSON.stringify({...saved.data,ships:{}});
  await assert.rejects(change(storage,null,{base:saved}),/another tab/);
  storage.raw=null;
  await assert.rejects(change(storage,null,{base:saved}),/another tab/);
  assert.equal(storage.writes,1);
});

test('account · queued tabs with independent stale storage views cannot both commit revision 9',async()=>{
  const base=JSON.stringify({...empty(),revision:8,equipment:{'33120':{quantity:2}}});
  const tabs=[local(base),local(base)];
  const locks=accountLocks();
  // Neither renderer sees the other write or a storage event during the race.
  const results=await Promise.allSettled(tabs.map((storage,i)=>
    change(storage,{copies:[{id:'stable',level:81+i}]},{locks})));
  assert.deepEqual(results.map(r=>r.status),['fulfilled','rejected']);
  assert.match(results[1].reason.message,/another tab/);
  assert.deepEqual(tabs.map(t=>t.writes),[1,0]);
  assert.equal(tabs[1].raw,base);
  const saved=JSON.parse(tabs[0].raw);
  assert.equal(saved.revision,9);
  assert.equal(saved.ships['40303'].copies[0].level,81);
  assert.deepEqual(saved.equipment,JSON.parse(base).equipment);
  tabs[1].raw=tabs[0].raw;
  await change(tabs[1],{copies:[{id:'stable',level:83}]},{locks});
  assert.equal(JSON.parse(tabs[1].raw).revision,10);
});

test('account · a failed writer releases its claim without admitting a queued stale draft',async()=>{
  const locks=accountLocks(),failed=local(),other=local();
  failed.setItem=()=>{throw Error('quota');};
  const entry={copies:[{id:'stable',level:81}]};
  const [first,second]=await Promise.allSettled([failed,other].map(tab=>change(tab,entry,{locks})));
  assert.match(first.reason.message,/space/);
  assert.match(second.reason.message,/another tab/);
  assert.equal(other.writes,0);
  await change(other,entry,{locks});
  assert.equal(other.writes,1);
});
