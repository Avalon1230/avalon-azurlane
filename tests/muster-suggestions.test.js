import test from 'node:test';
import assert from 'node:assert/strict';
import {SHIPS,MODES} from '../src/catalog.js';
import {createWorkspace} from '../src/domain.js';
import {SHIP_GROUPS,RETROFIT_GROUPS} from '../src/account-identities.js';
import {CURATED_SHIPS,curatedProfile,reviewedShips,confirmedRoster,suggestFleet} from '../src/fleet-suggest.js';
import {renderSuggestedFleet} from '../src/fleet-suggest-view.js';

const identify=ship=>ship.sourceId;
const variant={id:'lyc-30224',sourceId:'30224',name:'Noshiro μ',hull:'CL'};
const ships=[...SHIPS,variant];
const snapshot=records=>({data:{ships:records}});
const copies=(...entries)=>({copies:entries.map((entry,i)=>({id:'copy-'+i,...entry}))});
const match=(workspace,confirmed)=>suggestFleet({modeId:workspace.modeId,workspace,ships,confirmed,
  ownedOnly:true,ownedIds:['musashi',variant.id]});

test('each curated identity keeps its GroupID and application ID through display changes',()=>{
  const reviewed=reviewedShips(ships);
  assert.equal(CURATED_SHIPS.length,39);
  assert.equal(reviewed.length,39);
  assert.equal(new Set(reviewed.map(ship=>ship.sourceId)).size,39);
  for(const ship of reviewed){
    const role=curatedProfile(ship);
    assert.equal(role.name,ship.name);
    assert.equal(role.sourceId,ship.sourceId);
    assert(SHIP_GROUPS.includes(Number(role.sourceId)));
    assert.equal(curatedProfile({...ship,name:'Changed μ'}),role);
    assert.equal(curatedProfile({...ship,id:'other-ship'}),null);
    assert.equal(curatedProfile({...ship,sourceId:variant.sourceId}),null);
    assert.equal(curatedProfile({...ship,ambiguous:true}),null);
    assert.equal(curatedProfile({name:ship.name}),null);
    assert.deepEqual(reviewedShips([ship,{...ship,id:'another-alias'}]),[]);
    assert.deepEqual(reviewedShips([ship,{...ship,sourceId:variant.sourceId}]),[]);
  }
  assert.equal(curatedProfile(variant),null);
  assert.equal(curatedProfile({...variant,name:'Noshiro'}),null);
  assert.equal(curatedProfile(ships.find(s=>s.id==='noshiro')).sourceId,'30221');
});

test('confirmed pool keeps the checked list separate and never promotes a name collision, unknown or zero',()=>{
  const plan=createWorkspace('campaign');
  const records={'30224':copies({level:125}),'30221':copies(),'30510':copies()};
  const empty=confirmedRoster(ships,plan,snapshot(records),identify);
  assert.deepEqual(empty.ids,[]);
  assert.equal(match(plan,empty).changes.length,0);
  records['30221']=copies({level:20},{level:119});
  const confirmed=confirmedRoster(ships,plan,snapshot(records),identify);
  assert.deepEqual(confirmed.ids,['noshiro']);
  assert.deepEqual(match(plan,confirmed).changes.map(row=>row.shipId),['noshiro']);
  assert.deepEqual(confirmedRoster(ships,plan,snapshot(records),()=>null).ids,[]);
  const blocked=confirmedRoster(ships,plan,{error:'blocked'},identify);
  assert.throws(()=>match(plan,blocked),/unavailable/);
  assert.match(renderSuggestedFleet({mode:{id:'campaign'},ships,workspace:plan,confirmed:blocked}),/role="alert"/);
});

test('the four retrofit profiles require a personal report of completion on at least one copy',()=>{
  const plan=createWorkspace('campaign');
  const groups=CURATED_SHIPS.filter(row=>row.requiresRetrofit).map(row=>row.sourceId).sort();
  assert.deepEqual(groups,['10205','10208','10722','20603']);
  for(const group of groups){
    assert(RETROFIT_GROUPS.includes(Number(group)));
    const ship=ships.find(s=>s.sourceId===group);
    const records={[group]:copies({level:125},{retrofit:false})};
    const pending=confirmedRoster(ships,plan,snapshot(records),identify);
    assert.deepEqual(pending.pending,[ship.name]);
    assert.equal(match(plan,pending).changes.length,0);
    const options={ownedOnly:true,ownedIds:[ship.id]};
    const preview=suggestFleet({modeId:'campaign',workspace:plan,ships,...options});
    assert.equal(preview.changes[0].shipId,ship.id);
    const view={mode:{id:'campaign'},workspace:plan,ships,options};
    assert.match(renderSuggestedFleet({...view,preview}),/Retrofit reference form/);
    records[group].copies[1].retrofit=true;
    const confirmed=confirmedRoster(ships,plan,snapshot(records),identify);
    const reported=match(plan,confirmed);
    assert.deepEqual(reported.changes.map(row=>row.shipId),[ship.id]);
    assert.match(renderSuggestedFleet({...view,preview:reported,confirmed}),/reported as retrofitted/);
  }
});

test('locked unknown, absent, unresolved and unconfirmed retrofit rows remain visible and occupied',()=>{
  const plan=createWorkspace('opsi');
  const fleet=plan.fleets['opsi-a'];
  Object.assign(fleet,{'main-1':'musashi','main-2':'unicorn-retrofit','vanguard-1':'lyc-40303','vanguard-2':'noshiro'});
  const records={'30221':copies(),'20603':copies({}),'30224':copies({}),'10517':copies({})};
  const confirmed=confirmedRoster(ships,plan,snapshot(records),identify);
  assert.deepEqual(confirmed.warnings.map(row=>row.reason),[
    'ownership unrecorded','retrofit unconfirmed','identity unresolved','reported none'
  ]);
  const preview=match(plan,confirmed);
  assert.deepEqual(preview.changes.map(row=>row.shipId),['new-jersey']);
  for(const [slot,id] of Object.entries(fleet))if(id)assert.equal(preview.plan.fleets['opsi-a'][slot],id);
  const html=renderSuggestedFleet({mode:{id:'opsi'},workspace:plan,ships,confirmed,preview});
  assert.match(html,/Locked picks to check/);
  for(const row of confirmed.warnings)assert(html.includes(row.reason));
  assert.match(html,/lyc-40303/);
  assert.match(html,/Role requires a completed retrofit/);
  assert.doesNotMatch(html,/reported as retrofitted/);
});

test('one confirmed entry per GroupID covers every supported mode including all five OpSi fleets',()=>{
  const records=Object.fromEntries(CURATED_SHIPS.map(({sourceId,requiresRetrofit})=>
    [sourceId,copies({},requiresRetrofit?{retrofit:true}:{level:5})]));
  for(const {id} of MODES){
    const workspace=createWorkspace(id);
    const confirmed=confirmedRoster(ships,workspace,snapshot(records),identify);
    const preview=match(workspace,confirmed);
    assert.equal(confirmed.ids.length,39);
    assert.equal(preview.missing.length,0,id);
    assert.equal(new Set(preview.changes.map(row=>row.shipId)).size,preview.changes.length);
    if(id==='opsi')assert.equal(preview.changes.length,27);
  }
});
