import test from 'node:test';
import assert from 'node:assert/strict';
import {SHIPS} from '../src/catalog.js';
import {liveShip} from '../src/live-content.js';
import {mergeShipCatalog} from '../src/remote.js';
import {filterShipBrowseRows} from '../src/ship-factions.js';
import {shipImageSources} from '../src/media.js';
import {detailedShipRecord,resolveSkinArtwork} from '../src/ship-profiles.js';
import {loadoutDisplaySlots} from '../src/loadout-intelligence.js';
import {portraitTreatment} from '../src/research-ships.js';

const records=[
  ['70213','Molotov','Northern Parliament','CL','Super Rare',['702130','702131']],
  ['70510','Sinop','Northern Parliament','BB','Super Rare',['705100','705101']],
  ['70511','Imperatritsa Mariya','Northern Parliament','BB','Elite',['705110','705111']],
  ['970114','Kersaint META','META','DD','Elite',['9701140']]
];

test('December records retain their saved fleet keys through offline, stale and duplicate feed states',()=>{
  const stale=records.map(([sourceId,name])=>({id:'lyc-'+sourceId,sourceId,name,nation:'Unclassified',rarity:'Unknown'}));
  const unrelated={...stale[3],id:'lyc-1234567',sourceId:'1234567'};
  const merged=mergeShipCatalog(SHIPS,[...stale,...stale,unrelated]);
  for(const [sourceId,name,nation,hull,rarity] of records){
    for(const catalog of [SHIPS,merged]){
      const rows=filterShipBrowseRows(catalog,{query:name,nation,hull,rarity});
      assert.deepEqual(rows.map(s=>s.id),['lyc-'+sourceId]);
    }
  }
  assert.equal(merged.filter(s=>s.name==='Kersaint META').length,2);
  assert.equal(portraitTreatment(unrelated),'');
  assert.equal(portraitTreatment({sourceId:'970114',rarity:'Super Rare'}),'meta-elite');
});

test('each default dock portrait and selectable outfit belongs to the exact client group',()=>{
  for(const [group,,,,,skinIds] of records){
    const ship=liveShip(group);
    assert.equal(shipImageSources(ship.index).primary.split('/').slice(-2).join('/'),skinIds[0]+'/shipyard.png');
    assert.deepEqual(ship.artwork.map(s=>s.id),skinIds);
    for(const skin of ship.artwork){
      assert.equal(skin.shipId,group);
      const art=resolveSkinArtwork(skin);
      assert.ok(art.primary);
      assert.ok([art.primary,art.fallback].some(url=>url?.endsWith('/'+skin.id+'/painting.png')));
    }
  }
});

test('mixed mounts survive profile hydration, and the Wiki and client restrictions produce six usable positions',()=>{
  for(const [id] of records){
    const ship=liveShip(id),data=detailedShipRecord(null,id);
    assert.ok(data.stats.level125.health>0);
    const slots=loadoutDisplaySlots(data,ship.wiki,undefined,ship.index);
    assert.equal(slots.length,6);
    assert.ok(slots.slice(0,5).every(s=>!s.provisional));
    if(ship.index.hull==='BB'){
      assert.equal(slots[0].maxMounts,3);
      assert.deepEqual(slots[1].typeCodes,[1,2]);
      assert.deepEqual(slots[2].typeCodes,[6,21]);
    }
  }
  // The feed currently labels both reward ships as limited construction.
  for(const id of ['70511','970114']){
    const upstream={id,names:{en:'Stale'},construction:{availableIn:{limited:true}}};
    const detail=detailedShipRecord({[id]:upstream},id);
    assert.equal(detail.construction,null);
    assert.equal(detail.names.en,liveShip(id).index.name);
  }
  const cruise=detailedShipRecord(null,'970114');
  assert.match(cruise.obtainedFrom.obtainedFrom,/regular rewards.*December 1, 2026 \(start hour unspecified\).*January 31, 2027 at 23:59/s);
  assert.equal(cruise.eventId,'cruise-missions-december-2026');
});
