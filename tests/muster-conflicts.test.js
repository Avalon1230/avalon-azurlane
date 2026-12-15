import test from 'node:test';
import assert from 'node:assert/strict';
import {MODES,SHIPS} from '../src/catalog.js';
import {normalizeShips,mergeShipCatalog} from '../src/remote.js';
import {SHIP_MAP,refreshShipIndex,createWorkspace,normalizeWorkspace,assignShip,compatible,findFirstVacancy,countAssigned} from '../src/domain.js';
import {readPlans,updatePlan,assignmentIssues} from '../src/fleet-plans.js';
import {catalogIdentities,resolvedId} from '../src/account.js';
import {confirmedRoster,suggestFleet} from '../src/fleet-suggest.js';
import {renderSuggestedFleet} from '../src/fleet-suggest-view.js';

const filler=Array.from({length:100},(_,i)=>({id:String(800000+i),name:'Ship '+i,hullType:'Destroyer'}));
const ca={id:'40303',name:'Prinz Eugen',hullType:'Heavy Cruiser'};
const bb={id:'40303',name:'Conflicting BB',hullType:'Battleship'};
const id='lyc-40303', modeId='campaign';
function sync(rows){
  const ships=mergeShipCatalog(SHIPS,normalizeShips([...filler,...rows]));
  refreshShipIndex(ships);
  return ships;
}
function confirmed(ships,workspace,account){
  const index=catalogIdentities(ships,[]).ships;
  return confirmedRoster(ships,workspace,account,ship=>resolvedId(index,ship));
}

for(const pair of [[ca,bb],[bb,ca]]){
  test('QA-MUSTER-04 · '+pair[0].hullType+' first cannot authorize a new assignment or quick-add',t=>{
    t.after(()=>refreshShipIndex(SHIPS));
    sync(pair);
    const ship=SHIP_MAP.get(id), empty=createWorkspace(modeId);
    assert.equal(ship.ambiguous,true);
    assert.equal(findFirstVacancy(empty,ship),null);
    for(const kind of ['main','vanguard']){
      assert.equal(compatible(ship,kind),false);
      assert.throws(()=>assignShip(empty,'mob',kind+'-1',id),/identity conflict/i);
    }
    sync([ca]);
    assert.deepEqual(findFirstVacancy(empty,SHIP_MAP.get(id)),{fleetId:'mob',slotId:'vanguard-1'});
    assert.equal(assignShip(empty,'mob','vanguard-1',id).fleets.mob['vanguard-1'],id);
  });

  test('QA-MUSTER-04 · '+pair[0].hullType+' first preserves the unassessed lock through edits, suggestions and recovery',t=>{
    t.after(()=>refreshShipIndex(SHIPS));
    sync([ca]);
    const plan=assignShip(createWorkspace(modeId),'mob','vanguard-1',id);
    let raw=JSON.stringify({campaign:plan});
    const read=()=>raw, write=value=>{raw=value;};
    const ships=sync(pair);
    const initial=readPlans(read);
    const issues=assignmentIssues(initial.workspaces.campaign);
    assert.equal(issues.length,1);
    const [issue]=issues;
    assert.equal(issue.id,id);
    assert.equal(issue.label,'Identity conflict');
    assert.equal(issue.conflict,true);
    const edited=assignShip(initial.workspaces.campaign,'mob','main-1','musashi');
    assert.deepEqual(normalizeWorkspace(edited,modeId),edited);
    updatePlan(initial,edited,read,write);
    const reloaded=readPlans(read), workspace=reloaded.workspaces.campaign;
    assert.equal(countAssigned(workspace),2);
    assert.deepEqual(assignmentIssues(workspace),[issue]);
    for(const replacement of [null,'guam']){
      const repaired=assignShip(workspace,'mob','vanguard-1',replacement);
      assert.equal(repaired.fleets.mob['vanguard-1'],replacement);
      assert.deepEqual(assignmentIssues(repaired),[]);
    }
    const duplicate=structuredClone(workspace);
    duplicate.fleets.boss['vanguard-1']=id;
    assert.throws(()=>suggestFleet({modeId,ships,workspace:duplicate}),/duplicate/i);
    const account={data:{ships:{40303:{copies:[{id:'a'}]},11802:{copies:[{id:'b'}]}}}};
    const pool=confirmed(ships,workspace,account);
    assert.deepEqual(pool.ids,['guam']);
    assert.match(pool.warnings.find(row=>row.id===id).reason,/identity conflict/i);
    for(const options of [{},{ownedOnly:true,ownedIds:[id,'guam']},{confirmed:pool}]){
      const preview=suggestFleet({modeId,ships,workspace,...options});
      const lock=preview.locked.find(row=>row.shipId===id);
      assert.equal(lock.unresolved,true);
      assert.equal(lock.hull,undefined);
      assert.equal(lock.sourceId,undefined);
      assert.equal(preview.plan.fleets.mob['vanguard-1'],id);
      assert.ok(preview.changes.length>0);
      assert.ok(preview.changes.every(row=>row.shipId!==id));
      const html=renderSuggestedFleet({mode:{id:modeId},ships,workspace,options,confirmed:options.confirmed,preview});
      assert.match(html,/identity conflict/i);
      assert.doesNotMatch(html,/Prinz Eugen|Conflicting BB/);
    }
    const recovered=sync([ca]);
    assert.deepEqual(assignmentIssues(workspace),[]);
    assert.ok(!confirmed(recovered,workspace,account).warnings.some(row=>row.id===id));
    const preview=suggestFleet({modeId,ships:recovered,workspace});
    assert.equal(preview.locked.find(row=>row.shipId===id).name,ca.name);
    assert.deepEqual(readPlans(read).workspaces.campaign,edited);
  });
}

test('QA-MUSTER-04 · a conflicted curated alias cannot use its checked or reported ownership until resolution',t=>{
  t.after(()=>refreshShipIndex(SHIPS));
  const noshiro={id:'30221',name:'Noshiro',hullType:'Light Cruiser'};
  const workspace=createWorkspace(modeId),account={data:{ships:{30221:{copies:[{id:'owned'}]}}}};
  const ships=sync([noshiro,{...bb,id:noshiro.id}]);
  const checked={ownedOnly:true,ownedIds:['noshiro']};
  assert.deepEqual(confirmed(ships,workspace,account).ids,[]);
  assert.deepEqual(suggestFleet({modeId,ships,workspace,...checked}).changes,[]);
  workspace.fleets.mob['vanguard-1']='noshiro';
  const preview=suggestFleet({modeId,ships,workspace,...checked});
  assert.equal(preview.locked[0].unresolved,true);
  assert.deepEqual(preview.sourceIds,[]);
  const recovered=sync([noshiro]);
  assert.deepEqual(confirmed(recovered,workspace,account).ids,['noshiro']);
  assert.deepEqual(suggestFleet({modeId,ships:recovered,workspace,...checked}).sourceIds,['regal']);
});

test('QA-MUSTER-04 · duplicate application IDs and GroupIDs reserve the same lock in all modes',()=>{
  const pick=SHIPS.find(ship=>ship.id==='musashi');
  const collisions=[{...pick,id:'other-alias'},{...pick,sourceId:'40303',hull:'CA'}];
  for(const {id:modeId,fleetTypes:[fleet]} of MODES){
    const workspace=assignShip(createWorkspace(modeId),fleet,'main-1',pick.id);
    for(const other of collisions){
      const preview=ships=>suggestFleet({modeId,workspace,ships});
      const first=preview([other,...SHIPS]);
      assert.deepEqual(first,preview([...SHIPS,other]));
      assert.equal(first.locked[0].identityConflict,true);
      assert.equal(first.plan.fleets[fleet]['main-1'],pick.id);
    }
  }
});
