// Read and hash only. The engine and dungeon scripts are never executed.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {basename,join} from 'node:path';
import {luaRecord} from './lua-data.mjs';
import {FORGE_REVISION} from '../src/forge-data.js';
import {COMBAT_DATA} from '../src/combat-data.js';
import {CLOCK,STAGE,reloadAtTen,timingStage} from '../src/combat-timing.js';

const pin=JSON.parse(await readFile(new URL('../docs/reconciliation/timing-sources.json',import.meta.url)));
assert.equal(pin.revision,FORGE_REVISION);
assert.equal(pin.region,'EN');
const tables={};
for(const [path,hash] of Object.entries(pin.files)){
  const file=basename(path);
  let bytes;
  if(process.env.TIMING_SOURCE_DIR)bytes=await readFile(join(process.env.TIMING_SOURCE_DIR,file));
  else{
    const response=await fetch('https://raw.githubusercontent.com/AzurLaneTools/AzurLaneLuaScripts/'+pin.revision+'/EN/'+path,{signal:AbortSignal.timeout(90000)});
    assert(response.ok,path+' HTTP '+response.status);
    bytes=Buffer.from(await response.arrayBuffer());
  }
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,path);
  tables[basename(file,'.lua')]=bytes.toString('utf8');
}
const row=(key,id)=>luaRecord(tables[key],key,id);
const has=(key,...tokens)=>{
  const source=tables[key].replace(/\s+/g,' ');
  for(const token of tokens)assert(source.includes(token),key+' missing '+token);
};
const boss=timingStage(STAGE).stage.bosses[0];
const expedition=row('expedition_data_template',boss.id);
assert.deepEqual([expedition.dungeon_id,expedition.level,expedition.time_limit],[305400,boss.level,120]);
has('305400','timeCount = '+CLOCK,'waveIndex = 104','monsterTemplateID = 305400','bossData = {');
const target=row('enemy_data_statistics',305400);
assert.equal(target.base,90242);
const base=row('enemy_data_statistics',target.base);
assert.deepEqual([base.name,target.armor_type??base.armor_type],['Hiryuu',2]);
for(const [id,skill] of [[102284,13400],[204034,10290],[205034,10320],[607014,14380]]){
  assert(row('ship_data_template',id).buff_list.includes(skill));
  if(id!==102284)assert.deepEqual(row('ship_data_statistics',id).preload_count,[0,0,0]);
}
assert.deepEqual(row('transform_data_template',3311).ship_id,[[102054,102284]]);
for(const [id,value] of Object.entries(reloadAtTen)){
  const plus=row('weapon_property',Number(id)+10);
  assert.deepEqual([plus.base,plus.reload_max],[Number(id),value]);
  const item=COMBAT_DATA.equipment[id];
  assert.equal(item.weapon.reload[10],value);
  if(item.type===4)assert.equal(plus.initial_over_heat??row('weapon_property',id).initial_over_heat,1);
}
has('battleweaponunit','initial_over_heat == 1 then slot0:AddCDTimer(slot0:GetReloadTime())');
has('skill_data_template','name = "Radar Scan Plus"','16s after the beginning of combat','increasing the DMG they take by $2 for 10s');
has('buff_13400','maxWeaponNumber = 0','skill_id = 13400','minWeaponNumber = 1','skill_id = 13405','"SG"');
has('skill_13400','buff_id = 13401');
has('skill_13405','buff_id = 13406');
has('buff_13406','time = 16','"onRemove"','buff_id = 13407','buff_id = 13401');
has('buff_13401','"onUpdate"','time = 20','buff_id = 13402');
has('battlebuffaddbuff','_nextEffectTime <= slot3.timeStamp','slot4 + slot0._time');
for(const key of ['buff_13402','buff_13407'])has(key,'rant = 6000','skill_id = 13401','"onAttach"');
has('skill_13401','TargetAllHarm','buff_id = 13403');
has('buff_13403','number = 0.4, attr = "injureRatio"','time = 10');
has('buff_10290','onChargeWeaponFire','rant = 7000','time = 12','skill_id = 10291');
has('battlebuffcastskill','_nextEffectTime = slot4 + slot0._time','return slot1 < slot0._nextEffectTime','slot0:enterCoolDown(slot4)');
has('skill_10291','TargetPlayerMainFleet','buff_id = 10292');
has('buff_10292','time = 8','number = 4000, attr = "loadSpeed"');
has('buff_14380','onStartGame','skill_id = 14382, index = { 2 }, type = { 9 }');
has('skill_14382','BattleSkillInstantCoolDown','AirAssist','buff_id = 14383');
has('buff_14383','BattleBuffAddReloadRequirement','number = -0.1, type = "airAssist"');
console.log('PASS EN 3-4 clock, armor, seven reloads and Helena, Hood, Aquila chains · '+Object.keys(pin.files).length+' hashed client files');
