import {skillCondition} from './combat-skills.js';

// EN BattleWeaponUnit.FlushRequireByInverse and BattleAllInStrike use the
// previous *total* requirement, always measured from the original CD start.
// See docs/reconciliation/tactician-reload.md. No jam or flat reload boosts.
const seconds=(raw,rld)=>raw/6/Math.sqrt((rld+100)*3.14);
export function rescaleReload(raw,required,elapsed,rld){
  if(![raw,required,elapsed,rld].every(Number.isFinite)||raw<=0||required<=0||elapsed<0||rld<0)return null;
  if(elapsed>=required)return required;
  const inverse=Math.max((raw/6/required)**2/3.14-100,0);
  const remaining=raw-Math.sqrt((inverse+100)*3.14)*elapsed*6;
  const result=elapsed+seconds(remaining,rld);
  return Number.isFinite(result)&&result>=elapsed?result:null;
}

// Buff 10292 has one stack. Reapplication while active refreshes the
// removal time without a second attribute change. Normally its 12s lock
// exceeds its 8s duration. No rules are inferred for unrelated buff IDs.
export function attachHood(windows,start,duration){
  const end=Math.min(duration,start+8),last=windows.at(-1);
  if(last&&start<last.end){
    last.end=end;
    return false;
  }
  windows.push({id:'hood-'+start,start,end});
  return true;
}

const cooldown={gun:1,air:0.5};
export function queuedTimeline(profiles,duration,feedback){
  const skill=skillCondition('20403',[]);
  if(skill.skillId!==10290||skill.buff?.fraction!==0.4||skill.buff.duration!==8||skill.chance!==0.7||
    typeof feedback!=='boolean'||!Number.isFinite(duration)||duration<1||duration>180||
    !Array.isArray(profiles)||profiles.length>3)return null;
  const lanes=[],buffs=[];
  for(const profile of profiles){
    if(!profile||!['20403','20503','60701'].includes(profile.group)||lanes.some(x=>x.group===profile.group)||
      !Number.isFinite(profile.raw)||profile.raw<1||profile.raw>100000||
      !Number.isFinite(profile.reload)||profile.reload<1||profile.reload>500||
      !(profile.group==='60701'?[0,1]:[0]).includes(profile.preload))return null;
    const kind=profile.group==='60701'?'air':'gun';
    const ready=profile.preload?0:seconds(profile.raw,profile.reload);
    lanes.push({...profile,kind,start:0,ready,events:[],transitions:[]});
  }
  // A newly charged manual queue has just reset its GCD. Instant readiness
  // clears the load, but still waits for the remaining category cooldown.
  const gate={...cooldown};
  let expiry=Infinity,eligible=12;
  function change(at,active){
    for(const lane of lanes){
      if(lane.ready<=at)continue; // includes weapons waiting at a closed gate
      const rld=lane.reload+(active?lane.reload*skill.buff.fraction:0);
      const required=rescaleReload(lane.raw,lane.ready-lane.start,at-lane.start,rld);
      if(required===null)return false;
      const ready=lane.start+required;
      lane.transitions.push({at,rld,before:lane.ready,ready});
      lane.ready=ready;
    }
    return true;
  }
  // Resolve expiries before use. Earliest ready wins within each category.
  // Exact ties use air before gun, then formation order (continuous clock).
  while(lanes.length){
    let next,at=Infinity;
    for(const lane of lanes){
      const time=Math.max(gate[lane.kind],lane.ready);
      if(time<at||(time===at&&(lane.kind===next.kind?lane.ready<next.ready:lane.kind==='air'))){
        at=time;next=lane;
      }
    }
    if(Math.min(at,expiry)>=duration)break;
    if(expiry<=at){
      if(!change(expiry,false))return null;
      expiry=Infinity;
      continue;
    }
    const roll=next.group==='20403'&&at>=eligible;
    next.events.push({ready:next.ready,at,roll});
    gate[next.kind]=at+cooldown[next.kind];
    // MANUAL_WEAPON_FIRE starts the new load before ON_CHARGE_FIRE.
    // Aquila has two charges and one serial timer. Her other charge keeps
    // loading from battle start while the preloaded strike waits for use.
    next.start=next.kind==='air'?next.ready:at;
    next.ready=next.start+seconds(next.raw,next.reload*(expiry===Infinity?1:1+skill.buff.fraction));
    if(roll&&feedback){
      eligible=at+12;
      if(attachHood(buffs,at,duration)&&!change(at,true))return null;
      expiry=buffs.at(-1).end;
    }
  }
  return {lanes,buffs};
}
