import {COMBAT_DATA} from './combat-data.js';
import {resolveCombatItem,COMBAT_PRESET} from './combat-evaluate.js';
import {weaponCycle,gunAbsoluteCooldown,airstrikeCycle,attackTimeline} from './combat-mechanics.js';
import {skillCondition} from './combat-skills.js';
import {queuedTimeline,attachHood} from './combat-reload.js';
import {FORGE_GEAR} from './forge-data.js';
import {gameShipSlots} from './game-slot-manifest.js';
import {encounter} from './encounters.js';

// EN client projections replayed by scripts/verify-timing-source.mjs.
// Group IDs are deliberately narrower than the general gear planner.
export const STAGE='en-campaign-304';
export const CLOCK=180;
export const reloadAtTen=Object.freeze({14340:3611,24340:2700,91000:3611,17340:1639,27140:1594,19140:1786,28140:1550});
const names={'20403':'Hood','20503':'Nelson','60701':'Aquila'};
const unknown=reason=>({status:'unknown',reason});
const valid=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
export function timingStage(id){
  const e=encounter(id,'campaign');
  return id===STAGE&&e?.variant==='Normal'&&e.region==='EN'&&e.stage.id===304&&
    e.boss==='Hiryuu'&&e.stage.bosses.some(x=>x.id===304000&&x.level===33)?e:null;
}

// No extrapolation from rarity, names alone, a partial wing or personal levels.
export function activationProfile(group,gear,reload,data=COMBAT_DATA){
  if(typeof group!=='string'||!valid(reload,1,500)||!Array.isArray(gear)||!Object.hasOwn(names,group))
    return unknown('Unsupported ship or reload.');
  const ship=gameShipSlots(group),air=group==='60701';
  if(!ship||gear.length!==(air?3:1))return unknown('Incomplete reference equipment.');
  const items=[];
  for(let i=0;i<gear.length;i++){
    const candidate=gear[i],id=candidate?.sourceId,slot=ship.slots[i];
    if(typeof id!=='string'||!Object.hasOwn(reloadAtTen,id)||candidate.id!=='fer-'+id)return unknown('No pinned +10 timing for this equipment.');
    const rule=FORGE_GEAR[id],item=resolveCombatItem(candidate,data);
    if(!item||String(item.id)!==id||item.weapon?.id!==item.id||item.weapon?.reload?.[10]!==reloadAtTen[id]||
      item.weapon.reload_seconds!==undefined||item.weapon.aircraft!==air||(!air&&item.weapon.delay!==0)||
      !Array.isArray(item.skills)||item.skills.length||data.conflicts?.[id]||rule?.type!==item.type||
      !slot?.types.includes(item.type)||slot.parallel!==1||!Array.isArray(item.hull_restriction)||
      item.hull_restriction.includes(ship.hullId)||rule.forbidden.includes(ship.hullId))
      return unknown('Missing or conflicting weapon, mount or skill evidence.');
    items.push(item);
  }
  const skill=skillCondition(group,items.map(x=>x.type));
  if(skill.status!=='source-conditioned')return unknown('Unsupported skill condition.');
  const base={status:'estimate',group,name:names[group],gear:items.map(x=>x.name).join(' / '),reload};
  if(air){
    if(skill.skillId!==14380||![0,1].includes(skill.preload))return unknown('Unverified airstrike branch.');
    const wing=items.map((item,i)=>({item,mounts:ship.slots[i].maxMounts}));
    const cycle=airstrikeCycle(wing,{level:COMBAT_PRESET.level,reload,loadingMultiplier:skill.loadingMultiplier});
    if(cycle.status!=='calculated')return unknown('Incomplete wing reload.');
    const raw=wing.reduce((n,x)=>n+x.mounts*reloadAtTen[x.item.id],0)/
      wing.reduce((n,x)=>n+x.mounts,0)*2.2*skill.loadingMultiplier;
    return {...base,raw,cycle:cycle.value,first:skill.preload?0:cycle.value,preload:skill.preload};
  }
  const cooldown=gunAbsoluteCooldown(items[0],ship.slots[0].capacity);
  const cycle=weaponCycle(items[0],{level:COMBAT_PRESET.level,reload,absoluteCooldown:cooldown.value});
  if(cycle.status!=='calculated')return unknown('Unknown first load or cooldown.');
  // Initial overheat uses the reload itself. Recovery applies after firing.
  return {...base,raw:reloadAtTen[items[0].id],cycle:cycle.value,first:cycle.reload,preload:0};
}

export function scanWindows(duration,from,sg){
  if(!valid(duration,1,CLOCK)||!valid(from,0,duration)||from>=duration||typeof sg!=='boolean')return null;
  const windows=[];
  for(let start=sg?16:20;start<duration;start+=20){
    // Radar Scan Plus only debuffs enemies on screen at the roll.
    if(start>=from)windows.push({id:'scan-'+start,start,end:Math.min(start+10,duration)});
  }
  return windows;
}

export function hoodWindows(launches,duration){
  const skill=skillCondition('20403',[]);
  if(!valid(duration,1,CLOCK)||!Array.isArray(launches)||skill.skillId!==10290||
    skill.buff?.duration!==8||skill.chance!==0.7)return null;
  let next=12,last=-1;
  const windows=[];
  for(const t of launches){
    if(!valid(t,0,duration)||t<=last)return null;
    last=t;
    if(t<next||t>=duration)continue;
    attachHood(windows,t,duration);
    next=t+12; // Illustrative branch where every eligible roll succeeds.
  }
  return windows;
}

export function schedule(profile,duration,from,windows){
  if(profile?.status!=='estimate'||!valid(profile.cycle,0.1,600)||!valid(profile.first,0,600)||
    !valid(duration,1,CLOCK)||!valid(from,0,duration)||from>=duration||!Array.isArray(windows)||
    !Array.from(windows).every(w=>w&&typeof w.id==='string'&&w.end<=duration))return null;
  const result=attackTimeline({cycle:profile.cycle,first:profile.first,duration,windows});
  if(result.status!=='calculated')return null;
  return result.events.filter(e=>e.launch>=from&&e.launch<duration)
    .map(e=>({at:e.launch,inside:e.windowIds.length>0}));
}

export function timingRun({scenario,duration,from,reload,sg,radar,ships,personal=false,
  account=false,feedback=false,queued=feedback}={}){
  if(personal!==false)return unknown('Personal progression and Dev/Fate timing are unsupported.');
  if(![account,queued,feedback].every(x=>typeof x==='boolean')||(feedback&&!queued))
    return unknown('Unsupported timing assumptions.');
  if(!timingStage(scenario))return unknown('Timing is available for EN 3-4 Normal only.');
  const windows=scanWindows(duration,from,sg);
  if(!windows||!valid(reload,1,500)||typeof radar!=='boolean'||!Array.isArray(ships))
    return unknown('Use 1–180 seconds, a target start before the end and RLD 1–500.');
  const scans=radar?windows:[],lanes=[],skipped=[],seen=new Set();
  let buffs=[];
  for(const entry of ships){
    if(!entry||typeof entry.group!=='string'||seen.has(entry.group))return unknown('Missing or duplicate ship identity.');
    seen.add(entry.group);
    const {group,gear}=entry;
    if(entry.dev!=null||entry.fate!=null||entry.augmented||entry.retrofit){
      skipped.push('Personal Dev/Fate, retrofit or augment timing unsupported.');continue;
    }
    if(account&&!valid(entry.timingReload,1,500)){
      skipped.push((names[group]??'Ship '+group)+' · No verified account reload. Check progression below.');
      continue;
    }
    const profile=activationProfile(group,gear,account?entry.timingReload:reload);
    if(profile.status!=='estimate'){
      skipped.push((names[group]??'Ship '+group)+' · '+profile.reason);
      continue;
    }
    if(queued){lanes.push(profile);continue;}
    const events=schedule(profile,duration,from,scans);
    if(!events)return unknown('Invalid schedule.');
    if(group==='20403'){
      // Salvos before the target appears still affect Hood's cooldown.
      const all=schedule(profile,duration,0,[]);
      buffs=hoodWindows(all.map(e=>e.at),duration);
      if(!buffs)return unknown('Unknown Hood cooldown.');
    }
    lanes.push({...profile,events,aligned:events.filter(e=>e.inside).length});
  }
  const result={status:'estimate',duration,from,radar,scans,buffs,lanes,skipped,sg,reload,account,queued,feedback};
  if(queued){
    const timeline=queuedTimeline(lanes,duration,feedback);
    if(!timeline)return unknown('Unsupported queue or skill evidence.');
    result.buffs=timeline.buffs;
    result.lanes=timeline.lanes.map(lane=>{
      const events=lane.events.filter(e=>e.at>=from).map(e=>({...e,
        inside:scans.some(w=>w.start<=e.at&&e.at<w.end)}));
      return {...lane,first:lane.events[0]?.ready??lane.ready,events,aligned:events.filter(e=>e.inside).length};
    });
  }
  return result;
}

export function referenceShips(fast=false){
  const item=id=>({id:'fer-'+id,sourceId:String(id),typeCode:FORGE_GEAR[id].type,
    source:'fernando',name:FORGE_GEAR[id].name});
  return [{group:'20403',gear:[item(fast?24340:14340)]},
    {group:'20503',gear:[item(14340)]},
    {group:'60701',gear:[17340,19140,28140].map(item)}];
}

// Only the boss formation fights this battle. An explicit overlay setting is
// required for SG, never inferred from an untracked item or a different fleet.
export function formationRun(options,models,picks){
  const fleet=models.filter(m=>m.slots[0]?.fleet==='boss');
  const radar=fleet.some(m=>m.sourceId==='10205'&&(!options.account||m.progression?.radar===true));
  const ships=fleet.filter(m=>m.sourceId!=='10205').map(m=>({group:m.sourceId,
    timingReload:m.progression?.timingReload,
    gear:m.slots.slice(0,m.sourceId==='60701'?3:1).map(s=>picks?picks.get(s):s.selected)}));
  return timingRun({...options,ships,radar});
}
