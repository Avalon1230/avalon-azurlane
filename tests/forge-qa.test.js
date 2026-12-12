import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SHIPS} from '../src/catalog.js';
import {liveShip} from '../src/live-content.js';
import {mergeShipCatalog} from '../src/remote.js';
import {detailedShipRecord,resolveSkinArtwork} from '../src/ship-profiles.js';
import {shipImageSources} from '../src/media.js';
import {portraitTreatment} from '../src/research-ships.js';
import {gameShipSlots} from '../src/game-slot-manifest.js';
import {buildShipLoadout,validateManualChoice} from '../src/loadout-intelligence.js';
import {FORGE_GEAR,FORGE_MATERIALS,FORGE_MATERIAL_SOURCES} from '../src/forge-data.js';
import {renderMaterialSources,renderForgeDossier} from '../src/forge-view.js';
import {renderEquipmentAcquisition} from '../src/equipment-acquisition.js';

const ship=liveShip('970115');
test('December client ship survives absent and stale feeds under its own ID, alongside regular Le Terrible',()=>{
  const regular={id:'lyc-80107',sourceId:'80107',name:'Le Terrible',hull:'DD',nation:'Vichya Dominion'};
  const stale={...ship.index,nation:'Unclassified',rarity:'Unknown'};
  for(const feed of [[regular],[regular,stale,stale]]){
    const merged=mergeShipCatalog(SHIPS,feed);
    assert.equal(merged.filter(s=>s.id==='lyc-80107').length,1);
    const rows=merged.filter(s=>s.id==='lyc-970115');
    assert.equal(rows.length,1);
    assert.deepEqual([rows[0].name,rows[0].hull,rows[0].nation,rows[0].rarity],['Le Terrible META','DD','META','Super Rare']);
    assert.equal(portraitTreatment(rows[0]),'meta-super-rare');
  }
  assert.equal(shipImageSources(ship.index).primary,ship.portrait);
  assert.deepEqual(ship.artwork.map(s=>[s.id,s.shipId,s.paintingKey]),[['9701150','970115','kebu_alter']]);
  assert.equal(resolveSkinArtwork(ship.artwork[0]).primary,ship.artwork[0].images.wiki);
  const data=detailedShipRecord(null,ship.sourceId);
  assert.equal(data.stats.levelBase.health,380);
  assert.equal(data.stats.level125,undefined);
  const slots=buildShipLoadout({ship:ship.index,data}).slots;
  assert.equal(slots.length,6);
  assert.deepEqual(slots.slice(0,5).map(s=>s.typeCodes),[[1],[5],[6],[10,14],[10,14]]);
  assert.deepEqual(slots.slice(0,3).map(s=>[s.maxMounts,s.preload,s.maxEfficiency]),[[1,0,1.6],[2,1,1.25],[1,0,1.2]]);
  const ledger=JSON.parse(readFileSync(new URL('../data/events/catalog.json',import.meta.url)));
  const event=ledger.events.find(e=>e.id===data.eventId);
  const linked=event.content.filter(c=>c.shipId===ship.sourceId);
  assert.deepEqual(linked.flatMap(c=>c.occurrenceIds).sort(),event.occurrences.map(o=>o.id).sort());
  assert.deepEqual(linked.flatMap(c=>c.regions).sort(),['CN','EN','JP']);
});

test('exact slot types preserve Kongou’s exceptional secondary gun while hull and limit-group conflicts fail',()=>{
  const item=(id,typeCode,category,forbiddenHullIds=[],equipLimit=0)=>({
    id:'fer-'+id,source:'fernando',sourceId:String(id),name:String(id),typeCode,category,forbiddenHullIds,equipLimit
  });
  const gun=item(7040,2,'Light Cruiser Gun',FORGE_GEAR[7040].forbidden);
  const kongou=gameShipSlots('30401');
  assert.deepEqual(FORGE_GEAR[7040].mainMount,[2]);
  assert.deepEqual(FORGE_GEAR[7040].secondaryMount,[5]);
  assert.equal(kongou.hullId,4);
  const model=buildShipLoadout({ship:{sourceId:'30401',hull:'BC'},data:{id:'30401'},gameFacts:kongou,equipment:[gun],overrides:{1:gun.id}});
  assert.equal(validateManualChoice(model,1,gun.id),true);
  assert.equal(model.slots[1].manual,true);
  assert.equal(validateManualChoice(model,0,gun.id),false);
  const wikiFacts={sourceId:'30401',slots:[{type:'BB Guns'},{type:'DD Guns'},{type:'AA Guns'}]};
  const refreshed=buildShipLoadout({ship:{sourceId:'30401',hull:'BC'},data:{id:'30401'},wikiFacts,equipment:[gun],overrides:{1:gun.id}});
  assert.deepEqual(refreshed.slots[1].typeCodes,[1,2]);
  assert.equal(refreshed.slots[1].manual,true);
  const restricted=item(11260,1,'Destroyer Gun',FORGE_GEAR[11260].forbidden);
  const gear=[restricted,item(760,10,'Auxiliary',[],760),item(780,10,'Auxiliary',[],760)];
  const destroyer=buildShipLoadout({ship:ship.index,data:ship.detail,equipment:gear,overrides:{3:'fer-760'}});
  assert.equal(validateManualChoice(destroyer,0,restricted.id),false);
  assert.equal(validateManualChoice(destroyer,3,'fer-780'),true);
  assert.equal(validateManualChoice(destroyer,4,'fer-780'),false);
  assert.equal(destroyer.slots[3].selected.id,'fer-760');
  assert.match(renderForgeDossier({source:'fernando',sourceId:'7040'}),/Main mount display classes/);
});

test('Gear Lab sources survive a missing or failed drop snapshot without claiming extra locations',()=>{
  for(const sourceId of ['31320','48060','85840','85860','85880','90640','90660']){
    for(const source of ['fernando','forge-client'])for(const status of ['idle','loading','ready','error']){
      const body=renderEquipmentAcquisition({source,sourceId},{status,index:new Map()});
      assert.match(body,/Gear Lab.*Craft from.*href="#\/equipment\//s);
      assert.doesNotMatch(body,/no confirmed location/);
      if(status==='error')assert.match(body,/equipment-acquisition-retry/);
    }
  }
  assert.doesNotMatch(renderEquipmentAcquisition({source:'editorial',sourceId:'31320'}),/EN client recipe/);
});

test('material sources separate exact selections and report conversion from unverified random outcomes',()=>{
  assert.deepEqual(Object.keys(FORGE_MATERIAL_SOURCES),Object.keys(FORGE_MATERIALS));
  assert.match(renderMaterialSources([18106]),/T3 Custom Gear Lab Material Pack/);
  assert.match(renderMaterialSources([18106]),/specific material is unverified/);
  assert.match(renderMaterialSources([18118]),/Gibraltar.*UR Gear Design Plans/);
  assert.match(renderMaterialSources([18127]),/8 × T2 Ordnance Testing Report/);
  assert.match(renderMaterialSources([99999]),/Acquisition route awaiting verification/);
});
