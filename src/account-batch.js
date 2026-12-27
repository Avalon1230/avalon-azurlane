import {SHIP_GROUPS} from './account-identities.js';
import {matchesGoal} from './collection-plan.js';
import {parseQuantity,personalCopy,newCopyId,parseBackup,ownership} from './account.js';
import {nationForShip,nationForEquipment} from './catalog-filters.js';
import {shipCollabSeries} from './ship-factions.js';
import {portraitIdentity,researchShip} from './research-ships.js';

export const categories=['Common','Collaboration','Priority / Decisive Research','META'];
export const sections={overview:'Overview',dock:'Collection',equipment:'Equipment',backup:'Backup & Restore'};
export const modes={
  collect:'Acquired',remove:'Not acquired',
  acquired:'Acquired',unacquired:'Unacquired',missing:'Select missing · rest acquired',forget:'Clear acquisition history',
  owned:'Owned',none:'Not owned',unowned:'Select unowned · rest owned',level:'Fill missing levels',quantity:'Set quantity'
};
export const sectionModes={
  archives:['acquired','unacquired','missing','forget'],dock:['collect','remove','owned','none','unowned','level'],
  research:['owned','none','unowned','level'],equipment:['quantity']
};
export function workspace(section='overview'){
  return {section,mode:sectionModes[section]?.[0],selected:new Set(),filters:{},view:'table',level:'',quantity:''};
}
export const inverse=mode=>mode==='missing'||mode==='unowned';
export const acquisitionLabel=value=>value===undefined?'Unrecorded':value?'Acquired':'Unacquired';
export const ownershipLabel=entry=>({owned:'Owned',none:'Not owned',unknown:'Unrecorded'})[ownership('ships',entry)];
export const completeRoster=index=>index.size===SHIP_GROUPS.length&&SHIP_GROUPS.every(id=>index.has(String(id)));

export function roster(identities,section){
  const gear=section==='equipment';
  const rows=[];
  for(const [id,item] of identities[gear?'equipment':'ships']){
    const research=!gear&&researchShip(id);
    if(section==='research'&&!research)continue;
    const category=gear?item.category:research?categories[2]:portraitIdentity(item)==='meta'?categories[3]:
      shipCollabSeries(item)?categories[1]:categories[0];
    rows.push({id,item,category,faction:gear?nationForEquipment(item):nationForShip(item),
      hull:item.hull,rarity:item.rarity,name:item.name});
  }
  return rows.sort((a,b)=>a.name.localeCompare(b.name)||Number(a.id)-Number(b.id));
}
export function filteredRows(rows,filters,data){
  return rows.filter(row=>Object.entries(filters).every(([key,value])=>{
    if(!value)return true;
    if(key==='goal')return matchesGoal(value,row.id,data);
    if(key==='query')return (row.name+' '+row.id).toLowerCase().includes(value.trim().toLowerCase());
    if(key==='ownership')return ownershipLabel(data.ships[row.id])===value;
    if(key==='status')return (data.ships[row.id]?.copies.length?'Acquired':'Not acquired')===value;
    if(key==='history')return acquisitionLabel(data.acquisition?.[row.id])===value;
    return row[key]===value;
  }));
}
export function selectVisible(selected,ids,action){
  if(action==='clear')return new Set();
  const next=new Set(selected);
  for(const id of ids){
    if(action==='invert'&&next.has(id))next.delete(id);
    else next.add(id);
  }
  return next;
}

// Materialize every intended result once. No saved rule can match a future identity.
export function planBatch(base,identities,state){
  const {section,mode,filters,selected,level,quantity}=state;
  const data=base.data;
  if(base.error||!sectionModes[section]?.includes(mode))throw Error('Review your account and registration mode.');
  if(inverse(mode)&&!completeRoster(identities.ships))throw Error('Inverse registration requires the complete verified roster. Retry catalogs.');
  const all=roster(identities,section);
  const visible=filteredRows(all,filters,data);
  const rows=section==='archives'||inverse(mode)?visible:all;
  const ids=new Set(rows.map(row=>row.id));
  if(!ids.size||[...selected].some(id=>!ids.has(id)))throw Error('The roster changed. Review your selection.');
  if(!selected.size&&!inverse(mode))throw Error('Select at least one record.');
  const gear=section==='equipment',archive=section==='archives';
  const kind=gear?'equipment':archive?'acquisition':'ships';
  const changes=[],skipped=[];
  const amount=gear?parseQuantity(quantity):null;
  const value=['collect','owned','unowned','level'].includes(mode)?personalCopy('draft',level).level:undefined;
  if(mode==='level'&&!value)throw Error('Choose a level or enter one from 1 to 125.');
  for(const {id,name} of rows){
    const checked=selected.has(id);
    if(!checked&&!inverse(mode))continue;
    const old=data[kind]?.[id];
    const skip=reason=>skipped.push({kind,id,name,reason});
    const add=(entry,reason)=>changes.push({kind,id,name,entry,reason,collection:mode==='collect'||mode==='remove'});
    if(gear){
      if(old?.quantity===amount)skip('Quantity unchanged');
      else add({quantity:amount},(old?.quantity??'Unrecorded')+' → '+amount);
    }else if(archive){
      const result=mode==='forget'?null:mode==='acquired'||(mode==='missing'&&!checked);
      if((old??null)===result)skip('History unchanged');
      else add(result,acquisitionLabel(old)+' → '+acquisitionLabel(result??undefined));
    }else if(mode==='remove'){
      if(!old?.copies.length&&old)skip('Already not acquired');
      else add(old?{copies:[],parked:old.copies}:{copies:[]},'Not acquired · progress retained');
    }else if(mode==='collect'){
      if(old?.copies.length)skip('Already acquired');
      else add({copies:old?.parked??[personalCopy(newCopyId(),level)]},old?.parked?'Restore progress':'Acquired');
    }else if(mode==='level'){
      if(old?.copies.length!==1)skip(old?.copies.length?'Multiple copies · edit individually':'No owned copy');
      else if(old.copies[0].level!==undefined)skip('Level already recorded');
      else add({copies:[{...old.copies[0],level:value}]},'Unknown level → Lv. '+value);
    }else if(old?.copies.length){
      skip('Kept '+old.copies.length+' owned · edit copies individually');
    }else if(mode==='none'||(mode==='unowned'&&checked)){
      if(old)skip('Already marked not owned');
      else add({copies:[]},'Unrecorded → Not owned');
    }else{
      add({copies:[personalCopy(newCopyId(),level)]},ownershipLabel(old)+' → Owned · '+(value?'Lv. '+value:'Level unknown'));
    }
  }
  const scope=Object.entries(filters).filter(([,value])=>value).map(([key,value])=>key+' “'+value+'”').join(' · ')||'All records';
  return {changes,skipped,title:sections[section]+' · '+modes[mode],
    scope:scope+' · '+visible.length+' visible · '+selected.size+' selected'+
      (inverse(mode)?' · '+(ids.size-selected.size)+' others marked '+(archive?'acquired':'owned')+' unless protected. Verified snapshot of '+SHIP_GROUPS.length+' groups.':' · '+(selected.size-visible.filter(row=>selected.has(row.id)).length)+' outside filters')};
}

function describe(kind,entry){
  if(kind==='acquisition')return acquisitionLabel(entry);
  if(kind==='equipment')return 'Quantity '+entry.quantity;
  if(!entry.copies.length)return entry.parked?'Not acquired · saved progress retained':'Not acquired';
  return entry.copies.map((copy,index)=>{
    const fields=['Copy '+(index+1),copy.level?'Lv. '+copy.level:'Level unknown'];
    if('oath' in copy)fields.push(copy.oath?'Oathed':'No oath');
    if('retrofit' in copy)fields.push(copy.retrofit?'Retrofit complete':'Retrofit incomplete');
    for(const [key,label] of Object.entries({affinity:'Affinity',breaks:'Limit breaks',awakening:'Awakening cap',dev:'Dev',fate:'Fate'})){
      if(key in copy)fields.push(label+' '+copy[key]);
    }
    return fields.join(' · ');
  }).join(' / ');
}
export function planRestore(base,identities,raw){
  if(base.error)throw Error(base.error);
  const {account,exportedAt}=parseBackup(raw),changes=[],skipped=[];
  const used=new Set(Object.values(base.data.ships).flatMap(s=>(s.parked??s.copies).map(c=>c.id)));
  for(const kind of ['ships','equipment','acquisition']){
    for(const [id,entry] of Object.entries(account[kind]||{})){
      const item=identities[kind==='equipment'?'equipment':'ships'].get(id);
      const record={kind,id,name:({ships:'Collection',acquisition:'Legacy acquisition',equipment:'Equipment'})[kind]+' · '+(item?.name||'Unresolved')};
      const local=base.data[kind]?.[id];
      if(kind==='acquisition'&&account.ships[id]){
        // The ship already carries this status. A skipped ship must never be
        // recreated by a separate history row during restore.
        continue;
      }
      if(!item)skipped.push({...record,reason:'Unavailable or ambiguous'});
      else if(local!==undefined)skipped.push({...record,reason:JSON.stringify(local)===JSON.stringify(entry)?
        'Already present':'Conflict · kept local '+describe(kind,local)+' · Backup '+describe(kind,entry)});
      else if((entry.parked??entry.copies)?.some(copy=>used.has(copy.id)))skipped.push({...record,reason:'Copy identity in use · skipped group'});
      else changes.push({...record,entry,reason:describe(kind,entry)});
    }
  }
  return {changes,skipped,title:'Restore missing records',scope:'Backup from '+exportedAt+' · Local records take priority. Conflicts and unresolved entries stay in the file.'};
}
