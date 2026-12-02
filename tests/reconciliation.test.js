import test from 'node:test';
import assert from 'node:assert/strict';
import {compareFeed,classifyAsset,coverageRegressions} from '../scripts/reconcile-catalog.mjs';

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
