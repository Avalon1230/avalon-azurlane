import {TACTICIAN_GEAR} from '../src/tactician-gear-data.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {allAugmentRecords,augmentRecord,AUGMENT_RECORDS,announcedAugmentForShip} from '../src/augment-manifest.js';
import {augmentIconKey,augmentIconUrl,augmentImageMarkup,AUGMENT_ICON_ALIASES,AUGMENT_ICON_COUNT} from '../src/augment-assets.js';
import {filterAugmentRecords,renderAugmentIndex} from '../src/augment-index.js';
import {renderAugmentDetails} from '../src/augment-view.js';
import {renderLoadoutPanel,renderLoadoutAlternatives} from '../src/loadout-view.js';
import {loadoutDisplaySlots} from '../src/loadout-intelligence.js';
import {renderShipProfile} from '../src/ship-profiles.js';
import {AVALON_ASSESSMENTS,validateAssessments} from '../src/assessments.js';
import {matchAssessmentCatalogItem,renderAssessmentBoard} from '../src/assessment-view.js';

const records=allAugmentRecords();
const verified=records.filter(x=>x.source==='source-augment');
const announced=records.filter(x=>x.source==='official-announcement');

test('augment IDs have 239 source-matched icon keys and precisely 12 source aliases',()=>{
  assert.equal(AUGMENT_RECORDS,239);
  assert.equal(AUGMENT_ICON_COUNT,239);
  assert.equal(verified.length,239);
  assert.equal(announced.length,5);
  assert.equal(records.filter(row=>row.source==='forge-client').length,5);
  assert.equal(records.length,251);
  assert.equal(Object.keys(AUGMENT_ICON_ALIASES).length,12);
  assert.equal(new Set(records.map(x=>x.id)).size,records.length);
  for(const row of verified){
    assert.match(row.sourceId,/^\d{4,8}$/);
    assert.match(augmentIconKey(row),/^\d{4,8}$/);
    assert.equal(augmentIconUrl(row),'https://raw.githubusercontent.com/JforPlay/data_for_toy/main/spweapon/'+augmentIconKey(row)+'.webp');
    assert.doesNotMatch(augmentIconUrl(row),/\/equips\//,'augment art must never resolve to a regular equipment image');
  }
  assert.equal(augmentIconKey(augmentRecord('1010120')),'1010100');
  assert.equal(augmentIconKey(augmentRecord('1080220')),'1080200');
  assert.equal(augmentIconKey(augmentRecord('10000')),'10000');
});
test('publisher announcements never receive invented artwork or item identity',()=>{
  for(const row of announced){
    assert.equal(augmentIconKey(row),null);
    assert.equal(augmentIconUrl(row),null);
    assert.doesNotMatch(augmentImageMarkup(row),/<img /);
  }
  const row=announcedAugmentForShip('960017');
  assert.equal(row.name,'Greatstaff of the Lodestar');
  const html=renderAugmentDetails(row);
  assert.match(html,/No verified icon or internal augment item ID/);
  assert.doesNotMatch(html,/<img /);
});
test('augments have searchable and progressively accessible first-class directory',()=>{
  const html=renderAugmentIndex({records});
  assert.match(html,/Augment Modules|Source-linked augment directory/);
  assert.equal((html.match(/data-action="augment-details"/g)||[]).length,60);
  assert.match(html,/Show more \(191 remaining\)/);
  assert.match(html,/augment-type-filter/);
  assert.match(html,/augment-rarity-filter/);
  const match=filterAugmentRecords(records,{query:'Huggy Pillow of Bravery'});
  assert.equal(match.length,1);
  assert.equal(match[0].sourceId,'10000');
  const all=renderAugmentIndex({records,limit:1000});
  assert.equal((all.match(/data-action="augment-details"/g)||[]).length,records.length);
  assert.doesNotMatch(all,/data-action="augment-load-more"/);
  const empty=renderAugmentIndex({records,query:'unlikely_zzz_ <script>alert(1)</script>'});
  assert.match(empty,/No augments match these filters/);
  assert.doesNotMatch(empty,/<script>alert/);
});
test('December modules point to their owner and source without aliasing Kaga or Kongou variants',()=>{
  for(const [id,name] of [['10324','Counselor’s Shades'],['30507','Aratama Fox Mask'],['20301','Operator’s Spectacles'],['30401','No Elegance Without Tea'],['40807','Open Ocean Hunter']]){
    const module=announcedAugmentForShip(id);
    assert.equal(module.name,name);
    assert.equal(module.id,'aug-announced-'+id);
    assert.equal(module.obtainable,null);
    assert.equal(module.craftable,true);
    assert.equal(module.source,'forge-client');
    assert.equal(module.stats.length,2);
    assert.equal(augmentRecord(module.sourceId).id,module.id);
    assert(filterAugmentRecords(records,{query:module.shipName}).some(row=>row.id===module.id));
    const slot=loadoutDisplaySlots({id}).find(slot=>slot.kind==='augment');
    assert(slot.augmentCandidates.some(row=>row.id===module.id));
    const html=renderAugmentDetails(module);
    assert(html.includes('href="#/ships/'+id+'"'));
    assert(html.includes('href="'+module.sourceUrl+'"'));
    assert.match(html,/2026-12-02/);
  }
  assert.equal(announcedAugmentForShip('30702'),null);
  assert.equal(announcedAugmentForShip('30408'),null);
  assert.match(renderAugmentDetails(announcedAugmentForShip('960017')),/2026-10-21/);
});
test('augment art appears in equipped tile, alternatives and stats drawer without regular gear aliasing',()=>{
  const row=augmentRecord('1010120');
  const slot={index:5,kind:'augment',type:'Augment',verified:true,source:'AzurLaneData',
    candidates:[row],selected:row,manual:false,explanation:'Exact ship source'};
  const model={sourceId:'10102',mode:'general',description:'Starting point',slots:[slot]};
  const tile=renderLoadoutPanel(model);
  const alternatives=renderLoadoutAlternatives(model,5);
  const dossier=renderAugmentDetails(row);
  for(const html of [tile,alternatives,dossier]){
    assert.match(html,/https:\/\/raw\.githubusercontent\.com\/JforPlay\/data_for_toy\/main\/spweapon\/1010100\.webp/);
    assert.doesNotMatch(html,/images\/equipment\/1010120/);
  }
  assert.match(dossier,/Artwork: source icon field 1010100/);
});
test('progression navigation only points to an actual panel',()=>{
  const ship={id:'lyc-10102',sourceId:'10102',name:'Ship Test',hull:'DD',rarity:'Rare'};
  const data={id:'10102',names:{en:'Ship Test'},slots:[],skills:[],stats:{}};
  const empty=renderShipProfile({ship,data});
  assert.doesNotMatch(empty,/data-section="ship-profile-progress"/);
  const present=renderShipProfile({ship,data:{...data,limitBreaks:['Stage One']}});
  assert.match(present,/data-section="ship-profile-progress"/);
  assert.match(present,/id="ship-profile-progress"/);
});
test('combat equipment assessment artwork requires pinned ID and exact expected sourced title',()=>{
  assert.deepEqual(validateAssessments(),[]);
  const la9=AVALON_ASSESSMENTS.find(x=>x.key==='la9-boss');
  assert.equal(la9.sourceId,'85600');
  const row={id:'fer-85600',source:'fernando',sourceId:'85600',name:'Prototype Carrier-Based La-9'};
  assert.equal(matchAssessmentCatalogItem(la9,[row]),row);
  assert.equal(matchAssessmentCatalogItem(la9,[{...row,name:'Unrelated image title'}]),null);
  assert.equal(matchAssessmentCatalogItem(la9,[{...row,sourceId:'85620'}]),null);
  const ta=AVALON_ASSESSMENTS.find(x=>x.key==='ta152-boss');
  assert.equal(ta.sourceId,'49080');
  assert.equal(TACTICIAN_GEAR[ta.sourceId].name,ta.name);
  const bomber={...row,id:'fer-49080',name:ta.name,sourceId:'49080'};
  assert.equal(matchAssessmentCatalogItem(ta,[bomber]),bomber);
  assert.equal(matchAssessmentCatalogItem(ta,[{...row,name:ta.name}]),null);
  assert.equal(matchAssessmentCatalogItem({...ta,sourceId:undefined},[bomber]),null);
  const board=renderAssessmentBoard({boardId:'equipment',equipment:[bomber]});
  assert.match(board,/49080 · verified ID and source title/);
});
test('new navigation, drawer handling, and search promise are wired in source',()=>{
  const app=readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
  const gearIndex=readFileSync(new URL('../src/equipment-index.js',import.meta.url),'utf8');
  assert.match(app,/id: 'augments', label: 'Augments'/);
  assert.match(app,/action==='augment-details'/);
  assert.match(app,/event\.key==='Escape' && state\.profileAugmentId/);
  assert.match(app,/event\.key==='Escape' && state\.detail\?\.kind==='augment'/);
  assert.doesNotMatch(gearIndex,/Search equipment, effects, names/);
});
