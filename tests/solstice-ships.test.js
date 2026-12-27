import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SHIPS,EQUIPMENT} from '../src/catalog.js';
import {liveShip} from '../src/live-content.js';
import {detailedShipRecord,renderShipProfile} from '../src/ship-profiles.js';
import {mergeShipCatalog} from '../src/remote.js';
import {gameShipSlots} from '../src/game-slot-manifest.js';
import {buildShipLoadout} from '../src/loadout-intelligence.js';
import {assignShip,createWorkspace} from '../src/domain.js';
import {catalogIdentities,supportsRetrofit,personalCopy} from '../src/account.js';
import {accountPanel} from '../src/account-view.js';
import {portraitTreatment,researchShip} from '../src/research-ships.js';

// GroupID, EN name, collection, hull, HP at base / 100 / 120 / 125, displayed skills.
const roster=[
  ['80504','Normandie',769,'BB',[1510,8228,9094,9310],[153160,153170,153180]],
  ['80110','Le Fantasque',770,'DD',[338,1893,2097,2148],[153200,153220,153230,30772]],
  ['80205','Georges Leygues',771,'CL',[601,3366,3729,3820],[153110,153120,30762]],
  ['90115','Cassard',772,'DD',[301,1686,1868,1914],[153140,153150,28032]],
  ['90116','Chevalier Paul',773,'DD',[301,1686,1868,1914],[153240,153250,28032]],
  ['970511','Clemenceau META',30069,'BB',[1334,7503,8036,8169],[802480,802490,802500,802512]]
];
function profile(id){
  const {index:ship,wiki,artwork}=liveShip(id);
  const data=detailedShipRecord(null,id);
  const loadoutModel=buildShipLoadout({ship,data,wikiFacts:wiki,equipment:EQUIPMENT});
  const html=renderShipProfile({ship,data,loadoutModel,artworkSkins:artwork,status:'failed'});
  return {ship,data,html,slots:loadoutModel.slots};
}

test('SOLSTICE profiles retain the exact event ships offline and when a later feed overlaps',()=>{
  const catalog=JSON.parse(readFileSync(new URL('../data/events/catalog.json',import.meta.url)));
  const event=catalog.events.find(e=>e.id==='to-you-my-hero');
  const feed=roster.map(([sourceId])=>({id:'lyc-'+sourceId,sourceId,name:'Unreviewed',rarity:'Unknown'}));
  feed.push({id:'lyc-90502',sourceId:'90502',name:'Clemenceau'});
  const merged=mergeShipCatalog(SHIPS,feed);
  const identities=catalogIdentities(merged,[]);
  for(const [id,name,collection,hull,hp,skills] of roster){
    const {ship,data,html}=profile(id);
    assert.deepEqual([ship.id,ship.hull,data.names.en,liveShip(id).collectionId],['lyc-'+id,hull,name,collection]);
    assert.equal(merged.filter(s=>s.sourceId===id).length,1);
    assert.equal(identities.ships.get(id).name,name);
    assert.match(accountPanel('ships',ship,identities,{data:{ships:{}}}),/Not acquired/);
    assert.deepEqual(['Base','100','120','125'].map(n=>data.stats['level'+n].health),hp);
    assert.deepEqual(data.skills.map(s=>s.id),skills);
    assert.match(html,/#\/events\/to-you-my-hero/);
    const links=event.content.filter(c=>c.shipId===id);
    assert.deepEqual(links.flatMap(c=>c.occurrenceIds).sort(),event.occurrences.map(o=>o.id).sort());
    assert.doesNotMatch(html,/undefined|NaN/);
  }
  assert.equal(identities.ships.get('90502').name,'Clemenceau');
  assert.equal(portraitTreatment('970511'),'meta-super-rare');
  assert.equal(liveShip('900816'),null);
  assert(!identities.ships.has('900816'));
  assert.match(profile('80110').html,/200 vouchers.*300.*temporary guest/);
  assert.match(profile('970511').html,/8,000.*0\.5% construction.*Drop rates are unverified/);
});

test('SOLSTICE Fleet Lab positions use the recorded hull and keep duplicate assignments blocked',()=>{
  for(const [id,,,hull] of roster){
    const shipId='lyc-'+id,main=hull==='BB';
    const slot=main?'main-1':'vanguard-1',wrong=main?'vanguard-1':'main-1';
    const workspace=createWorkspace('events');
    const assigned=assignShip(workspace,'mob',slot,shipId);
    assert.equal(assigned.fleets.mob[slot],shipId);
    assert.throws(()=>assignShip(workspace,'mob',wrong,shipId),/incompatible/);
    assert.throws(()=>assignShip(assigned,'boss',slot,shipId),/already assigned/);
  }
});

test('SOLSTICE six-slot loadouts distinguish BB mounts, preloaded salvos and torpedoes',()=>{
  for(const [id,,,hull] of roster){
    const {html,slots}=profile(id);
    const bb=hull==='BB',aux=bb?[10]:[10,14];
    const weapons=bb?[[4],[1,2],[6,21]]:[[hull==='CL'?2:1],[5],[6]];
    assert.equal(slots.length,6);
    assert.equal(slots[5].kind,'augment');
    assert.deepEqual(slots.slice(0,5).map(s=>s.typeCodes),[...weapons,aux,aux]);
    assert(slots.slice(0,5).every(s=>s.verified));
    assert.deepEqual(slots.slice(0,3).map(s=>s.preload),bb?[1,0,0]:[0,1,0]);
    assert.deepEqual(slots.slice(0,3).map(s=>s.maxMounts),bb?[id==='80504'?3:2,3,1]:[1,2,1]);
    assert.match(html,bb?/Preloaded salvos: 1/:/Preloaded torpedoes: 1/);
    if(bb)assert.doesNotMatch(html,/Preloaded torpedoes/);
  }
});

test('SOLSTICE skill icons use pinned wiki aliases and retain distinct destroyer limit breaks',()=>{
  const urls=[];
  for(const [id] of [...roster,['10213']]){
    const {wiki,provenance}=liveShip(id);
    const {data,html}=profile(id);
    for(const skill of data.skills){
      const icon=wiki.skillIcons[skill.wikiIconLabel||skill.names.en];
      const url=provenance.skillIconCommit+'/images/skill/'+icon+'.png';
      assert(html.includes(url),id+' '+skill.names.en);
      urls.push(url);
    }
  }
  assert.deepEqual([urls.length,new Set(urls).size],[24,23]);
  assert.match(profile('90115').html,/Aux Gear by 30%/);
  for(const id of ['80110','90116']){
    assert.match(profile(id).html,/shots required.*halved/);
    assert.match(profile(id).html,/shot-count reduction/);
  }
});

test('St. Louis has a reference retrofit on the existing CL and keeps Saint Louis separate',()=>{
  const stale={'10213':{id:'10213',names:{en:'St. Louis'},retrofit:false,skills:[]}};
  const data=detailedShipRecord(stale,'10213');
  assert.equal(data.retrofit,true);
  assert.deepEqual([supportsRetrofit('10213'),supportsRetrofit('89901')],[true,false]);
  assert.equal(researchShip('89901').name,'Saint Louis');
  assert.equal(researchShip('10213'),null);
  assert.equal(gameShipSlots('10213').shipId,305);
  assert.equal(data.retrofitInfo.skinId,102139);
  assert.deepEqual(data.retrofitInfo.nodes.map(n=>n.id),Array.from({length:12},(_,i)=>30501+i));
  assert.deepEqual(data.retrofitInfo.nodes.slice(-2).map(n=>[n.minLevel,n.requires]),[[85,[30509,30510]],[90,[30508,30511]]]);
  assert.deepEqual(data.skills.filter(s=>s.retrofitOnly).map(s=>s.id),[153130]);
  const copy=personalCopy('existing','125');
  const {ship,slots}=profile('10213');
  const inventory=accountPanel('ships',ship,catalogIdentities(SHIPS,[]),{data:{ships:{10213:{copies:[copy]}}}});
  const html=renderShipProfile({ship,data,level:'level125Retrofit',inventory});
  assert.match(html,/Copy 1 · Lv\. 125 · Retrofit unknown/);
  assert.match(html,/Retrofit only.*Requires Tactical Learning/);
  assert.match(html,/Lv\. 125 · Retrofit/);
  assert.match(html,/60% chance.*30%/);
  assert.match(html,/AA rises by 40% and FP falls by 20%/);
  assert.deepEqual([100,120,125].map(n=>data.stats['level'+n+'Retrofit'].health),[3510,3844,3928]);
  assert.equal(data.stats.level125.health,3688);
  assert.deepEqual(data.retrofitInfo.efficiency,[1.4,0.65,1.15]);
  assert.deepEqual(slots.slice(0,3).map(s=>s.maxEfficiency),[1.35,0.65,1]);
  assert.deepEqual(copy,{id:'existing',level:125});
});
