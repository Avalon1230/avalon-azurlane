import {compatible,searchCatalog} from './domain.js';

export const PICKER_BATCH=100;

// Fleet plans store ship identities, never a specific Dock copy.
export function dockRecord(ship,snapshot,resolve){
  if(snapshot.error)return {owned:false,label:'Dock unavailable'};
  const id=!ship.ambiguous&&resolve(ship);
  if(!id)return {owned:false,label:'Unverified ID'};
  const copies=snapshot.data.ships[id]?.copies;
  if(!copies)return {owned:false,label:'Unrecorded'};
  if(!copies.length)return {owned:false,label:'None owned'};
  const level=copies.reduce((max,copy)=>Math.max(max,copy.level??0),0);
  const label=copies.length===1?'Owned':'Owned ×'+copies.length;
  return {owned:true,label:level?label+(copies.length===1?' · Lv. ':' · Highest recorded Lv. ')+level:label};
}

export function pickerChoices(ships,{kind,query,ownedOnly,availableOnly,assigned,inUse,snapshot,resolve,limit=PICKER_BATCH}){
  const matches=searchCatalog(ships,query,['name','hull','tags','rarity','faction','sourceId'])
    .filter(ship=>compatible(ship,kind))
    .map(ship=>({ship,dock:dockRecord(ship,snapshot,resolve),taken:inUse.has(ship.id)&&ship.id!==assigned}))
    .filter(({dock,taken})=>(!ownedOnly||dock.owned)&&(!availableOnly||!taken));
  return {rows:matches.slice(0,limit),total:matches.length};
}
