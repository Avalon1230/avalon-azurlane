/** Extract only single-weapon gun and torpedo patterns from pinned EN client data. */
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {luaTable} from './lua-data.mjs';
import {FORGE_GEAR,FORGE_REVISION} from '../src/forge-data.js';

const tables=new Map();
for(const name of ['equip_data_statistics','equip_data_template','weapon_property','bullet_template','barrage_template']){
  const url='https://raw.githubusercontent.com/AzurLaneTools/AzurLaneLuaScripts/'+FORGE_REVISION+'/EN/sharecfgdata/'+name+'.lua';
  let text;
  if(process.env.FORGE_SOURCE_DIR)text=await readFile(join(process.env.FORGE_SOURCE_DIR,name+'.lua'),'utf8');
  else{
    const response=await fetch(url,{signal:AbortSignal.timeout(90000)});
    assert(response.ok,name+' returned '+response.status);
    text=await response.text();
  }
  const index=new Map();
  const pattern=new RegExp('(?:pg\\.base\\.|pg\\.)'+name+'\\[(\\d+)\\]\\s*=\\s*\\{','g');
  for(const match of text.matchAll(pattern))index.set(Number(match[1]),match.index+match[0].length-1);
  assert(index.size,name+' has no data');
  tables.set(name,{text,index,cache:new Map()});
}

function record(table,id){
  const {text,index,cache}=tables.get(table);
  const position=index.get(id);
  if(position===undefined)return null;
  if(!cache.has(id)){
    try{cache.set(id,luaTable(text,position).value);}
    catch(error){
      // Mixed array/map special effects are outside the supported projectile model.
      if(table!=='bullet_template'||error.message!=='Mixed table')throw error;
      cache.set(id,null);
    }
  }
  return cache.get(id);
}
function resolved(table,id,visited=new Set()){
  const row=record(table,id);
  if(!row||row.id!==id||visited.has(id))return null;
  if(!row.base)return row;
  visited.add(id);
  const base=resolved(table,row.base,visited);
  return base?{...base,...row}:null;
}
const one=ids=>Array.isArray(ids)&&ids.length===1;
const nonnegative=n=>Number.isFinite(n)&&n>=0;

function profileFor(id){
  const gear=resolved('equip_data_statistics',id);
  if(![1,2,3,4,5,11,13].includes(gear?.type)||!one(gear.weapon_id))return null;
  const base=resolved('weapon_property',gear.weapon_id[0]);
  if(!one(base?.bullet_ID)||!one(base?.barrage_ID))return null;
  const bullet=resolved('bullet_template',base.bullet_ID[0]);
  const pattern=resolved('barrage_template',base.barrage_ID[0]);
  if(bullet?.damage_type?.length!==3||!bullet.damage_type.every(nonnegative)||
    pattern?.trans_ID!==-1||![pattern.primal_repeat,pattern.senior_repeat].every(n=>Number.isInteger(n)&&n>=0)||
    ![base.min_range,base.range,base.angle].every(nonnegative))return null;
  const profile={weaponId:base.id,bulletId:bullet.id,barrageId:pattern.id,armor:bullet.damage_type,
    projectiles:(pattern.primal_repeat+1)*(pattern.senior_repeat+1),range:[base.min_range,base.range],angle:base.angle,
    reload:[],damage:[],coefficient:[]};
  let step=record('equip_data_template',id);
  while(step){
    const level=profile.damage.length;
    if(level>15||step.level!==level+1)return null;
    const item=resolved('equip_data_statistics',step.id);
    if(!one(item?.weapon_id))return null;
    const weapon=resolved('weapon_property',item.weapon_id[0]);
    if(!one(weapon?.bullet_ID)||weapon.bullet_ID[0]!==bullet.id||!one(weapon.barrage_ID)||
      weapon.barrage_ID[0]!==pattern.id||weapon.range!==base.range||weapon.min_range!==base.min_range||
      weapon.angle!==base.angle||![weapon.damage,weapon.corrected,weapon.reload_max].every(n=>Number.isFinite(n)&&n>0))return null;
    profile.damage.push(weapon.damage);
    profile.coefficient.push(weapon.corrected);
    profile.reload.push(weapon.reload_max);
    if(!step.next)return profile;
    const next=record('equip_data_template',step.next);
    if(next?.prev!==step.id)return null;
    step=next;
  }
  return null;
}
const profiles={};
for(const id of Object.keys(FORGE_GEAR)){
  const profile=profileFor(Number(id));
  if(profile)profiles[id]=profile;
}
assert.equal(Object.keys(profiles).length,176);
const lines=Object.entries(profiles).map(([id,p])=>'  '+JSON.stringify(id)+': '+JSON.stringify(p));
const content='// Generated from pinned EN client weapon, bullet and barrage tables.\nexport const FORGE_WEAPONS = {\n'+lines.join(',\n')+'\n};\n';
const target=new URL('../src/forge-weapon-data.js',import.meta.url);
if(process.argv.includes('--check'))assert.equal(await readFile(target,'utf8'),content,'Stored firing profiles differ from pinned tables');
else if(process.argv.includes('--export')){
  const {gzipSync}=await import('node:zlib');
  const encoded=gzipSync(content).toString('base64');
  for(let i=0;i<encoded.length;i+=3000)console.log('AVALON-PINNED-FIRING '+encoded.slice(i,i+3000));
}else await writeFile(target,content);
console.log('PASS verified '+lines.length+' EN gun and torpedo firing profiles');
