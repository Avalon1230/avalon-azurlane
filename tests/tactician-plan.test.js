import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogIdentities,supportsRetrofit,validAccount} from '../src/account.js';
import {SHIPS,EQUIPMENT} from '../src/catalog.js';
import {STAGE} from '../src/combat-timing.js';
import {createWorkspace} from '../src/domain.js';
import {FORGE_GEAR,FORGE_REVISION} from '../src/forge-data.js';
import {replacement} from '../src/gear-allocation.js';
import {suggestFleet} from '../src/fleet-suggest.js';
import {gameShipSlots} from '../src/game-slot-manifest.js';
import {mergeEquipmentCatalog,normalizeEquipment} from '../src/remote.js';
import {TACTICIAN_GEAR} from '../src/tactician-gear-data.js';
import {BUILD} from '../src/release-data.js';
import {planGear} from '../src/tactician.js';
import {armorModifier,gearRule,tacticalPlan} from '../src/tactician-plan.js';

const categories={4:'Battleship Gun',5:'Surface Torpedo',6:'Anti-Air Gun',7:'Fighter',8:'Torpedo Bomber',9:'Dive Bomber',15:'ASW Aircraft'};
function gear(id){
  const {name,type}=FORGE_GEAR[id];
  return {id:'fer-'+id,sourceId:String(id),name,source:'fernando',typeCode:type,category:categories[type]};
}
const opts={modeId:'campaign',scenario:STAGE,owned:false,armor:'medium'};
const timing={scenario:STAGE,duration:180,from:12,sg:false,reload:100,account:true,feedback:true,queued:true};
function fixture({owned=false,wing=17340,guard='lyc-80110',lead='guam',carrier='aquila',mode='campaign'}={}){
  const plan=createWorkspace(mode);
  const ships=SHIPS.concat({id:'lyc-20403',sourceId:'20403',name:'Hood',hull:'BC'});
  const equipment=EQUIPMENT.concat([14340,5040,6040,17340,19140,28140,4240].map(gear));
  const identities=catalogIdentities(ships,equipment);
  const positions=plan.fleets.boss??plan.fleets['opsi-a'];
  Object.assign(positions,{'main-1':'lyc-20403','main-2':carrier,'vanguard-1':lead,'vanguard-2':guard,'vanguard-3':'helena-retrofit'});
  const saved={60701:{boss:{1:'fer-'+wing}},80110:{boss:{3:'fer-91420'}}};
  const data={equipment:{},ships:{}};
  for(const {sourceId} of equipment)data.equipment[sourceId]={quantity:sourceId==='91420'?1:8};
  for(const {sourceId} of ships)data.ships[sourceId]={copies:[{id:'private-'+sourceId,retrofit:sourceId==='10205'}]};
  return planGear({plan,owned,identities,saved,snapshot:{data},armor:'medium'});
}

test('projectile factors use pinned gun and torpedo IDs, with no extrapolation to other gear',()=>{
  assert.deepEqual(['light','medium','heavy'].map(a=>armorModifier(gear(14340),a)),[1.4,1.1,0.9]);
  assert.equal(armorModifier(gear(5040),'heavy'),1.3);
  for(const item of [undefined,gear(17340),gear(6040),{...gear(14340),typeCode:1},{...gear(14340),id:'fer-91000'},{...gear(14340),name:'mismatch'}])
    assert.equal(armorModifier(item,'medium'),null);
  assert.equal(armorModifier({...gear(14340),name:'Triple 406 Mk6'},'light'),1.4);
  assert.equal(armorModifier(gear(14340),'mixed'),null);
});

test('formation report distinguishes defensive conditions from measured survival and honors the armor assumption',()=>{
  const result=fixture(),before=structuredClone(result);
  const {document,summary}=tacticalPlan(result,{...opts,armor:'heavy'});
  assert.equal(document.bossArmor,'medium');
  assert.equal(document.armor,'heavy');
  assert.match(summary.join(' '),/Hiryuu.*medium/);
  const boss=document.fleets.find(f=>f.id==='boss');
  assert.equal(boss.ships.length,5);
  assert.equal(boss.ships[0].gear[0],'14340');
  assert.equal(boss.ships[0].modifiers[0],0.9);
  assert.equal(boss.aa,4);
  assert.equal(boss.asw,0);
  assert.match(summary.join(' '),/8%.*6%.*5s/);
  assert.match(summary.join(' '),/2%.*15s/);
  assert.match(summary.join(' '),/tank/);
  assert.deepEqual(result,before);
  assert.equal(document.unfilledPositions,7);
  assert.equal(document.build.fingerprint,BUILD.fingerprint);
  assert.equal(document.sources.forgeEN,FORGE_REVISION);
  assert.deepEqual(JSON.parse(JSON.stringify(document)),document);
});

test('Aquila needs a complete reviewed wing and Guardian’s Heart checks both wearer and lead position',()=>{
  const explain=input=>tacticalPlan(fixture(input),opts).summary.join(' ');
  const offensive=explain({wing:19140,lead:'lyc-80110',guard:'guam'});
  assert.match(offensive,/offensive/);
  assert.doesNotMatch(offensive,/8%/);
  assert.match(offensive,/4%/);
  assert.match(explain({guard:null}),/barrier inactive/i);
  const result=fixture();
  result.models.find(m=>m.sourceId==='60701').slots[2].selected=undefined;
  const description=tacticalPlan(result,opts).summary.join(' ');
  assert.match(description,/Aquila.*unknown/);
  assert.doesNotMatch(description,/8%/);
  assert.equal(tacticalPlan(fixture({carrier:'unicorn-retrofit'}),opts).document.fleets[1].asw,1);
});

test('only projected timing inputs enter a deterministic local plan, no stock, saved bytes or account IDs',()=>{
  const result=fixture({owned:true});
  const hood=result.models.find(m=>m.sourceId==='20403');
  hood.progression={timingReload:141,id:'private-copy',affinity:150};
  result.models.find(m=>m.sourceId==='10205').progression={radar:true};
  result.models.find(m=>m.sourceId==='11802').progression={timingReload:88};
  hood.position='private-note';
  hood.slots[0].saved='private-saved';
  result.skipped.push('private-skipped');
  const options={...opts,owned:true,timing:{...timing,note:'private-extra'}};
  const report=tacticalPlan(result,options);
  const json=JSON.stringify(report.document);
  assert.equal(json,JSON.stringify(tacticalPlan(result,options).document));
  assert.doesNotMatch(json,/private|affinity|quantity|stock/);
  assert.deepEqual(report.document.timing.personal,{'20403':{timingReload:141},'10205':{radar:true}});
  assert.equal(report.document.timing.feedback,true);
  assert.equal(report.document.timing.queued,true);
  assert.deepEqual(report.document.timing.lanes.map(l=>l.group),['20403']);
  assert.deepEqual(report.document.timing.possibleScans[0],[20,30]);
  assert.ok(report.document.timing.hoodWindows.length);
  assert.equal(report.document.skipped,1);
  assert.equal(tacticalPlan(result,{...options,timing:{...timing,account:false}}).document.timing.personal,undefined);
  assert.equal(tacticalPlan(result,{...options,timing:{...timing,from:180}}).document.timing,null);
  assert.equal(tacticalPlan(fixture(),{...opts,timing}).document.timing.account,false);
});

test('the local trace uses the recalculated picks, separating a preload from its activation and possible scan windows',()=>{
  const result=fixture(),options={...opts,timing:{...timing,from:0}};
  const row=result.models.find(m=>m.sourceId==='60701').slots[1];
  const {picks}=replacement(result.rows,result.stock,row,row.alternative);
  const firstStrike=report=>report.document.timing.lanes.find(l=>l.group==='60701').activations[0];
  assert.ok(firstStrike(tacticalPlan(result,options)).ready>20);
  assert.deepEqual(firstStrike(tacticalPlan(result,{...options,picks})),{ready:0,at:0.5,inPossibleScan:false});
  const reference={...options,timing:{...options.timing,feedback:false,queued:false},picks};
  assert.deepEqual(firstStrike(tacticalPlan(result,reference)),{ready:0,at:0,inPossibleScan:false});
  assert.equal(tacticalPlan(result,{...options,timing:{...timing,queued:false}}).document.timing,null);
});

test('a swap recomputes support conditions and exports only the revised allocation with per-position gaps',()=>{
  const result=fixture(),plan=createWorkspace('campaign');
  plan.fleets.mob['main-1']='private-unresolved';
  const row=result.models.find(m=>m.sourceId==='60701').slots[1];
  const {picks,limited}=replacement(result.rows,result.stock,row,row.alternative);
  const report=tacticalPlan(result,{...opts,picks,limited,plan});
  assert.equal(report.document.baseline,false);
  assert.equal(report.document.fleets[0].gaps[0].reason,'skipped');
  assert.equal(report.document.fleets[0].gaps[1].reason,'vacant');
  assert.doesNotMatch(JSON.stringify(report.document),/private/);
  assert.equal(report.document.fleets[1].ships[1].gear[1],'19140');
  assert.equal(report.document.fleets[1].aquila,undefined);
  assert.match(report.summary.join(' '),/offensive/);
  assert.equal(row.selected.sourceId,'17340');
  assert.deepEqual(tacticalPlan(result,opts).document.fleets[1].aquila,{heal:0.08,shield:0.06,seconds:5});
  picks.set({},row.alternative);
  assert.equal(tacticalPlan(result,{...opts,picks}),null);
});

test('conditional survival examples use only known intrinsic HP in the same fleet and stay out of the export',()=>{
  const result=fixture({owned:true});
  const lead=result.models.find(m=>m.sourceId==='11802');
  lead.progression={status:'calculated',stats:{health:3767}};
  const options={...opts,owned:true};
  const {summary,document}=tacticalPlan(result,options);
  assert.match(summary.join(' '),/3767 HP.*heal 301 and shield 226.*barrier 75/);
  assert.doesNotMatch(JSON.stringify(document),/3767|stats|health/);
  lead.progression.status='unknown';
  assert.doesNotMatch(tacticalPlan(result,options).summary.join(' '),/3767/);
  lead.progression.status='calculated';
  for(const slot of lead.slots)slot.fleet='mob';
  assert.doesNotMatch(tacticalPlan(result,options).summary.join(' '),/3767/);
});

test('source conflicts suppress Aquila coverage and inventory overcommit blocks export',()=>{
  const result=fixture({owned:true}),options={...opts,owned:true};
  const wing=result.models.find(m=>m.sourceId==='60701').slots;
  wing[0].selected.name='mismatch';
  const report=tacticalPlan(result,{...options,timing:{...timing,account:false}});
  assert.match(report.summary.join(' '),/healing is unknown/);
  assert.match(report.summary.join(' '),/name mismatch/);
  assert.deepEqual(report.document.timing.lanes.map(l=>l.group),['20403']);
  result.stock.set('17340',1);
  assert.equal(tacticalPlan(result,options),null);
});

test('four surface fleets stay distinct and invalid inputs cannot export arbitrary fields',()=>{
  const result=fixture({mode:'opsi'});
  const options={...opts,modeId:'opsi',scenario:'en-opsi-43002',timing};
  const report=tacticalPlan(result,options);
  assert.equal(report.document.fleets.length,4);
  assert.equal(report.document.unfilledPositions,19);
  assert.equal(report.document.timing,null);
  assert.equal(report.document.bossArmor,'heavy');
  for(const input of [null,{error:'private'},{models:[]},{...result,models:[...result.models,result.models[0]]}])
    assert.equal(tacticalPlan(input,options),null);
  assert.equal(tacticalPlan(result,opts),null);
  assert.equal(tacticalPlan(result,{...options,scenario:'private'}),null);
  result.models[0].slots[0].selected={...gear(14340),sourceId:'private'};
  assert.equal(tacticalPlan(result,options),null);
});

function additionalGear(){
  const feed=Object.fromEntries(Object.entries(TACTICIAN_GEAR).map(([id,rule])=>[id,{
    name:rule.name,type:rule.type,equip_limit:rule.limit,ship_type_forbidden:rule.forbidden
  }]));
  return mergeEquipmentCatalog(EQUIPMENT,normalizeEquipment(feed)).filter(i=>TACTICIAN_GEAR[i.sourceId]);
}

test('expanded rules require consistent EN identity, type, limits and every hull exclusion',()=>{
  const gear=additionalGear();
  assert.equal(gear.length,381);
  assert.ok(gear.every(g=>gearRule(g.sourceId,g)));
  const rammer=gear.find(g=>g.sourceId==='1640');
  assert.ok(gearRule('1640',rammer).forbidden.includes(7));
  for(const change of [{sourceId:'1700'},{name:'fake'},{id:'fake'},{typeCode:8},{equipLimit:123},
    {forbiddenHullIds:null},{forbiddenHullIds:[]},{ambiguous:true}])
    assert.equal(gearRule('1640',{...rammer,...change}),null);
  for(const id of ['500','43140','96000','__proto__'])assert.equal(gearRule(id,{...rammer,sourceId:id}),null);
});

test('four OpSi surface fleets allocate 120 legal slots and lose one when a shared auxiliary is short',()=>{
  const modeId='opsi',scenario='sectors',owned=true,armor='heavy';
  const ships=SHIPS.filter(s=>gameShipSlots(s.sourceId));
  const {plan}=suggestFleet({modeId,scenario,ships,workspace:createWorkspace(modeId)});
  const gear=additionalGear().filter(g=>[11000,7000,13000,14000,5000,6000,17000,18000,19000,13180,1700,1900,1920].includes(+g.sourceId));
  const data={schemaVersion:1,revision:0,ships:{},equipment:{}};
  for(const {sourceId:id} of ships)data.ships[id]={copies:[{id:'copy-'+id,...(supportsRetrofit(id)?{retrofit:true}:{})}]};
  for(const {sourceId:id} of gear)data.equipment[id]={quantity:24};
  assert.ok(validAccount(data));
  const input={modeId,scenario,owned,armor,plan,snapshot:{data},identities:catalogIdentities(ships,gear)};
  for(const spare of [24,23]){
    data.equipment['1700'].quantity=spare;
    const result=planGear(input);
    assert.equal(result.limited,false);
    assert.deepEqual([result.total,result.filled],[120,96+spare]);
    const {document}=tacticalPlan(result,input);
    assert.equal(document.limited,result.limited);
    const ships=document.fleets.flatMap(f=>f.ships);
    assert.equal(new Set(ships.map(s=>s.group)).size,24);
    assert.equal(document.unfilledSlots,24-spare);
    for(const ship of ships)assert.equal(ship.gear.filter(id=>TACTICIAN_GEAR[id]?.limit===1900).length,1);
    const used=ships.flatMap(s=>s.gear);
    for(const id of new Set(used))if(id)assert.ok(used.filter(x=>x===id).length<=data.equipment[id].quantity);
  }
});
