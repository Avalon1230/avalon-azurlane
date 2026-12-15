import test from 'node:test';
import assert from 'node:assert/strict';
import {MODES, SHIPS} from '../src/catalog.js';
import {assignShip, createWorkspace, countAssigned, findFirstVacancy, slotsForFleet, SHIP_MAP} from '../src/domain.js';
import {readPlans, updatePlan, assignmentIssues, planConflict} from '../src/fleet-plans.js';
import {suggestFleet} from '../src/fleet-suggest.js';

const storage = initial => {
  let raw = JSON.stringify(initial);
  const read = () => raw;
  const write = value => { raw = value; };
  return {load:()=>readPlans(read), save:(snapshot,plan)=>updatePlan(snapshot,plan,read,write), read};
};

for (const {id:modeId, fleetTypes} of MODES) {
  test(`MUSTER · ${modeId} reserves unknown slots through unrelated edits, suggestions, reload and recovery`, () => {
    const plan = createWorkspace(modeId);
    const restored = new Map(SHIP_MAP);
    for (const fleet of fleetTypes) {
      const {id,kind} = slotsForFleet(fleet)[0];
      const shipId = 'absent-'+fleet;
      plan.fleets[fleet][id] = shipId;
      restored.set(shipId,{id:shipId,hull:{main:'BB',carrier:'CV',sub:'SS'}[kind]});
    }
    const other = modeId==='campaign'?'opsi':'campaign';
    const untouched = {modeId:other, fleets:{sub:{'sub-1':'old-sub'}}};
    const db = storage({[modeId]:plan,[other]:untouched});
    const original = db.load();
    const workspace = original.workspaces[modeId];
    assert.deepEqual(workspace,plan);
    assert.equal(countAssigned(workspace),fleetTypes.length);
    assert.equal(assignmentIssues(workspace).length,fleetTypes.length);
    assert.deepEqual(assignmentIssues(workspace,restored),[]);
    const {fleetId,slotId} = findFirstVacancy(workspace,SHIP_MAP.get('musashi'));
    assert.equal(slotId,'main-2');
    const edit = assignShip(workspace,fleetId,slotId,'musashi');
    db.save(original,edit);
    const reloaded = db.load();
    assert.deepEqual(reloaded.workspaces[modeId],edit);
    const out = suggestFleet({modeId,ships:SHIPS,workspace:edit});
    assert.equal(out.locked.filter(row=>row.unresolved).length,fleetTypes.length);
    assert.ok(out.changes.length>0);
    db.save(reloaded,out.plan);
    const applied = db.load();
    for (const fleet of fleetTypes) {
      const slot = slotsForFleet(fleet)[0].id;
      assert.equal(applied.workspaces[modeId].fleets[fleet][slot],plan.fleets[fleet][slot]);
    }
    assert.deepEqual(assignmentIssues(applied.workspaces[modeId],restored),[]);
    db.save(applied,createWorkspace(modeId));
    assert.deepEqual(db.load().workspaces[modeId],createWorkspace(modeId));
    assert.deepEqual(JSON.parse(db.read())[other],untouched);
  });
}

test('MUSTER · only explicit clear or replacement removes a reserved ship',()=>{
  const plan = createWorkspace('campaign');
  plan.fleets.mob['vanguard-1']='lyc-40303';
  const restored = new Map(SHIP_MAP).set('lyc-40303',{id:'lyc-40303',hull:'CA'});
  for (const replacement of ['guam',null]) {
    const db = storage({campaign:plan});
    db.save(db.load(),assignShip(plan,'mob','vanguard-1',replacement));
    const after = db.load().workspaces.campaign;
    assert.equal(after.fleets.mob['vanguard-1'],replacement);
    assert.deepEqual(assignmentIssues(after,restored),[]);
  }
});

test('MUSTER · invalid hulls and duplicate assignments stay visible, reserved and repairable',()=>{
  const plan = createWorkspace('campaign');
  plan.fleets.mob['vanguard-1']='musashi';
  plan.fleets.mob['main-1']='missing';
  plan.fleets.boss['main-1']='missing';
  const db = storage({campaign:plan});
  const {campaign} = db.load().workspaces;
  assert.deepEqual(assignmentIssues(campaign).map(row=>row.label),['Duplicate · Unresolved','Wrong hull','Duplicate · Unresolved']);
  assert.throws(()=>suggestFleet({modeId:'campaign',ships:SHIPS,workspace:campaign}),/assignments invalid/);
  const edit = assignShip(campaign,'mob','vanguard-1','guam');
  const saved = db.save(db.load(),edit);
  assert.equal(assignmentIssues(saved.workspaces.campaign).length,2);
  assert.throws(()=>suggestFleet({modeId:'campaign',ships:SHIPS,workspace:edit}),/assignments invalid/);
  db.save(saved,assignShip(edit,'boss','main-1',null));
  assert.deepEqual(assignmentIssues(db.load().workspaces.campaign).map(row=>row.label),['Unresolved']);
});

test('MUSTER · malformed or unreadable plans never authorize a write, including reset',()=>{
  const plan = createWorkspace('campaign');
  plan.fleets.mob['main-1']='musashi';
  const invalid = (fleets,modeId='campaign')=>JSON.stringify({campaign:{modeId,fleets}});
  for (const raw of ['', '{', 'null', 'false', '[]', '{"future":{}}', '{"__proto__":{}}',
    invalid({},'meta'),invalid(null),invalid({mob:[]}),invalid({unknown:{}}),invalid({mob:{other:'musashi'}}),
    ...[{},[],true,42,'',' ','<x>','a'.repeat(97)].map(value=>invalid({mob:{'main-1':value}})),
    undefined]){
    const read=()=>{ if (raw===undefined) throw Error('blocked'); return raw; };
    const initial=readPlans(read);
    assert.match(initial.warning,/temporary/);
    let writes=0;
    const draft=updatePlan(initial,plan,read,()=>writes++);
    assert.deepEqual(draft.workspaces.campaign,plan);
    updatePlan(draft,createWorkspace('campaign'),read,()=>writes++);
    assert.equal(writes,0);
  }
  const partial = readPlans(()=>JSON.stringify({campaign:plan,opsi:[]}));
  assert.deepEqual(partial.workspaces.campaign,plan);
  assert.match(partial.warning,/protected/);
});

test('MUSTER · readback catches stale previews and resets, quota failure keeps a temporary plan',()=>{
  const db=storage({});
  const stale=db.load();
  const changed=assignShip(createWorkspace('campaign'),'mob','main-1','musashi');
  db.save(db.load(),changed);
  const conflict=db.save(stale,createWorkspace('campaign'));
  assert.equal(conflict.warning,planConflict);
  assert.deepEqual(db.load().workspaces.campaign,changed);
  const storageFull=updatePlan(readPlans(()=>null),changed,()=>null,()=>{throw Error('quota');});
  assert.equal(storageFull.raw,null);
  assert.match(storageFull.warning,/temporary/);
  assert.deepEqual(storageFull.workspaces.campaign,changed);
});
