// Read and hash only. The engine and dungeon scripts are never executed.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {basename,join} from 'node:path';
import {luaRecord,luaTable} from './lua-data.mjs';
import {FORGE_REVISION} from '../src/forge-data.js';
import {COMBAT_DATA} from '../src/combat-data.js';
import {CLOCK,STAGE,reloadAtTen,timingStage,timingRun,referenceShips} from '../src/combat-timing.js';
import {rescaleReload} from '../src/combat-reload.js';
import {skillCondition} from '../src/combat-skills.js';

const pin=JSON.parse(await readFile(new URL('../docs/reconciliation/timing-sources.json',import.meta.url)));
assert.equal(pin.revision,FORGE_REVISION);
assert.equal(pin.region,'EN');
const solstice=JSON.parse(await readFile(new URL('../docs/reconciliation/solstice-sources.json',import.meta.url)));
assert.equal(pin.solstice.revision,solstice.pins.EN.current);
assert.equal(pin.solstice.files['sharecfgdata/ship_data_statistics.lua'],solstice.files['EN/current/sharecfgdata/ship_data_statistics.lua']);
const tables={};
async function load({revision},path,hash,prefix){
  const file=prefix+basename(path);
  let bytes;
  if(process.env.TIMING_SOURCE_DIR)bytes=await readFile(join(process.env.TIMING_SOURCE_DIR,file));
  else{
    const response=await fetch('https://raw.githubusercontent.com/AzurLaneTools/AzurLaneLuaScripts/'+revision+'/EN/'+path,{signal:AbortSignal.timeout(90000)});
    assert(response.ok,path+' HTTP '+response.status);
    bytes=Buffer.from(await response.arrayBuffer());
  }
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,path);
  assert(!Object.hasOwn(tables,basename(file,'.lua')),file);
  tables[basename(file,'.lua')]=bytes.toString('utf8');
}
for(const [source,prefix] of [[pin,''],[pin.solstice,'solstice-']]){
  const queue=Object.entries(source.files);
  await Promise.all(Array.from({length:4},async()=>{
    while(queue.length)await load(source,...queue.shift(),prefix);
  }));
}
const row=(key,id)=>luaRecord(tables[key],key,id);
const has=(key,...tokens)=>{
  const source=tables[key].replace(/\s+/g,' ');
  for(const token of tokens)assert(source.includes(token),key+' missing '+token);
};
// Each numbered Lua table overrides the default effect_list at that rank.
function rankTen(key){
  const source=tables[key];
  let end=source.indexOf('{')+1,value;
  for(let rank=1;rank<=10;rank++){
    const start=source.indexOf('{',end);
    assert.match(source.slice(end,start),/^[\s,]*$/,key+' rank '+rank);
    ({value,end}=luaTable(source,start));
  }
  return value.effect_list;
}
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
  if(id!==102284){
    const stats=row('ship_data_statistics',id);
    assert.deepEqual(stats.preload_count,[0,0,0]);
    assert.deepEqual(stats.parallel_max,[1,1,1]);
    assert.deepEqual(stats.base_list,id===607014?[2,2,4]:[1,3,1]);
  }
}
assert.deepEqual(row('ship_data_template',607014).airassist_time,[25,25]);
assert.deepEqual(row('transform_data_template',3311).ship_id,[[102054,102284]]);
for(const [id,value] of Object.entries(reloadAtTen)){
  const plus=row('weapon_property',Number(id)+10);
  assert.deepEqual([plus.base,plus.reload_max],[Number(id),value]);
  const item=COMBAT_DATA.equipment[id];
  assert.equal(item.weapon.reload[10],value);
  const weapon={...row('weapon_property',id),...plus};
  assert.deepEqual([weapon.type,weapon.initial_over_heat,weapon.action_index],
    item.type===4?[23,1,'attack_main']:[10,0,'attack']);
  assert.deepEqual([weapon.queue,weapon.recover_time,weapon.auto_aftercast],[1,0.5,0]);
}
has('battleweaponunit','initial_over_heat == 1 then slot0:AddCDTimer(slot0:GetReloadTime())');
has('skill_data_template','name = "Radar Scan Plus"','16s after the beginning of combat','increasing the DMG they take by $2 for 10s');
has('buff_13400','maxWeaponNumber = 0','skill_id = 13400','minWeaponNumber = 1','skill_id = 13405','"SG"');
has('skill_13400','buff_id = 13401');
has('skill_13405','buff_id = 13406');
has('buff_13406','time = 16','"onRemove"','buff_id = 13407','buff_id = 13401');
has('buff_13401','"onUpdate"','time = 20','buff_id = 13402');
has('battlebuffaddbuff','_nextEffectTime <= slot3.timeStamp','slot4 + slot0._time');
for(const key of ['buff_13402','buff_13407'])assert.deepEqual(rankTen(key),[
  {type:'BattleBuffCastSkill',trigger:['onAttach'],arg_list:{rant:6000,target:'TargetSelf',skill_id:13401}}]);
has('skill_13401','TargetAllHarm','buff_id = 13403');
has('battletargetchoise','TargetAllHarm =','GetFoeShipList()','slot15:IsAlive() and slot15:GetPosition().x < slot10 and slot15:GetCurrentOxyState() ~= ys.Battle.BattleConst.OXY_STATE.DIVE');
has('buff_13403','time = 10','stack = 1');
assert.deepEqual(rankTen('buff_13403')[0].arg_list,{number:0.4,attr:'injureRatio'});

// Initialization, serial charges and the two independent manual gates.
has('battlesingledungeoncommand','InitAllFleetUnitsWeaponCD() uv0._dataProxy:TirggerBattleStartBuffs()');
has('battledataproxy','InitUnitWeaponCD(slot11)','slot0:CheckWeaponInitial()','slot19:TriggerBuff(uv1.BuffEffectType.ON_START_GAME)');
has('battleconst','POINT_HIT_AND_LOCK = 23','STRIKE_AIRCRAFT = 10','ON_CHARGE_FIRE = "onChargeWeaponFire"');
has('battleunitdatafunction','BattlePointHitWeaponUnit.New()','BattleAllInStrike.New(slot9)','airassist_time','slot7.auto_aftercast > 0');
has('battleplayerunit','_tmpData.base_list','_tmpData.preload_count','_tmpData.parallel_max','AppendChargeWeapon(slot7)','_hiveList[#slot0._hiveList + 1] = slot7');
has('battlefleetvo','slot0._chargeWeaponVO:AppendWeapon(slot7)','slot0._airAssistVO:AppendWeapon(slot10)','slot6:UpdateWeapon(slot1) slot6:UpdateAirAssist()');
has('battleweaponunit','slot0._GCD = slot1.recover_time','slot0._host:EnterGCD(slot0._GCD, slot0._tmpData.queue)',
  'slot0:DispatchGCD()','slot0:DispatchFireEvent(slot1, slot0._tmpData.action_index)','slot0._CDstartTime = pg.TimeMgr.GetInstance():GetCombatTime() slot0._reloadRequire = slot1');
has('manualweaponqueue','slot2:InitialCD()','slot6:OverHeat()','slot2:OverHeat() slot0._overheatQueue[#slot0._overheatQueue + 1] = slot2 slot0:fillCooldownList()',
  'slot2 = table.remove(slot0._overheatQueue, 1) slot2:EnterCoolDown()','slot0._overheatQueue[#slot0._overheatQueue] or slot0._cooldownList[1]','slot4:FlushReloadRequire()');
has('battleconfig','ChargeWeaponConfig = { a1 = 0, K1 = 0, K2 = 1000, FIX_CD = 7, MEGA_FIX_CD = 3, GCD = 1,','AirAssistCFG = { GCD = 0.5 }');
has('battlechargeweaponvo','BattleConfig.ChargeWeaponConfig.GCD');
has('battleallinstrikevo','BattleConfig.AirAssistCFG.GCD');
has('battleplayerweaponvo','return slot0._readyList[1]','return slot0._current < slot0._max or slot0._count < 1',
  'slot0._max = math.max(slot0._GCD, slot0:GetNextTimeStamp() - pg.TimeMgr.GetInstance():GetCombatTime()) slot0:resetCurrent()',
  'slot0._max = slot0:GetNextTimeStamp() - slot0._reloadStartTime','slot0._max == slot0._GCD then return end',
  'slot0._max = slot0._GCD - slot0._current','slot0._readyList[#slot0._readyList + 1] = slot1');
has('battlecontrollerweaponcommand','slot0._manualWeaponAutoBot:Update()','slot6:UpdateManualWeaponVO(slot1)');
has('battlemanualweaponautobot','not slot0._AAVO:IsOverLoad() and slot0._fleetVO:UnleashAllInStrike() then return end if not slot0._chargeVO:IsOverLoad()');

// A successful charge-fire roll applies 10292 after the new CD is queued.
has('battlepointhitweaponunit','MANUAL_WEAPON_FIRE, {})) slot0:TriggerBuffOnFire()','BuffEffectType.ON_CHARGE_FIRE','uv0.super.FlushReloadRequire(slot0)');
has('battlebuffeffect','onChargeWeaponFire = function(slot0, slot1, slot2, slot3) slot0:onFire(slot1, slot2, slot3)','slot0:equipIndexRequire(slot3.equipIndex)');
assert.deepEqual(rankTen('buff_10290'),[{type:'BattleBuffCastSkill',trigger:['onChargeWeaponFire'],
  arg_list:{rant:7000,skill_id:10291,target:'TargetSelf',time:12}}]);
has('battlebuffcastskill','_nextEffectTime = slot4 + slot0._time','return slot1 < slot0._nextEffectTime',
  'IsHappen(slot0._rant) then return "chance"','slot0:spell(slot10, slot2) end end end slot0:enterCoolDown(slot4)');
has('battleskillunit','slot10:GetTarget(slot1, slot0)','slot10:Effect(slot1, slot11, slot5)');
has('battleskilleffect','slot0._tempData.arg_list.delay or 0','slot0:DoDataEffect(slot1, slot2, slot3)','TargetSameToLastEffect');
has('battleskilladdbuff','if slot2:IsAlive() then','BattleBuffUnit.New(slot0._buffID, slot0._level, slot1)','slot2:AddBuff(slot3)');
has('battletargetchoise','TargetPlayerMainFleet =','GetFleetByIFF(slot0:GetIFF()):GetMainList()');
const apply=rankTen('skill_10291')[1];
assert.deepEqual([apply.type,apply.target_choise,apply.arg_list],['BattleSkillAddBuff','TargetPlayerMainFleet',{buff_id:10292}]);
assert.deepEqual(rankTen('buff_10292'),[{type:'BattleBuffAddAttrRatio',trigger:['onAttach','onRemove'],arg_list:{number:4000,attr:'loadSpeed'}}]);
has('buff_10292','time = 8','stack = 1');
has('battleunit','slot9 <= slot8 then slot5:Stack(slot0)','slot0._weaponQueue:FlushWeaponReloadRequire()','slot0._airAssistQueue:FlushWeaponReloadRequire()');
has('battlebuffunit','math.min(slot0._stack + 1, slot0._tempData.stack)','slot0:onTrigger(uv0.ON_STACK, slot1) slot0:SetRemoveTime()',
  'slot0._RemoveTime = slot1 + slot0._time','return slot0._RemoveTime <= slot1','slot0:onTrigger(uv2.ON_REMOVE, slot2)');
has('battlebuffaddattrratio','arg_list.number * uv0.Battle.BattleAttr.GetBase(slot1, slot0._tempData.arg_list.convertAttr or slot0._attr) * 0.0001');
has('battlebuffaddattr','slot0._number = 0 slot0:UpdateAttr(slot1)','slot0._attr == "loadSpeed"','FlashByBuff(slot1, slot0._attr, slot5 + slot6)','slot1:FlushReloadingWeapon()');
has('battleattr','slot0._attr[slot1] = slot2 + (slot0._baseAttr[slot1] or 0)');
has('weaponqueue','slot0._chargeQueue:FlushWeaponReloadRequire()','slot0._GCDTimerList[slot1] ~= nil');
for(const key of ['battleweaponunit','battleallinstrike'])has(key,'if not slot0._CDstartTime or slot0._reloadRequire == 0 then',
  'FlushRequireByInverse(slot0, uv0.CaclulateReloadAttr(slot0._reloadMax, slot0._reloadRequire))',
  'slot0:GetReloadFinishTimeStamp() <= pg.TimeMgr.GetInstance():GetCombatTime()','slot0._reloadRequire + slot0._CDstartTime + slot0._jammingTime + slot1');
has('battleweaponunit','slot2 = pg.TimeMgr.GetInstance():GetCombatTime() - slot0._CDstartTime',
  'return slot2 + uv0.CalculateReloadTime(slot0._reloadMax - uv0.CaclulateReloaded(slot2, slot1), uv1.GetCurrent(slot0._host, "loadSpeed"))');
has('battleconfig','slot0.K1 = 6 slot0.K2 = 100 slot0.K3 = 3.14','AIR_ASSIST_RELOAD_RATIO = 220');
has('battlestate','pg.bfConsts = slot1','slot1.PERCENT = 0.01 ');
has('battleformulas','return math.random(10000) <= slot0','slot0 / uv0.K1 / math.sqrt((slot1 + uv0.K2) * uv0.K3)',
  'math.sqrt((slot1 + uv0.K2) * uv0.K3) * slot0 * uv0.K1','slot2 = slot0 / uv0.K1 / slot1 return math.max(slot2 * slot2 / uv0.K3 - uv0.K2, 0)',
  'slot4.AIR_ASSIST_RELOAD_RATIO * slot6.PERCENT','slot1 + slot6:GetTemplateData().reload_max','return slot1 / #slot0 * uv0');

has('buff_14380','onStartGame','skill_id = 14382, index = { 2 }, type = { 9 }','skill_id = 14380, index = { 2 }, type = { 7 }');
has('skill_14382','BattleSkillInstantCoolDown','AirAssist','buff_id = 14383');
has('battleskillinstantcooldown','slot1:GetAirAssistQueue():GetQueueHead()','slot3:QuickCoolDown()');
has('battleallinstrike','slot0._totalReload * (slot1 or 1)','slot0._allInWeaponVo:InstantCoolDown(slot0)','MANUAL_WEAPON_INSTANT_READY','slot0._CDstartTime = nil');
has('battlebuffaddreloadrequirement','slot1:GetAirAssistList()','slot10 = slot10 + slot15','slot8:FlushReloadMax(slot10)');
assert.deepEqual(rankTen('buff_14383')[1],{type:'BattleBuffAddReloadRequirement',trigger:['onAttach'],arg_list:{number:-0.1,type:'airAssist'}});
has('buff_14383','time = 0');

// The fighter shield's embedded ID conflicts with its lookup key. The loader
// and the buff instance use the supplied key, not the embedded field.
has('buffcfg','"GameCfg.buff." .. slot1');
has('battledatafunction','pg.ConvertedBuff["buff_" .. slot0][slot1 or 1]','pg.ConvertedSkill["skill_" .. slot0][slot1 or 1]');
has('battlebuffunit','slot0._id = slot1 slot0:SetTemplate(slot1, slot2)','return slot0._id');
has('skill_14380','buff_id = 14381');
has('buff_14381','"onAllInStrike"','skill_id = 14381');
const healing=skillCondition('60701',[7,7,8]);
assert.deepEqual([healing.heal,healing.shield,healing.duration,healing.preload,healing.loadingMultiplier],[0.08,0.06,5,0,1]);
const fighter=rankTen('skill_14381');
for(const [i,line] of [[0,'TargetPlayerMainFleet'],[2,'TargetPlayerVanguardFleet']]){
  const heal=fighter[i],shield=fighter[i+1];
  assert.deepEqual([heal.type,heal.target_choise,heal.arg_list],['BattleSkillHeal',[line,'TargetHelpLeastHPRatio'],{maxHPRatio:healing.heal}]);
  assert.deepEqual([shield.type,shield.target_choise,shield.arg_list],['BattleSkillAddBuff','TargetSameToLastEffect',{buff_id:14382}]);
}
has('buff_14382','id = 14383','time = 5','stack = 1');
assert.deepEqual(rankTen('buff_14382'),[{type:'BattleBuffShield',trigger:['onStack','onTakeDamage'],arg_list:{maxHPRatio:healing.shield}}]);
has('battletargetchoise','TargetPlayerVanguardFleet =','TargetHelpLeastHPRatio =','slot10:IsAlive() and slot10:GetHPRate() < slot4');
has('battleskillheal','math.floor((slot2:GetMaxHP() * slot0._maxHPRatio','slot1:GetAttrByName("healingEnhancement") + 1','slot1:GetAttrByName("healingRate")');
has('battleunit','return slot0._currentHP, slot0:GetMaxHP()');
has('battlebuffshield','slot2, slot3 = slot1:GetHP()','math.floor(slot3 * slot0._maxHPRatio','if not slot3.ignoreShield','slot0._shield = slot0:CalcNumber(slot1)');
has('skill_13406','buff_id = 13408');
assert.equal(rankTen('buff_13408')[0].arg_list.attr,'dodgeRate');

// The equipment and its linked skill arrived after the timing revision.
// verify-solstice.mjs independently binds 91420 to 61190 and replays +10 HP.
for(const id of [801101,801102,801103,801104]){
  assert(luaRecord(tables['solstice-ship_data_statistics'],'ship_data_statistics',id).tag_list.includes('Le Fantasque'));
}
has('battleplayerunit','slot0._tmpData.tag_list','slot0:AddLabelTag(slot8)');
has('battletargetchoise','TargetShipTag =','slot10:ContainsLabelTag(slot5)','slot14 == slot8[1] then if slot5 == slot4.LEADER');
const guardian=key=>luaTable(tables['solstice-'+key],tables['solstice-'+key].indexOf('{')).value;
const tag={target:'TargetSelf',check_target:['TargetSelf','TargetShipTag'],ship_tag_list:['Le Fantasque']};
assert.deepEqual(guardian('buff_61190').effect_list,[{type:'BattleBuffAddBuff',trigger:['onStartGame'],
  arg_list:{...tag,minTargetNumber:1,buff_id:61191}}]);
assert.deepEqual(guardian('buff_61191').effect_list[0],{type:'BattleBuffCastSkill',trigger:['onUpdate'],arg_list:{quota:1,time:15,skill_id:61191}});
assert.equal(guardian('buff_61191').effect_list[1].arg_list.buff_id,61193);
assert.equal(guardian('buff_61193').effect_list[0].arg_list.skill_id,61190);
const targets=id=>guardian('skill_'+id).effect_list.map(x=>[x.type,x.target_choise,x.arg_list]);
assert.deepEqual(targets(61191),[['BattleSkillAddBuff','TargetFleetIndex',{fleetPos:'Leader',buff_id:61194}]]);
assert.deepEqual(guardian('buff_61194').effect_list,[
  {type:'BattleBuffAddBuff',trigger:['onAttach'],arg_list:{...tag,minTargetNumber:1,buff_id:61195}},
  {type:'BattleBuffCastSkill',trigger:['onAttach'],arg_list:{...tag,maxTargetNumber:0,skill_id:61192}}]);
assert.deepEqual(targets(61192),[
  ['BattleSkillAddBuff',['TargetAllHelp','TargetShipTag'],{buff_id:61192,ship_tag_list:['Le Fantasque']}],
  ['BattleSkillAddBuff','TargetFleetIndex',{fleetPos:'Leader',buff_id:61192}]]);
for(const [key,ratio] of [['buff_61192',0.02],['buff_61195',0.04]]){
  const buff=guardian(key);
  assert.deepEqual([buff.time,buff.stack,buff.effect_list],[15,1,[
    {type:'BattleBuffShield',trigger:['onStack','onTakeDamage'],arg_list:{maxHPRatio:ratio}}]]);
}

// Independently replay the algebraic equivalent for positive, unclamped
// RLD. Each edge uses the previous TOTAL requirement from the same start.
const near=(a,b)=>assert(Math.abs(a-b)<1e-9,a+' != '+b);
const full=(raw,rld)=>raw/(6*Math.sqrt((100+rld)*3.14));
const raw=(2*reloadAtTen[17340]+2*reloadAtTen[19140]+4*reloadAtTen[28140])/8*2.2*0.9;
const firstGun=full(reloadAtTen[14340],100),firstLoad=full(raw,100);
const result=timingRun({scenario:STAGE,duration:60,from:0,reload:100,sg:false,radar:true,ships:referenceShips(),queued:true,feedback:true});
const [hood,nelson,aquila]=result.lanes;
near(hood.events[0].at,firstGun);
near(nelson.events[0].ready,firstGun);
near(nelson.events[0].at,firstGun+1);
near(aquila.events[0].ready,0);
near(aquila.events[0].at,0.5);
near(aquila.events[1].at,firstLoad);
let required=firstLoad;
for(const [i,t,rld] of [[0,firstGun,140],[1,firstGun+8,100]]){
  const elapsed=t-firstLoad;
  const expected=elapsed+(1-elapsed/required)*full(raw,rld);
  near(rescaleReload(raw,required,elapsed,rld),expected);
  near(aquila.transitions[i].ready,firstLoad+expected);
  required=expected;
}
near(aquila.events[2].at,firstLoad+required);
console.log('PASS EN 3-4 clock, armor, seven reloads, queues, transitions, skills and barrier branches · '+Object.keys(tables).length+' hashed client files');
