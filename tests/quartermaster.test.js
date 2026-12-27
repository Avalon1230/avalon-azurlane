import test from 'node:test';
import assert from 'node:assert/strict';
import {SHIPS,EQUIPMENT} from '../src/catalog.js';
import {mergeShipCatalog,mergeEquipmentCatalog} from '../src/remote.js';
import {SHIP_GROUPS} from '../src/account-identities.js';
import {accountBackup,catalogIdentities,copyDraft,ownership,parseBackup,readAccount,saveBatch,validAccount} from '../src/account.js';
import {planBatch,planRestore,workspace,filteredRows,roster,selectVisible,completeRoster} from '../src/account-batch.js';
import {copyFields,renderAccount} from '../src/account-view.js';
import {accountLocks} from './account-locks.js';

const ship=sourceId=>({id:'lyc-'+sourceId,sourceId,name:'Ship '+sourceId,rarity:'Rare',hull:'DD'});
const full=catalogIdentities(mergeShipCatalog(SHIPS,SHIP_GROUPS.map(String).map(ship)),
  mergeEquipmentCatalog(EQUIPMENT,[{sourceId:'33120',id:'fer-33120',name:'Gear'}]));
const legacy={schemaVersion:1,revision:7,ships:{'40303':{copies:[{id:'secret-1',level:91},{id:'secret-2'}]},
  '20603':{copies:[{id:'stable',retrofit:true}]},'80110':{copies:[]},'999999':{copies:[{id:'lost'}]}},
  equipment:{'91420':{quantity:0}}};
function fixture(data=legacy){
  const storage={raw:JSON.stringify(data),writes:0,getItem(){return this.raw;},setItem(k,v){this.raw=v;this.writes++;}};
  const base=readAccount(storage);
  return {base,storage,commit:(plan,options={})=>saveBatch({base,storage,changes:plan.changes,isCurrent:()=>true,...options})};
}
const batch=(base,section,mode,selection,options={})=>planBatch(base,full,{...workspace(section),mode,selected:new Set(selection),...options});

test('QUARTERMASTER · v1 reads preserve exact MUSTER and SOLSTICE records, acquisition supplies fleet availability',async()=>{
  const {base,storage,commit}=fixture();
  assert.deepEqual(base.data,legacy);
  assert.equal(storage.writes,0);
  const plan=batch(base,'archives','acquired',['40303','80110','970511']);
  assert.equal(storage.writes,0);
  const {data}=await commit(plan);
  assert.deepEqual(data.acquisition,{'40303':true,'80110':true,'970511':true});
  assert.deepEqual(data.ships['40303'],legacy.ships['40303']);
  assert.equal(ownership('ships',data.ships['970511']),'owned');
  assert.equal(ownership('ships',data.ships['80110']),'owned');
  assert.equal(storage.writes,1);
  const second=fixture(data);
  const next=await second.commit(batch(second.base,'archives','forget',['40303']));
  assert.equal(next.data.acquisition['40303'],undefined);
  assert.deepEqual(next.data.ships,data.ships);
});
test('QUARTERMASTER · select and invert retain hidden IDs until clear',()=>{
  const rows=roster(full,'archives');
  const visible=filteredRows(rows,{category:'META',hull:'DD',faction:'META',rarity:'Rare',query:'9701'},legacy);
  assert(visible.length>1&&visible.length<rows.length);
  const ids=visible.map(r=>r.id);
  const all=selectVisible(new Set(['40303']),ids,'all');
  assert.deepEqual([...all],['40303',...ids]);
  assert.deepEqual([...selectVisible(new Set([ids[0],'40303']),ids,'invert')],['40303',...ids.slice(1)]);
  assert.equal(selectVisible(all,ids,'clear').size,0);
  assert.throws(()=>batch(fixture().base,'archives','acquired',['40303'],{filters:{category:'META'}}),/roster/);
});
test('QUARTERMASTER · inverse applies only to the frozen filtered roster and has no future default',async()=>{
  const {base,commit}=fixture();
  assert(completeRoster(full.ships));
  const plan=batch(base,'archives','missing',['970101'],{filters:{category:'META'}});
  const {data}=await commit(plan);
  assert.equal(data.acquisition['970101'],false);
  assert.equal(data.acquisition['970511'],true);
  assert.equal(data.acquisition['40303'],undefined);
  assert.equal(data.acquisition['9999999'],undefined);
  assert.equal(Object.keys(data.acquisition).length,roster(full,'archives').filter(r=>r.category==='META').length);
  assert.deepEqual(data.ships['40303'],legacy.ships['40303']);
  const roundTrip=parseBackup(accountBackup({data})).account;
  assert.equal(roundTrip.acquisition['123456789'],undefined);
});
test('QUARTERMASTER · inverse rejects absent, ambiguous or extra unverified IDs and a stale catalog under lock',async()=>{
  const {base,storage,commit}=fixture();
  for(const rows of [[],[ship('40303'),ship('40303')],[ship('123456789')]]){
    const partial=catalogIdentities(rows,[]);
    assert.throws(()=>planBatch(base,partial,{...workspace('dock'),mode:'unowned'}),/complete verified/);
  }
  const plan=batch(base,'dock','unowned',[],{filters:{query:'970511'}});
  let current=true;
  await assert.rejects(commit(plan,{locks:{request(k,o,fn){current=false;return fn({name:k});}},isCurrent:()=>current}));
  assert.equal(storage.writes,0);
});
test('QUARTERMASTER · inverse ownership protects positive copies even if selected as missing',async()=>{
  const {base,commit}=fixture();
  const plan=batch(base,'dock','unowned',['40303','970511'],{level:'110'});
  const {data}=await commit(plan);
  assert.deepEqual(data.ships['40303'],legacy.ships['40303']);
  assert.deepEqual(data.ships['20603'],legacy.ships['20603']);
  assert.deepEqual(data.ships['970511'],{copies:[]});
  assert.equal(data.ships['80110'].copies[0].level,110);
  assert.equal(data.acquisition,undefined);
  assert.deepEqual(data.equipment,legacy.equipment);
  assert.equal(data.ships['123456789'],undefined);
});
test('QUARTERMASTER · positive ownership never sets progression by default or replaces existing copies',async()=>{
  const {base,commit}=fixture();
  const {data}=await commit(batch(base,'dock','owned',['40303','80110']));
  assert.deepEqual(Object.keys(data.ships['80110'].copies[0]),['id']);
  assert.deepEqual(data.ships['40303'],legacy.ships['40303']);
  assert.equal(data.acquisition,undefined);
  const malicious=[{kind:'ships',id:'40303',entry:{copies:[]}}];
  await assert.rejects(fixture().commit({changes:malicious}),/individually/);
});
test('QUARTERMASTER · level fill is single-copy only and respects recorded levels and retrofit status',async()=>{
  const {base,commit}=fixture();
  const {data}=await commit(batch(base,'dock','level',['40303','20603','80110'],{level:'117'}));
  assert.deepEqual(data.ships['20603'],{copies:[{id:'stable',retrofit:true,level:117}]});
  assert.deepEqual(data.ships['40303'],legacy.ships['40303']);
  assert.equal(batch({data},'dock','level',['20603'],{level:'125'}).changes.length,0);
  for(const level of ['','126','-3','1e2'])assert.throws(()=>batch(base,'dock','level',['20603'],{level}));
});
test('QUARTERMASTER · optional reports keep explicit zero, negative oath, and unknown values distinct',()=>{
  const draft=copyDraft('20603','x',{level:'',oath:'no',affinity:'0',breaks:'0',awakening:'105',retrofit:'yes'});
  assert.deepEqual(draft,{id:'x',oath:false,affinity:0,breaks:0,awakening:105,retrofit:true});
  assert.deepEqual(copyDraft('29901','x',{level:'',affinity:'150',dev:'30',fate:'3'}),{id:'x',affinity:150,dev:30,fate:3});
  assert.deepEqual(copyDraft('29901','x',{level:'',fate:'1'}),{id:'x',fate:1});
  for(const fields of [{affinity:'201'},{oath:'maybe'},{breaks:'1'},{awakening:'106'},{dev:'31'},{dev:'29',fate:'1'},{fate:'6'}])
    assert.throws(()=>copyDraft('29901','x',{level:'',...fields}));
  for(const copy of [{dev:0},{oath:null},{breaks:4},{affinity:-1},{awakening:102},{fate:0}])
    assert(!validAccount({...legacy,ships:{'40303':{copies:[{id:'a',...copy}]}}}));
  assert(!validAccount({...legacy,acquisition:{'40303':'false'}}));
  assert.doesNotMatch(copyFields({id:'secret-1'},0,'40303').replace(/data-copy="[^"]*"/,''),/secret/);
  assert.doesNotMatch(renderAccount({data:legacy},full),/secret-1/);
});
test('QUARTERMASTER · equipment totals are reviewed per numeric variant, never inferred from a loadout',async()=>{
  const {base,commit}=fixture();
  const plan=batch(base,'equipment','quantity',['91420','33120'],{quantity:'8'});
  const {data}=await commit(plan);
  assert.deepEqual(data.equipment,{'33120':{quantity:8},'91420':{quantity:8}});
  assert.deepEqual(data.ships['40303'],legacy.ships['40303']);
  assert.throws(()=>batch(base,'equipment','quantity',['33120'],{quantity:'2.5'}));
});
test('QUARTERMASTER · JSON envelope rejects duplicates, rounding, invalid dates, collisions and unknown schemas',()=>{
  const raw=accountBackup(fixture().base);
  assert.deepEqual(parseBackup(raw).account,legacy);
  for(const broken of ['{',raw.replace('"format": 1','"format": 2'),raw.replace('"account",','"plan",'),
    raw.replace('"revision": 7','"revision": 3,"\\u0072evision": 7'),raw.replace('"level": 91','"level": 91.000000000000001'),
    raw.replace('"schemaVersion": 1','"schemaVersion": 2'),raw.replace('"secret-2"','"secret-1"'),
    raw.replace(/"exportedAt": "[^"]+"/,'"exportedAt": "never"'),raw.replace('"app":','"extra": 1,"app":')])
    assert.throws(()=>parseBackup(broken),/Invalid/);
});
test('QUARTERMASTER · additive restore protects local conflicts, global copy IDs and unresolved entries',async()=>{
  const {base,storage,commit}=fixture();
  const data={...legacy,revision:100,ships:{'999999':legacy.ships['999999'],'80110':{copies:[{id:'incoming'}]},
    '970101':{copies:[{id:'stable'}]},'29901':{copies:[{id:'new',dev:30,fate:1}]}},acquisition:{'80110':false}};
  const plan=planRestore(base,full,accountBackup({data}));
  assert.equal(storage.writes,0);
  assert.equal(plan.changes.length,1);
  for(const text of ['Unavailable','Conflict','identity in use'])assert(plan.skipped.some(r=>r.reason.includes(text)));
  const next=await commit(plan);
  assert.equal(next.data.revision,8);
  assert.deepEqual(next.data.ships,{...legacy.ships,'29901':data.ships['29901']});
  assert.equal(next.data.acquisition,undefined);
  assert.equal(storage.writes,1);
  assert.deepEqual(parseBackup(accountBackup(next)).account,next.data);
});
test('QUARTERMASTER · batch and restore race on the same lock, reject reset, same-revision swap and quota failure',async()=>{
  const {base,commit,storage}=fixture();
  const restore=planRestore(base,full,accountBackup({data:{...legacy,acquisition:{'970101':false}}}));
  const batchPlan=batch(base,'dock','owned',['80110']);
  const locks=accountLocks();
  const results=await Promise.allSettled([commit(batchPlan,{locks}),commit(restore,{locks})]);
  assert.deepEqual(results.map(r=>r.status),['fulfilled','rejected']);
  assert.equal(storage.writes,1);
  for(const raw of [null,base.raw+' ']){
    storage.raw=raw;
    await assert.rejects(commit(restore),/another tab/);
    assert.equal(storage.raw,raw);
  }
  storage.raw=base.raw;
  storage.setItem=()=>{throw Error('quota');};
  await assert.rejects(commit(restore),/space/);
  assert.equal(storage.raw,base.raw);
});

test('ODYSSEY · filtered corrections retain all progress across backup and re-acquisition',async()=>{
  const {base,commit}=fixture();
  const ids=['40303','20603'];
  const plan=batch(base,'dock','remove',ids,{filters:{query:'no results'}});
  assert.match(plan.scope,/2 outside filters/);
  assert.equal(plan.changes.length,2);
  const saved=await commit(plan);
  const restored=fixture(parseBackup(accountBackup(saved)).account);
  for(const id of ids){
    assert.equal(ownership('ships',restored.base.data.ships[id]),'none');
    assert.deepEqual(restored.base.data.ships[id].parked,legacy.ships[id].copies);
  }
  const active=await restored.commit(batch(restored.base,'dock','collect',ids,{level:'120'}));
  assert.deepEqual(active.data.ships,legacy.ships);
  assert.equal(active.data.acquisition['40303'],true);
  assert.throws(()=>batch(active,'dock','remove',['999999']),/roster/);
});

test('ODYSSEY · positive legacy evidence wins without writing or inventing levels',()=>{
  const {storage,base}=fixture({...legacy,acquisition:{40303:false,80110:true,970101:true}});
  assert.equal(storage.writes,0);
  assert.equal(base.data.acquisition['40303'],true);
  for(const id of ['80110','970101']){
    assert.equal(ownership('ships',base.data.ships[id]),'owned');
    assert.equal(base.data.ships[id].copies[0].level,undefined);
  }
  assert.deepEqual(readAccount(storage),base);
});
