import {validAccount, supportsRetrofit} from './account.js';
import {affinityPercent, researchForm} from './research-progression.js';
import {researchShip} from './research-ships.js';

// Base forms in increasing limit-break order. See verify-tactician-progression.mjs.
// Growth is per 1,000 levels. The four supported forms have no extra HP/RLD
// growth above 100. No gun mount count is inferred from the base_list field.
const forms={
  '20403':{hp:[1485,1847,2571,3658],growth:36215,rld:58,rldGrowth:406,types:[[4],[1],[6,21]],skill:10290},
  '20503':{hp:[1276,1587,2210,3144],growth:34264,rld:55,rldGrowth:381,types:[[4],[1,2],[6,21]],skill:10320},
  '60701':{hp:[1093,1360,1893,2693],growth:26660,rld:47,rldGrowth:325,types:[[7],[7],[8]],skill:14380},
  '10205':{hp:[620,771,1073,1527],growth:15745,rld:68,rldGrowth:475,types:[[2],[1],[6]],skill:10070}
};
const unknown=(reason,details={})=>({status:'unknown',reason,summary:'Progression unknown. '+reason,...details});
const missingAffinity='Record affinity and oath status for HP and RLD.';
const describeStats=(stats,bonus)=>'HP '+stats.health+' · RLD '+stats.reload+' · affinity bonus +'+(bonus-100)+'%';

function blueprint(record,copy,bonus){
  const {level,dev,affinity,oath}=copy;
  if(dev===undefined||level===undefined)return unknown('Record level and completed Dev stages.');
  const hasFate=record.fateIds?.length===5;
  if(hasFate&&dev===30&&copy.fate===undefined)return unknown('Record completed Fate stages, including zero.');
  // Fate is locked below Dev 30 or when there is no Fate chain. Slot types
  // and skill replacements are independent of affection. If not recorded,
  // discard all reference stats before returning the form.
  const fate=copy.fate??0;
  const result=researchForm(record.id,{dev,fate,level,affinity:bonus?affinity:100,oath:bonus?oath:false});
  if(result.status!=='calculated')return unknown(result.reason);
  const slots=result.slots.map(s=>({...s,types:[...s.types]}));
  const skillIds=result.skills.map(s=>s.id);
  const form={level,dev,fate,slots,skillIds,formId:result.formId};
  const setup='Lv '+level+' · Dev '+dev+(hasFate?' · Fate '+fate:'');
  const layout='Mounts '+slots.map(s=>s.mounts).join('/')+' · preloads '+slots.map(s=>s.preloads).join('/');
  const skills=fate?' · skills '+result.skills.map(s=>s.name).join(', '):'';
  const stats=bonus?describeStats(result.stats,bonus)+' · Luck '+result.stats.luck:missingAffinity;
  const summary=setup+'. '+layout+skills+'. '+stats+'. Completed stages only, no gear or fleet bonuses. Timing unavailable.';
  return bonus?{...form,status:'calculated',stats:result.stats,summary}:{...unknown(missingAffinity,form),summary};
}

function standard(group,copy,bonus){
  const {level,breaks,retrofit}=copy;
  const spec=forms[group];
  if(breaks===undefined)return unknown('Record completed limit breaks, including zero.');
  if(level!==undefined&&(level<[1,10,30,70][breaks]||(breaks<3&&level>[70,80,90][breaks])))
    return unknown('Level conflicts with this limit-break form.');
  if(retrofit&&(breaks!==3||level===undefined||level<85))
    return unknown('Verify the retrofit, level 85 or higher and all three limit breaks.');
  if(supportsRetrofit(group)&&retrofit===undefined)return unknown('Confirm whether this copy is retrofitted.');
  if(retrofit&&group==='20503')return unknown('Nelson Retrofit changes Big Seven. Base timing excluded.');
  const slots=spec.types.map((types,index)=>({index,types:[...types]}));
  if(group==='60701'&&breaks===3)slots[1].types.push(9);
  const form={level,breaks,slots,formId:Number(group)*10+1+breaks,skillId:spec.skill};
  if(group==='10205'){
    if(retrofit)return {...form,status:'calculated',formId:102284,skillId:13400,radar:true,
      summary:'Lv '+level+' · Helena Retrofit. Radar Scan Plus eligible. Retrofit stats and actual skill level unknown.'};
    form.radar=false;
  }
  const constraint=group==='60701'&&breaks<3?' Slot 2 requires a fighter before limit break 3.':'';
  if(level===undefined||!bonus)return unknown((level===undefined?'Record ship level.':missingAffinity)+constraint,form);
  const attribute=(base,growth)=>Math.floor((base*1000+(level-1)*growth)*bonus/100000);
  const stats={health:attribute(spec.hp[breaks],spec.growth),reload:attribute(spec.rld,spec.rldGrowth)};
  const timing=breaks===3&&group!=='10205';
  const note=group==='10205'?' Radar Scan Plus requires retrofit.':timing?'':' Account timing requires limit break 3.';
  const summary='Lv '+level+' · limit breaks '+breaks+'/3 · '+describeStats(stats,bonus)+
    '. Assumes no strengthening, retrofit nodes, gear stats or fleet bonuses.'+constraint+note;
  return {...form,status:'calculated',stats,summary,...(timing?{timingReload:stats.reload}:{})};
}

// Fleet plans name a GroupID, never a specific copy. No sorting, implicit
// "best" copy, profile tab, or reference loadout can fill an account field.
export function fleetProgression(group,snapshot){
  if(typeof group!=='string'||!/^\d+$/.test(group)||snapshot?.error||!validAccount(snapshot?.data))
    return unknown('Check account data and ship identity.');
  const copies=snapshot.data.ships[group]?.copies;
  if(!copies?.length)return unknown('No reported copy.');
  if(copies.length!==1)return unknown('Multiple copies. The formation does not identify which copy to use.');
  const [copy]=copies;
  if(copy.level>copy.awakening)return unknown('Level exceeds the reported awakening cap.');
  if(copy.affinity>100&&copy.oath===false)return unknown('Affinity above 100 conflicts with the reported oath status.');
  const bonus=affinityPercent(copy.affinity,copy.oath);
  const record=researchShip(group);
  if(record)return blueprint(record,copy,bonus);
  if(Object.hasOwn(forms,group))return standard(group,copy,bonus);
  return unknown('No verified progression model for this ship.');
}
