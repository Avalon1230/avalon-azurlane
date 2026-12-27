import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EQUIPMENT,SHIPS} from '../src/catalog.js';
import {liveShip} from '../src/live-content.js';
import {catalogIdentities,ownership} from '../src/account.js';
import {mergeEquipmentCatalog} from '../src/remote.js';
import {EQUIPMENT_IDS} from '../src/account-identities.js';
import {guardiansHeart as heart} from '../src/solstice-equipment.js';
import {renderEquipmentAcquisition} from '../src/equipment-acquisition.js';
import {renderForgeDossier,renderGearLevel} from '../src/forge-view.js';
import {buildShipLoadout,validateManualChoice} from '../src/loadout-intelligence.js';
import {artworkSkinsForShip} from '../src/artwork-catalog.js';
import {mergeArtworkSkins} from '../src/artwork-merge.js';
import {resolveSkinArtwork,renderShipProfile} from '../src/ship-profiles.js';
import {reviewedEventArtwork} from '../src/event-artwork.js';
import {shipImageSources} from '../src/media.js';

const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const ledger=read('docs/reconciliation/solstice-sources.json');
const compact=read('data/ship-artwork.json');
const base='https://raw.githubusercontent.com/Fernando2603/AzurLane/'+ledger.artworkCommit+'/';
test('the 22 skin additions resolve to 16 unique appearances, excluding six non-collection groups',()=>{
  const appearances=ledger.skins.filter(s=>s.kind!=='outsideCollection');
  assert.deepEqual(appearances.map(s=>s.id),[102139,107104,206074,801100,801101,801102,802023,802050,802051,805040,805041,901150,901151,901160,901161,9705110]);
  assert.deepEqual(ledger.skins.filter(s=>s.kind==='outsideCollection').map(s=>s.id),[900566,900567,900568,900569,900570,900571]);
  const expected=new Set();
  for(const {group,id,kind} of ledger.skins){
    const gallery=mergeArtworkSkins(group,artworkSkinsForShip(compact,group),liveShip(group)?.artwork,reviewedEventArtwork[group]);
    if(kind==='outsideCollection'){
      assert(!gallery.length&&!catalogIdentities(SHIPS,[]).ships.has(String(group)));
      continue;
    }
    const matches=gallery.filter(s=>s.id===String(id));
    assert.equal(matches.length,1);
    const [skin]=matches;
    assert.equal(skin.shipId,String(group));
    const path='images/skin/'+id+'/';
    assert.equal(resolveSkinArtwork(skin).primary,base+path+'painting.png');
    if(kind==='original'){
      const portrait=shipImageSources({sourceId:String(group)});
      assert.equal(portrait.primary,base+path+'shipyard.png');
      assert.equal(portrait.fallback,skin.images.painting);
      expected.add(path+'shipyard.png');
    }
    for(const url of Object.values(skin.images))expected.add(url.slice(base.length));
    if(!liveShip(group)){
      const fallback=renderShipProfile({status:'failed',artworkSkins:[skin]});
      assert(fallback.includes(skin.images.painting));
    }
  }
  assert.equal(expected.size,27);
  assert.deepEqual([...expected].sort(),Object.keys(ledger.assets).filter(p=>p.startsWith('images/skin/')).sort());
});

test('Guardian’s Heart keeps one exact base binding across feed arrival, an outage and a conflicting feed',()=>{
  const later={...heart,id:'different',source:'fernando',name:'Changed',typeCode:1};
  for(const feed of [[],[later]]){
    const merged=mergeEquipmentCatalog(EQUIPMENT,feed);
    assert.deepEqual(merged.filter(item=>item.sourceId==='91420'),[heart]);
    const bound=catalogIdentities([],merged).equipment;
    assert.equal(bound.get('91420').id,'fer-91420');
    assert.equal(ownership('equipment',undefined),'unknown');
    assert.deepEqual(EQUIPMENT_IDS.filter(n=>n>=91420&&n<=91433),[91420]);
  }
  const conflict=mergeEquipmentCatalog(EQUIPMENT,[{...later,ambiguous:true}]);
  assert(!catalogIdentities([],conflict).equipment.has('91420'));
});

test('the clue reward keeps its own acquisition and precise enhancement values without inventing a recipe',()=>{
  const acquisition=renderEquipmentAcquisition(heart,{status:'error'});
  assert.match(acquisition,/events\/fantasque-clue-hunt/);
  assert.match(acquisition,/January 6.*23:59.*January 7 maintenance/);
  assert.match(acquisition,/only on Le Fantasque/);
  assert.doesNotMatch(acquisition,/May 2|craft|drop rate/i);
  assert.match(renderForgeDossier(heart),/EN client enhancement data/);
  assert.equal(heart.enhancementRows.length,14);
  assert.match(renderGearLevel(heart,0),/250/);
  assert.match(renderGearLevel(heart,10),/550/);
  assert.deepEqual(heart.stats,{durability:640,anti_siren:3});
  assert.match(renderGearLevel(heart,14),/await verification/);
  for(const id of ['80110','80504']){
    const {index:ship,detail:data}=liveShip(id);
    const model=buildShipLoadout({ship,data,equipment:EQUIPMENT,overrides:{3:heart.id}});
    assert.equal(model.slots[3].selected.id,heart.id);
    assert(model.slots[3].manual&&validateManualChoice(model,3,heart.id));
    assert(!validateManualChoice(model,0,heart.id));
  }
});
test('ODYSSEY · eight winter shop skins have one gallery entry each, including all Series 9 groups',()=>{
  const hashes=read('docs/reconciliation/odyssey-images.json');
  const ids=[299061,399081,499111,899051,1299011,102332,805034,107104];
  const verified=new Set();
  for(const id of ids){
    const group=String(Math.floor(id/10));
    const gallery=mergeArtworkSkins(group,artworkSkinsForShip(compact,group),liveShip(group)?.artwork,reviewedEventArtwork[group]);
    const matches=gallery.filter(s=>s.id===String(id));
    assert.equal(matches.length,1);
    const [skin]=matches;
    assert.equal(skin.shipId,group);
    assert.equal(resolveSkinArtwork(skin).primary,skin.images.painting);
    if(id===107104){
      assert.match(skin.acquisition,/Winter Outfit Shop/);
      continue;
    }
    for(const url of Object.values(skin.images).filter(Boolean)){
      assert.match(hashes[url],/^[a-f0-9]{64}$/);
      verified.add(url);
    }
  }
  assert.equal(verified.size,8);
});
