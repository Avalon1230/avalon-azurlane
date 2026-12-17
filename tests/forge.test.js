import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {FORGE_RECIPES,FORGE_GEAR,FORGE_MATERIALS,FORGE_AUGMENTS} from '../src/forge-data.js';
import {FORGE_WEAPONS} from '../src/forge-weapon-data.js';
import {craftingPaths,pathCost,recipesFrom,recipesTo,recipeTargets,reportedStats} from '../src/forge.js';
import {renderRecipe,renderForgeDossier,renderGearLevel} from '../src/forge-view.js';
import {augmentRecord} from '../src/augment-manifest.js';
import {augmentIconUrl} from '../src/augment-assets.js';
import {possibleEquipmentHulls} from '../src/catalog-filters.js';
import {loadoutDisplaySlots} from '../src/loadout-intelligence.js';
import {gameShipSlots} from '../src/game-slot-manifest.js';
import {occurrenceStatus} from '../src/events.js';

const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const inventory=read('../docs/reconciliation/inventory.json');
const events=read('../data/events/catalog.json');
const digest=ids=>createHash('sha256').update(ids.sort().join('\n')).digest('hex');

test('all EN Gear Lab recipes link catalog gear and positive named inputs through acyclic paths',()=>{
  assert.equal(FORGE_RECIPES.length,289);
  assert.equal(new Set(FORGE_RECIPES.map(step=>step.id)).size,289);
  assert.equal(recipeTargets.length,278);
  assert.equal(Object.keys(FORGE_GEAR).length,330);
  assert.equal(Object.keys(FORGE_MATERIALS).length,27);
  const catalog=new Set(inventory.equipment.ids);
  for(const step of FORGE_RECIPES){
    assert(catalog.has(String(step.from))&&catalog.has(String(step.to)));
    assert(FORGE_GEAR[step.from]&&FORGE_GEAR[step.to]);
    assert(Number.isSafeInteger(step.coins)&&step.coins>0);
    assert.equal(new Set(step.materials.map(([id])=>id)).size,step.materials.length);
    for(const [id,n] of step.materials)assert(FORGE_MATERIALS[id]&&Number.isSafeInteger(n)&&n>0);
    assert(recipesFrom(step.from).includes(step));
  }
  for(const target of recipeTargets){
    const paths=craftingPaths(target);
    assert(paths.length>0);
    for(const path of paths){
      assert.equal(path.at(-1).to,target);
      const chain=[path[0].from,...path.map(step=>step.to)];
      assert.equal(new Set(chain).size,chain.length);
      assert.equal(recipesTo(chain[0]).length,0);
      for(const [i,step] of path.entries())assert.equal(chain[i],step.from);
    }
  }
});

test('direct and cumulative bills keep alternative recipes and equipment IDs separate',()=>{
  assert.deepEqual(recipesTo(11240),[{id:11240,from:11160,to:11240,coins:1500,materials:[[18117,3],[18112,15],[18109,15]]}]);
  assert.deepEqual(pathCost(craftingPaths(11240)[0]),{coins:2450,materials:{18101:12,18102:42,18107:9,18108:33,18109:15,18110:9,18111:33,18112:15,18117:3}});
  assert.deepEqual(craftingPaths(15240).map(p=>[p[0].from,pathCost(p).coins]),[[5240,2000],[5140,4500],[5040,4950]]);
  assert.equal(recipesTo(15220)[1].id,15221);
  assert.equal(FORGE_GEAR[15221],undefined);
  assert.match(renderRecipe(15240),/href="#\/equipment\/15220"/);
  assert.doesNotMatch(renderRecipe(15240),/#\/equipment\/15221/);
  assert.equal(renderRecipe('orb-of-the-black-sun'),'');
});

test('enhancement values, armor and firing data follow each verified source level',()=>{
  assert.equal(Object.keys(FORGE_WEAPONS).length,176);
  for(const [id,w] of Object.entries(FORGE_WEAPONS)){
    assert(FORGE_GEAR[id]);
    assert.equal(w.armor.length,3);
    assert(w.armor.every(n=>Number.isFinite(n)&&n>=0));
    assert(Number.isSafeInteger(w.projectiles)&&w.projectiles>0);
    assert(w.reload.every(n=>Number.isFinite(n)&&n>0));
    assert.equal(w.damage.length,w.reload.length);
    assert.equal(w.coefficient.length,w.reload.length);
  }
  const item={source:'forge-client',sourceId:'11240'};
  assert.deepEqual(FORGE_WEAPONS[11240].armor,[1.2,.6,.6]);
  assert.match(renderGearLevel(item,0),/Damage per projectile<\/dt><dd>4<\/dd>/);
  assert.match(renderGearLevel(item,10),/Damage per projectile<\/dt><dd>15<\/dd>/);
  assert.match(renderGearLevel(item,13),/130%/);
  assert.match(renderGearLevel(item,14),/await verification/);
  assert.deepEqual(reportedStats({cannon:20,damage:'15 x 4',reload:Infinity,other:9}),{cannon:20,damage:'15 x 4'});
  assert.deepEqual([FORGE_WEAPONS[15240].armor,FORGE_WEAPONS[15240].projectiles],[[.8,1,1.3],5]);
  assert.equal(renderForgeDossier({source:'cosmetic',sourceId:'11240'}),'');
});

test('regular mounts and exclusive modules match the ship and preserve historical saved identifiers',()=>{
  const limited=FORGE_GEAR[11260];
  assert.deepEqual(possibleEquipmentHulls({typeCode:1,forbiddenHullIds:limited.forbidden}),['BC','BB','BM']);
  assert.deepEqual(limited.mainMount,[]);
  assert.deepEqual(limited.secondaryMount,[4,5,13]);
  for(const [id,collection] of [['10156',749],['10157',750],['10158',753]]){
    const ship=gameShipSlots(id);assert.equal(ship.shipId,collection);
    assert.deepEqual(ship.slots.map(s=>s.types),[[1],[5],[6],[10,14],[10,14]]);
    assert.deepEqual(ship.slots.map(s=>s.maxMounts),[1,2,1,null,null]);
    assert.equal(loadoutDisplaySlots({sourceId:id,hull:'DD'}).length,6);
  }
  for(const [owner,client] of Object.entries(FORGE_AUGMENTS)){
    const legacy='aug-announced-'+owner,module=augmentRecord(legacy);
    assert.equal(augmentRecord('aug-'+client.id).id,legacy);
    assert.equal(module.shipGroupId,owner);
    assert.equal(module.originalSkillId,client.oldSkill);
    assert.notEqual(module.originalSkillId,module.upgradedSkillId);
    assert(augmentIconUrl(module).endsWith('/Augment_'+client.icon+'.png'));
    assert.equal(augmentIconUrl({...module,shipGroupId:'30702'}),null);
  }
});

test('CODEX identities survive the December update and each region uses its own release observation',()=>{
  const additions=['call-to-arms-black-sun','prelude-of-the-entombed','cn-homecoming-gifts-december-2026','cn-winter-gift-cruise-2026','cn-winter-outfit-sale-2026'];
  // The December 16 intake appends identities after all 97 FORGE entries.
  const baseline=events.events.slice(0,97);
  const occurrences=baseline.flatMap(e=>e.occurrences);
  assert.equal(digest(baseline.map(e=>e.id).filter(id=>!additions.includes(id))),'64fd0aa7fcf43b2f3b10dff28915c41a867ec1f91dc098b106e3bd01f9ded68d');
  assert.equal(digest(occurrences.map(o=>o.id).filter(id=>!id.endsWith('-20261210'))),'df9fe9e5a1f14ffea2e4fff105e570cc6d8f5689eab96be744589cd2e516c85d');
  const reviewed=occurrences.filter(o=>o.start?.date==='2026-12-10'&&o.sourceIds.includes(o.region.toLowerCase()+'-update-20261210'));
  assert.equal(reviewed.length,15);
  for(const o of reviewed){
    const key=o.region==='CN'?'cn-hotfix-20261210':o.region.toLowerCase()+'-completion-20261210';
    assert(o.sourceIds.includes(key)&&events.sources[key].type==='official');
    assert.equal(o.start.kind,'maintenance');
    const time=Date.parse(o.releaseConfirmedAt);
    assert.equal(occurrenceStatus(o,time-1),'pending');
    assert.equal(occurrenceStatus(o,time),'ongoing');
  }
});
