/** Reproduce FORGE from the EN client. Only literal data tables are parsed. */
import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {luaRecord} from './lua-data.mjs';

const revision = '592a0a0cae0ed8e6b3fc41d2a22135086f029e4b';
const origin = 'https://raw.githubusercontent.com/AzurLaneTools/AzurLaneLuaScripts/'+revision+'/EN/';
const dirs = {equip_upgrade_data:'sharecfg', equip_data_statistics:'sharecfgdata', equip_data_template:'sharecfgdata',
  item_data_statistics:'sharecfgdata', spweapon_data_statistics:'sharecfgdata', skill_data_template:'sharecfg',
  ship_data_group:'sharecfg', ship_data_statistics:'sharecfgdata', ship_data_template:'sharecfgdata', ship_data_breakout:'sharecfgdata'};
const tables = {};
for (const [name, dir] of Object.entries(dirs)) {
  if (process.env.FORGE_SOURCE_DIR) tables[name] = await readFile(join(process.env.FORGE_SOURCE_DIR,name+'.lua'),'utf8');
  else {
    const response = await fetch(origin+dir+'/'+name+'.lua',{signal:AbortSignal.timeout(90000)});
    assert(response.ok, name+' returned HTTP '+response.status);
    tables[name] = await response.text();
  }
}
function record(table, id) {
  const r = luaRecord(tables[table],table,id);
  assert(r,table+' lacks ID '+id);
  return r;
}
const positive = n => Number.isSafeInteger(n) && n>0;
const ids = [...tables.equip_upgrade_data.matchAll(/pg\.base\.equip_upgrade_data\[(\d+)\] =/g)].map(m=>Number(m[1]));
assert.equal(new Set(ids).size,ids.length);
const recipes = ids.sort((a,b)=>a-b).map(id=>{
  const r = record('equip_upgrade_data',id);
  assert.equal(r.id,id);
  assert([r.target_id,r.upgrade_from,r.coin_consume].every(positive));
  assert(r.material_consume.length && r.material_consume.every(pair=>pair.length===2 && pair.every(positive)));
  assert.equal(new Set(r.material_consume.map(pair=>pair[0])).size,r.material_consume.length);
  return {id,from:r.upgrade_from,to:r.target_id,coins:r.coin_consume,materials:r.material_consume};
});
const gear = {}, materials = {};
for (const id of new Set(recipes.flatMap(r=>[r.from,r.to]))) {
  const s = record('equip_data_statistics',id), t = record('equip_data_template',id);
  assert.equal(s.id,id); assert.equal(t.id,id); assert.equal(t.type,s.type); assert.equal(t.prev,0);
  assert(s.name && Array.isArray(t.ship_type_forbidden));
  gear[id] = {name:s.name,tech:s.tech,type:s.type,nation:s.nationality,rarity:s.rarity,forbidden:t.ship_type_forbidden,limit:t.equip_limit};
  if([1,2,3,4,11].includes(s.type)){
    assert(Array.isArray(s.part_main)&&Array.isArray(s.part_sub));
    gear[id].mainMount=s.part_main;
    gear[id].secondaryMount=s.part_sub;
  }
}
for (const id of new Set(recipes.flatMap(r=>r.materials.map(([id])=>id)))) {
  const s = record('item_data_statistics',id);
  assert.equal(s.id,id); assert(s.name);
  materials[id]=s.name;
}
const augments = {};
const statNames = {cannon:'fp',hit:'hit',reload:'rld',torpedo:'trp',dodge:'eva',durability:'hp',antiaircraft:'aa'};
for (const [id,collection,owner] of [[15760,443,10324],[15780,368,30507],[15800,119,20301],[15820,204,30401],[15840,400,40807]]) {
  const item = record('spweapon_data_statistics',id);
  assert.equal(item.unique,owner); assert.equal(record('ship_data_group',collection).group_type,owner);
  assert.equal(item.level,1); assert.equal(item.rarity,4);
  let last=item;
  while (last.next) {
    const next=record('spweapon_data_statistics',last.next);
    assert.equal(next.prev,last.id); assert.equal(next.level,last.level+1);
    assert.equal(next.base,id); assert(next.level<=11);
    last=next;
  }
  assert.equal(last.level,11);
  const [[oldSkill,newSkill]] = last.skill_upgrade;
  const stats = [1,2].map(n=>{
    const key=statNames[item['attribute_'+n]]; assert(key);
    return {key,base:item['value_'+n],max:last['value_'+n],random:item['value_'+n+'_random']};
  });
  augments[owner] = {id,name:item.name,type:item.type,collection,hulls:item.usability,icon:item.icon,
    craftable:item.uncraftable===0,stats,oldSkill,newSkill,from:record('skill_data_template',oldSkill).name,to:record('skill_data_template',newSkill).name};
}
const ships={};
for (const [id,collection] of [[10156,749],[10157,750],[10158,753]]) {
  const form=id*10+4, s=record('ship_data_statistics',form), t=record('ship_data_template',form);
  assert.equal(record('ship_data_group',collection).group_type,id);
  assert.equal(t.group_type,id); assert.equal(t.type,s.type); assert.deepEqual(s.base_list,[1,2,1]);
  assert.match(record('ship_data_breakout',id*10+2).breakout_view,/Torpedo base \+1/);
  ships[id]={collection,hull:t.type,slots:Array.from({length:5},(_,i)=>{
    const types=t['equip_'+(i+1)]; assert(types.length && types.every(positive));
    return {types,maxEfficiency:s.equipment_proficiency[i]??null,maxMounts:s.base_list[i]??null};
  })};
}
const objectLines = value => '{\n'+Object.entries(value).map(([k,v])=>'  '+JSON.stringify(k)+': '+JSON.stringify(v)).join(',\n')+'\n}';
const source = '// Generated by scripts/build-forge.mjs from pinned EN client tables.\n'+
  'export const FORGE_REVISION = '+JSON.stringify(revision)+';\n'+
  'export const FORGE_GEAR = '+objectLines(gear)+';\n'+
  'export const FORGE_MATERIALS = '+objectLines(materials)+';\n'+
  'export const FORGE_RECIPES = [\n'+recipes.map(r=>'  '+JSON.stringify(r)).join(',\n')+'\n];\n'+
  'export const FORGE_AUGMENTS = '+objectLines(augments)+';\n'+
  'export const FORGE_SHIPS = '+objectLines(ships)+';\n';
const target = new URL('../src/forge-data.js',import.meta.url);
if (process.argv.includes('--check')) assert.equal(await readFile(target,'utf8'),source,'Stored FORGE extract differs from the EN client');
else await writeFile(target,source);
console.log('PASS pinned EN client',revision,recipes.length,'recipes,',Object.keys(gear).length,'gear,',Object.keys(materials).length,'materials, 5 exclusive augments and 3 ship manifests');
