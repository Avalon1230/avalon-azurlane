import test from 'node:test';
import assert from 'node:assert/strict';
import {compareFeed,classifyAsset,coverageRegressions,reconcileOwnership,repeatedSkinRows,galleryQueue,gallerySummary,confirmedArchives} from '../scripts/reconcile-catalog.mjs';

const expected={ids:['11111','22222'],hull:{Destroyer:['11111','22222']},rarity:{Elite:['11111','22222']}};
const ship=id=>({id,name:'Same name',hullType:'Destroyer',rarity:'Elite'});

test('feed drift retains distinct same-name identities and reports duplicate, removed, added and changed GroupIDs',()=>{
  const newFeed=[{...ship('22222'),rarity:'Rare'},ship('33333'),ship('33333'),ship(null)];
  assert.deepEqual(compareFeed(newFeed,expected),{invalid:1,duplicates:['33333'],added:['33333'],removed:['11111'],changed:['22222']});
  assert.deepEqual(compareFeed([ship('22222'),ship('11111')],expected),{invalid:0,duplicates:[],added:[],removed:[],changed:[]});
  assert.throws(()=>compareFeed([],expected),/unavailable/);
});

test('only the complete matched host inventory establishes presence or absence of a declared image',()=>{
  const path='https://raw.githubusercontent.com/Fernando2603/AzurLane/main/images/skin/702130/painting.png';
  assert.equal(classifyAsset(path,{}),'source-unavailable');
  assert.equal(classifyAsset(null,{}),'unmapped');
  assert.equal(classifyAsset(path,{painting:new Set()}),'broken-at-pin');
  assert.equal(classifyAsset(path,{painting:new Set(['702130'])}),'listed');
  assert.equal(classifyAsset(path.replace('painting.png','painting_n.png'),{painting:new Set(['702130']),painting_n:new Set()}),'broken-at-pin');
  assert.equal(classifyAsset(path.replace('/main/','/'+('a'.repeat(40))+'/'),{painting:new Set(['702130'])}),'unverified-source');
  assert.equal(classifyAsset('https://azurlane.netojuu.com/images/external.png',{}),'unverified-source');
});

test('coverage rejects a lost group even when total gaps improve or stay constant',()=>{
  const previous={unmatched:{slots:['11111','22222'],gallery:['33333']}};
  assert.deepEqual(coverageRegressions({unmatched:{slots:['33333'],gallery:['33333']}},previous),{slots:['33333'],gallery:[]});
});

test('skin ownership requires a directed group relationship and the exact corroborated origin and skin class',()=>{
  const source={'40501':['405013','405018','405010','405012','405011']};
  const sharing={shareFrom:{40505:['40501']},skinClasses:{
    405013:['40501',0],405018:['40501',1],405010:['40501',-1],405012:['11111',0]
  }};
  const galleries=new Map([
    ['40501',new Set(source['40501'])],['40505',new Set(source['40501'])],['99999',new Set(['405013','123450'])]
  ]);
  const audit=reconcileOwnership(source,galleries,sharing);
  assert.deepEqual(audit.permittedSharing.map(row=>[row.gallery,row.skin,row.condition]),[
    ['40505','405013','common'],['40505','405018','oath']
  ]);
  assert.equal(audit.multipleGallerySkinIds.length,5);
  assert.equal(audit.nonOwnerLinks,6);
  assert.deepEqual(audit.unresolved.map(row=>row.reason),[
    'skin class outside reviewed sharing rules','client and catalog owners differ','no verified client skin class',
    'group pair absent from sharing table','missing or ambiguous source owner'
  ]);
  const duplicateRows=repeatedSkinRows('index','40501',['405013','405018','405013','405013']);
  assert.deepEqual(duplicateRows,[{collection:'index',group:'40501',skin:'405013',extraRows:2}]);
  const gallery={ownership:audit,duplicateRows,unverifiedAssets:[],missingSkinIds:[]};
  assert.match(gallerySummary(gallery),/5 distinct skin IDs.*6 gallery links.*2 links match.*5 ownership mappings remain unresolved.*2 repeated GroupID/s);
  assert.match(galleryQueue(gallery).join('\n'),/Unresolved skin ownership.*40505\/405010/);
  assert.match(galleryQueue(gallery).join('\n'),/Duplicate skin rows.*index:40501\/405013/);
});

test('archive denominator requires a regional release observation by the catalog review instant',()=>{
  const known={kind:'war-archives',region:'EN',releaseState:'released',start:{kind:'exact',value:'2026-12-03T07:00:00Z'}};
  const rows=[{...known,releaseConfirmedAt:'2026-12-03T16:00:00Z'},
    {...known,releaseConfirmedAt:'2026-12-05T01:00:00Z'},{...known,releaseState:'announced'},
    {...known,region:'JP',releaseConfirmedAt:'2026-12-03T16:00:00Z'}];
  assert.equal(confirmedArchives(rows,Date.parse('2026-12-04T01:00:00Z'),'EN'),1);
});
