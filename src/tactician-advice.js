import {encounter} from './encounters.js';
import {FLEET_BLUEPRINTS} from './catalog.js';
import {SCENARIOS,CURATED_SHIPS} from './fleet-suggest.js';
import {STAGE} from './combat-timing.js';
import {tacticalPlan} from './tactician-plan.js';

const requirements={level:'average level',cannon:'FP',air:'AVI',antiaircraft:'AA',torpedo:'TRP',dodge:'EVA',reload:'RLD'};
const healers=new Set(CURATED_SHIPS.filter(s=>s.roles.includes('healer')).map(s=>s.sourceId));
const sustain=fleet=>fleet?.aquila||fleet?.ships.some(s=>s.group!=='60701'&&healers.has(s.group));

// Only use the validated surface projection. The same advice follows the
// exact allocation (or one complete recalculation) into the local file.
export function encounterAdvice(plan){
  const {modeId,scenario,fleets,timing}=plan;
  const option=SCENARIOS[modeId]?.find(o=>o.id===scenario);
  if(!option)return null;
  const target=encounter(scenario,modeId),role=target?.role??scenario;
  const advice=[],mob=fleets.find(f=>f.id==='mob');
  const missing=fleets.filter(f=>!f.ships.some(s=>s.position.startsWith('main-'))||
    !f.ships.some(s=>s.position.startsWith('vanguard-')));
  if(missing.length)advice.push('Check both lines before deployment in '+missing.map(f=>FLEET_BLUEPRINTS[f.id].name).join(', ')+'. A main or vanguard ship is missing.');
  if(target?.historical)advice.push('Historical stage. Check the separate archive entry before spending Data Keys.');
  const checks=Object.entries(target?.stage?.requirements??{}).map(([key,n])=>(requirements[key]??key)+' > '+n);
  if(checks.length)advice.push('Verify entry across participating fleets in game · '+checks.join(', ')+'. Check the dossier for hull restrictions. Entry remains unconfirmed.');
  if(scenario===STAGE){
    if(!timing?.lanes.length)advice.push('To check timing, equip a reviewed Hood or Nelson main gun, or all three Aquila aircraft slots in Boss Fleet.');
    else if(!timing.possibleScans.length)advice.push('No scan opportunities in range. Check Helena Retrofit and the first roll after target arrival.');
    else{
      const counts=timing.possibleScans.map(([start,end])=>timing.lanes.filter(l=>l.activations.some(e=>e.at>=start&&e.at<end)).length);
      const shared=counts.filter(n=>n>1).length,empty=counts.filter(n=>!n).length;
      advice.push(shared+' of '+counts.length+' possible scans cover multiple ships. '+empty+' cover no activations. '+
        (empty?'Compare another gun or wing and check which windows it gains and loses.':'Check substitutions for lost overlaps before choosing a faster gun.')+
        ' A launch can land outside the window.');
    }
  }else if(modeId==='campaign'&&['ch15','ch16'].includes(role)){
    if(!mob?.asw)advice.push('Light fleets can field submarines. Check a compatible ASW slot in Mob Fleet before auto sorties.');
    if(!mob?.aa)advice.push('No confirmed AA gun in Mob Fleet. Check compatible AA slots and fighter interception.');
    advice.push(role==='ch15'?'Plan for both aviation fleets and rotate boss duties in progression. Clearing Mode changes these threats.':
      'Check opening submarine support and visibility before relying on the normal escort count.');
  }else if(modeId==='opsi'){
    if(!fleets.some(sustain))advice.push('Reserve a reviewed healer for repeated fights. No sustain role or supported healing wing was identified.');
    if(target?.tuning)advice.push('Review Offense / Survivability / Tactics against reported enemy tuning '+target.tuning.join(' / ')+(target.tuningScope?' ('+target.tuningScope+')':'')+'. Adaptation effects are unknown.');
    if(scenario==='en-opsi-43012')advice.push('Plan repairs before Hard. Leaving restores boss HP and Regroup and Rest is disabled.');
    if(scenario==='en-opsi-20016')advice.push('Check morale before engaging. The coordinate does not determine a single boss or armor.');
  }
  if(mob?.ships.length&&!sustain(mob)&&target?.stage?.refresh>1)
    advice.push('Check sustain for repeated escort fights. No reviewed healer or supported healing wing was identified in Mob Fleet.');
  if(plan.bossArmor){
    if(plan.armor!==plan.bossArmor)advice.push('Rerun with '+plan.bossArmor+' armor to match the recorded boss.');
    else if(fleets.filter(f=>f.id!=='mob').some(f=>f.ships.some(s=>s.modifiers.some(n=>n!==null&&n<1))))
      advice.push('Some projectiles have a modifier below 100% against this armor. Compare another weapon’s modifier and timing before switching.');
  }else advice.push('Boss armor is unverified. Compare armor assumptions separately before selecting a weapon.');
  if(!target)advice.push('Role preset only. Check enemy composition and special rules in game before committing resources.');
  else if(scenario!==STAGE)advice.push('No validated timing model for this encounter. Verify reload and skill alignment in game.');
  if(plan.unfilledSlots)advice.push(plan.owned?'Review missing copies and displaced saved picks. Compare theoretical gear to separate stock shortages from missing coverage.':
    'Review empty slots on the ship profile. Unlimited copies cannot supply missing compatibility evidence.');
  return {label:option.label,advice};
}

export function assessPlan(result,options){
  const report=tacticalPlan(result,options);
  if(report)report.document.encounterReview=encounterAdvice(report.document);
  return report;
}
