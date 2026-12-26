import {BUILD} from './release-data.js';
import {MODES,FLEET_BLUEPRINTS,SLOT_LAYOUTS} from './catalog.js';
import {SCENARIOS,CURATED_SHIPS} from './fleet-suggest.js';
import {encounter} from './encounters.js';
import {client,wiki} from './encounter-data.js';
import {gameShipSlots} from './game-slot-manifest.js';
import {FORGE_GEAR,FORGE_REVISION} from './forge-data.js';
import {GEAR_REVISION,TACTICIAN_GEAR} from './tactician-gear-data.js';
import {FORGE_WEAPONS} from './forge-weapon-data.js';
import {guardiansHeart} from './solstice-equipment.js';
import {COMBAT_DATA} from './combat-data.js';
import {resolveCombatItem} from './combat-evaluate.js';
import {skillCondition} from './combat-skills.js';
import {activationProfile,formationRun,timingStage} from './combat-timing.js';

const armors=['light','medium','heavy'];
const percent=n=>Math.round(n*100)+'%';
const matchesLabel=(item,id)=>item.name===(FORGE_GEAR[id]??TACTICIAN_GEAR[id])?.name||Boolean(resolveCombatItem(item));

// The existing FORGE resolver supplies its own template fields at ingestion.
// For newly supported items compare the optional catalog to the EN rule before
// replacing its fields. A mismatched restriction is never silently widened.
export function gearRule(id,item){
  if(typeof id!=='string'||item?.sourceId!==id||item.ambiguous)return null;
  if(Object.hasOwn(FORGE_GEAR,id))return FORGE_GEAR[id].type===item.typeCode?FORGE_GEAR[id]:null;
  if(!Object.hasOwn(TACTICIAN_GEAR,id))return null;
  const rule=TACTICIAN_GEAR[id],forbidden=item.forbiddenHullIds;
  const key=id==='25800'?'hedgehog':id==='3120'?'snorkel':'fer-'+id;
  if(item.id!==key||item.source!=='fernando'||item.name!==rule.name||item.typeCode!==rule.type||
    item.equipLimit!==rule.limit||!Array.isArray(forbidden)||forbidden.length!==rule.forbidden.length||
    !rule.forbidden.every(h=>forbidden.includes(h)))return null;
  return rule;
}

// This is the projectile's armor coefficient. It says nothing about whether
// the shot connects, or the relative damage of two different weapons.
export function armorModifier(item,armor){
  const id=item?.sourceId,profile=FORGE_WEAPONS[id];
  if(typeof id!=='string'||item.id!=='fer-'+id||item.source!=='fernando'||
    profile?.weaponId!==Number(id)||FORGE_GEAR[id]?.type!==item.typeCode||!matchesLabel(item,id))return null;
  const factor=profile.armor[armors.indexOf(armor)];
  return Number.isFinite(factor)&&factor>=0?factor:null;
}

function defense(fleet,wing){
  const notes=[],lead=fleet.ships.find(s=>s.position==='vanguard-1');
  const tank=CURATED_SHIPS.find(s=>s.sourceId===lead?.group&&s.roles.includes('tank'));
  notes.push(!lead?'Vanguard lead missing.':tank?tank.name+' leads (reviewed tank role).':'Check the lead ship’s durability. No reviewed tank role.');
  if(fleet.ships.some(s=>s.group==='60701')){
    const verified=activationProfile('60701',wing,100).status==='estimate';
    const skill=verified&&skillCondition('60701',wing.map(x=>x.typeCode));
    if(skill?.role==='healing'){
      fleet.aquila={heal:skill.heal,shield:skill.shield,seconds:skill.duration};
      notes.push('Aquila at skill level 10 can heal '+percent(skill.heal)+' and shield '+percent(skill.shield)+' of max HP for up to '+skill.duration+'s on an airstrike. Each line’s lowest HP percentage determines the target.');
    }else notes.push(skill?.role==='offense'?'Aquila’s slot 2 dive bomber selects the offensive branch. No healing from this skill.':
      'Aquila’s healing is unknown. Check all three aircraft slots.');
  }
  const wearers=fleet.ships.filter(s=>s.gear.includes(guardiansHeart.sourceId));
  if(wearers.length){
    const special=wearers.find(s=>s.group==='80110');
    const hp=guardiansHeart.enhancementRows[10].stats.durability;
    const effect=!special?'Barrier inactive without Le Fantasque as wearer.':
      !lead?'Barrier target unknown without a vanguard lead.':
      special===lead?'Le Fantasque leads and can gain a single 4% barrier after 15s for up to 15s.':
      'Le Fantasque and the lead ship can each gain a 2% barrier after 15s for up to 15s.';
    notes.push('Guardian’s Heart at +10 adds '+hp+' HP per copy. '+effect);
    if(special&&lead)fleet.guardian={lead:special===lead?0.04:0.02,wearer:special===lead?null:0.02,start:15,seconds:15};
  }
  return notes;
}

// Illustrate each eligible target independently. Intrinsic HP is an explicit
// reference, not a reconstruction of current health or battle max HP.
function healthExamples(fleet,models){
  const examples=[];
  for(const ship of fleet.ships){
    const p=models.find(m=>m.sourceId===ship.group)?.progression,hp=p?.stats?.health;
    if(p?.status!=='calculated'||!Number.isSafeInteger(hp)||hp<=0)continue;
    const amounts=[];
    if(fleet.aquila){
      amounts.push('Aquila heal '+Math.floor(hp*fleet.aquila.heal)+' and shield '+Math.floor(hp*fleet.aquila.shield));
    }
    if(fleet.guardian&&(ship.position==='vanguard-1'||ship.group==='80110')){
      const ratio=ship.position==='vanguard-1'?fleet.guardian.lead:fleet.guardian.wearer;
      amounts.push('Guardian’s Heart barrier '+Math.floor(hp*ratio));
    }
    if(amounts.length)examples.push(ship.position+' ('+hp+' HP) · '+amounts.join(', '));
  }
  return examples.length?['If targeted, using intrinsic HP only and neutral healing modifiers. Actual recovery and damage absorbed are unknown.',...examples]:[];
}

// Keep replay inputs separate from account details. Only the reviewed boss
// formation can consume personal RLD and Radar Scan Plus eligibility.
function clockInputs(models,scenario,timing,owned,picks){
  if(!timingStage(scenario)||timing?.scenario!==scenario)return null;
  const {from,duration,sg,reload,feedback=false,queued=feedback}=timing;
  const clock={from,duration,sg,reload,account:owned&&timing.account===true,feedback,queued};
  const run=formationRun({...clock,scenario},models,picks);
  if(run.status!=='estimate')return null;
  if(clock.account){
    clock.personal={};
    for(const {sourceId,slots,progression} of models){
      if(slots[0].fleet!=='boss'||!progression)continue;
      const {timingReload,radar}=progression;
      if(sourceId==='10205'&&typeof radar==='boolean')clock.personal[sourceId]={radar};
      if(run.lanes.some(l=>l.group===sourceId)&&Number.isInteger(timingReload))
        clock.personal[sourceId]={timingReload};
    }
  }
  const bounds=({start,end})=>[start,end];
  clock.possibleScans=run.scans.map(bounds);
  clock.hoodWindows=run.buffs.map(bounds);
  clock.lanes=run.lanes.map(({group,events})=>({group,
    activations:events.map(e=>({ready:e.ready??e.at,at:e.at,inPossibleScan:e.inside}))
  }));
  clock.skipped=run.skipped.length;
  return clock;
}

// Project the allocation or a complete replacement map. Never spread source
// models into a download. Catalog text, copy IDs and inventory stay local.
export function tacticalPlan(result,{modeId,scenario,armor,owned,preview,timing,plan,picks,limited}={}){
  const mode=MODES.find(m=>m.id===modeId);
  if(!mode||!Array.isArray(result?.models)||!result.models.length||result.error||
    !Array.isArray(result.skipped)||(picks!=null&&!(picks instanceof Map))||(plan&&plan.modeId!==modeId)||
    typeof owned!=='boolean'||owned!==(result.stock instanceof Map)||!armors.includes(armor))return null;
  const options=SCENARIOS[modeId];
  if(!scenario)scenario=options[0].id;
  if(!options.some(o=>o.id===scenario))return null;
  const stage=encounter(scenario,modeId);
  const bossArmor=timingStage(scenario)?'medium':stage?.armor?.toLowerCase()??null;
  const fleets=mode.fleetTypes.filter(id=>FLEET_BLUEPRINTS[id].type==='surface')
    .map(id=>({id,ships:[],aa:0,asw:0}));
  const groups=new Set(),used=new Map(),wing=[];
  let unfilledSlots=0,filled=0;
  for(const model of result.models){
    if(!model)return null;
    const {sourceId:group,slots}=model;
    const source=gameShipSlots(group),first=slots?.[0];
    const fleet=fleets.find(f=>f.id===first?.fleet),position=first?.slot;
    if(!fleet||!SLOT_LAYOUTS.surface.some(s=>s.id===position)||fleet.ships.some(s=>s.position===position)||
      typeof group!=='string'||!source||groups.has(group)||!Array.isArray(slots)||slots.length!==source.slots.length)return null;
    groups.add(group);
    const ship={position,group,gear:[],modifiers:[],gaps:[]};
    const limits=new Set();
    for(const [i,row] of slots.entries()){
      if(row?.fleet!==fleet.id||row.slot!==position||row.index!==i||row.group!==group)return null;
      const item=picks?picks.get(row):row.selected;
      if(group==='60701'&&i<3)wing.push(item);
      if(item!=null){
        if(!Array.isArray(row.candidates)||!row.candidates.includes(item))return null;
        const id=item.sourceId,heart=id===guardiansHeart.sourceId;
        const rule=heart?{type:guardiansHeart.typeCode,forbidden:guardiansHeart.forbiddenHullIds,limit:guardiansHeart.equipLimit}:gearRule(id,item);
        if(typeof id!=='string'||!rule||!Number.isInteger(rule.type)||rule.type!==item.typeCode||!source.slots[i].types.includes(rule.type)||
          rule.forbidden.includes(source.hullId)||(rule.limit&&limits.has(rule.limit)))return null;
        if(heart&&(item.id!==guardiansHeart.id||item.source!=='avalon-verified'||item.name!==guardiansHeart.name))return null;
        limits.add(rule.limit);
        used.set(id,(used.get(id)??0)+1);
        if(owned&&(!Number.isSafeInteger(result.stock.get(id))||result.stock.get(id)<used.get(id)))return null;
        filled++;
        if(!heart&&!matchesLabel(item,id))fleet.labelConflicts=(fleet.labelConflicts??0)+1;
        else if([6,21].includes(rule.type))fleet.aa++;
        else if([14,15].includes(rule.type))fleet.asw++;
      }else{
        unfilledSlots++;
        const reason=!row.candidates?.length?'no matching gear':
          owned&&!row.candidates.some(c=>result.stock.get(c.sourceId)>0)?'no confirmed copies':
          'check shared copies, slot limits or search budget';
        ship.gaps.push({slot:i+1,reason});
      }
      ship.gear.push(item?.sourceId??null);
      ship.modifiers.push(armorModifier(item,armor));
    }
    fleet.ships.push(ship);
  }
  if(picks&&picks.size!==filled)return null;
  const summary=[];
  if(bossArmor&&bossArmor!==armor)summary.push(stage.boss+' has '+bossArmor+' armor. The comparison uses your '+armor+' assumption.');
  for(const fleet of fleets){
    fleet.gaps=SLOT_LAYOUTS.surface.filter(s=>!fleet.ships.some(ship=>ship.position===s.id))
      .map(s=>({position:s.id,reason:!plan?'unfilled':plan.fleets?.[fleet.id]?.[s.id]?'skipped':'vacant'}));
    if(!fleet.ships.length)continue;
    const modifiers=fleet.ships.flatMap(s=>s.modifiers).filter(n=>n!==null);
    const low=Math.min(...modifiers),high=Math.max(...modifiers);
    const coverage=modifiers.length?modifiers.length+' projectile modifier'+(modifiers.length===1?'':'s')+' against '+armor+' armor · '+percent(low)+(low===high?'':'–'+percent(high)):
      'No supported projectile modifiers.';
    summary.push(FLEET_BLUEPRINTS[fleet.id].name+' · '+fleet.ships.length+'/6 ships · '+fleet.aa+' AA gun'+(fleet.aa===1?'':'s')+' · '+fleet.asw+' ASW item'+(fleet.asw===1?'':'s')+' · '+coverage);
    fleet.defense=defense(fleet,wing);
    if(fleet.labelConflicts)fleet.defense.push('Check '+fleet.labelConflicts+' equipment name mismatch'+(fleet.labelConflicts===1?'':'es')+'. The plan retains the gear IDs but excludes those effects.');
    summary.push(...fleet.defense);
    if(owned)summary.push(...healthExamples(fleet,result.models));
  }
  const sources={forgeEN:FORGE_REVISION,equipmentEN:GEAR_REVISION,combat:COMBAT_DATA.source.commit,guardiansHeart:guardiansHeart.sourceUrl,
    encounter:stage&&!stage.historical?stage.revision??client[stage.region]:null,
    wiki:Object.fromEntries((stage?.pages??[]).filter(p=>wiki[p]).map(p=>[p,wiki[p]]))};
  const document={app:'avalon-azurlane',format:'tactician-surface-1',build:{...BUILD},sources,
    modeId,scenario,region:stage?.region??null,armor,bossArmor,owned,preview:preview===true,
    baseline:!picks,limited:(limited??result.limited)===true,skipped:result.skipped.length,
    unfilledPositions:fleets.length*SLOT_LAYOUTS.surface.length-groups.size,unfilledSlots,
    timing:clockInputs(result.models,scenario,timing,owned,picks),fleets,
    scope:'Surface assignments only. Timing in seconds assumes +10 equipment and level 10 skills. Windows include the start and exclude the end. Activations are opportunities only. Gear IDs and projectile modifiers follow slot order. Null means empty or unknown. Defense assumes the stated branches and unchanged positions. Effective healing, survival, adaptation, actual damage and outside reservations are unknown.'};
  return {summary,document};
}
