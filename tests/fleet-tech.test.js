import test from 'node:test';
import assert from 'node:assert/strict';
import {techProgress,techSummary,fleetTechnology,techProfile} from '../src/fleet-tech.js';
import {TECH_SHIPS,TECH_UPGRADES} from '../src/fleet-tech-data.js';
import {SHIP_GROUPS} from '../src/account-identities.js';
import {RESEARCH_PROGRESSION_DATA} from '../src/research-progression-data.js';

const catalog=new Map([['10117',{name:'Laffey'}],['20603',{name:'Unicorn (Retrofit)'}],['29901',{name:'Neptune'}]]);
const report=(copies,acquisition)=>({ships:{10117:{copies}},acquisition:{10117:acquisition}});

test('EN Fleet Technology uses exact groups, never inferred point ratios',()=>{
  assert.equal(Object.keys(TECH_SHIPS).length,776);
  for(const id of Object.keys(TECH_SHIPS))assert.ok(SHIP_GROUPS.includes(Number(id)));
  assert.equal(techProgress('10000',{ships:{}}),null);
  assert.deepEqual(TECH_SHIPS[20603],[2,9,19,14,[[6],'ASW',1],[[6,7],'RLD',1]]);
  assert.equal(Object.values(TECH_UPGRADES).flat().length,36);
  assert.deepEqual(TECH_UPGRADES[1][0].slice(0,3),[300,1000,1800]);
  assert.deepEqual(TECH_UPGRADES[4][8].slice(0,3),[4050,22500,129600]);
});

test('archives and ownership count once and retirement retains only documented evidence',()=>{
  const data=report([{level:119,breaks:3},{level:125},{level:120,breaks:3}],true);
  const before=structuredClone(data);
  const {points,bonuses}=techSummary(data,catalog);
  assert.deepEqual(points,{1:36});
  for(const id of [1,20,21])assert.deepEqual(bonuses[id],{HP:1,FP:1});
  assert.deepEqual(data,before);
  assert.equal(techProgress('10117',report([],true)).points,8);
  assert.equal(techProgress('10117',report([],false)).points,0);
  assert.equal(techProgress('10117',report([{}],false)).conflict,true);
  assert.equal(techSummary(data,new Map()).unresolved,1);
  assert.deepEqual(techSummary(data,new Map([['10117',{ambiguous:true}]])).points,{});
});

test('research uses the final development breakout and never a reference default',()=>{
  for(const [id,row] of Object.entries(RESEARCH_PROGRESSION_DATA.records)){
    assert.equal(row.development[29].effect_breakout,Number(id)*10+4);
    assert.equal(techProgress(id,{ships:{[id]:{copies:[{}]}}}).maxBreak,false);
  }
  const research=dev=>techProgress('29901',{ships:{29901:{copies:[{dev,level:120}]}}});
  assert.equal(research(29).points,38);
  assert.equal(research(30).points,68);
});

test('rank targets, training priorities and profile links use safe names and separate hull sets',()=>{
  const data=report([{level:119},{level:118}],true);
  data.ships[20603]={copies:[{level:117}]};
  const reportHtml=fleetTechnology(data,new Map([...catalog,['10117',{name:'<script>'}]]));
  assert.match(reportHtml,/292 pts below rank 1/);
  assert.match(reportHtml,/&lt;script&gt;/);
  assert.doesNotMatch(reportHtml,/<script>/);
  assert.ok(reportHtml.indexOf('#/ships/10117')<reportHtml.indexOf('#/ships/20603'));
  assert.equal(techSummary(data,catalog).bonuses[7],undefined);
  const profile=techProfile('20603',data);
  assert.match(profile,/CVL \+1 ASW · Counted/);
  assert.match(profile,/CVL \/ CV \+1 RLD · Unconfirmed/);
  data.ships[20603].copies[0].level=120;
  assert.equal(techSummary(data,catalog).bonuses[7].RLD,1);
});
