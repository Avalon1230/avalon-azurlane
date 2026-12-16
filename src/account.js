import {SHIP_GROUPS,EQUIPMENT_IDS,ACCOUNT_LEVEL_CAP,RETROFIT_GROUPS} from './account-identities.js';
import {SHIPS,EQUIPMENT} from './catalog.js';

export const ACCOUNT_KEY='avalon.azurlane.account.v1';
const decimal=/^[1-9]\d*$/;
const identity=id=>typeof id==='string'&&decimal.test(id)&&Number.isSafeInteger(Number(id));
const fields=(obj,allowed)=>obj!==null&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).every(k=>allowed.includes(k));
const dictionary=obj=>obj!==null&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).every(identity);
const whole=n=>Number.isSafeInteger(n)&&n>=0&&!Object.is(n,-0);
const empty=()=>({schemaVersion:1,revision:0,ships:{},equipment:{}});
const retrofits=new Set(RETROFIT_GROUPS.map(String));
export const supportsRetrofit=id=>retrofits.has(id);

// Capture aliases before the optional feed mutates the display arrays.
// Only IDs present in the independently checked projection can resolve.
function bindings(ids,builtins,prefix){
  const aliases=new Map(builtins.filter(row=>row.sourceId).map(row=>[row.sourceId,row.id]));
  return new Map(ids.map(String).map(id=>[id,aliases.get(id)??prefix+id]));
}
const verified={
  ships:bindings(SHIP_GROUPS,SHIPS,'lyc-'),
  equipment:bindings(EQUIPMENT_IDS,EQUIPMENT,'fer-')
};
export function catalogIdentities(ships,equipment){
  function index(kind,rows){
    const matched=new Map(), seen=new Map(), conflicts=new Set();
    for(const row of rows){
      const id=row.sourceId;
      if(!id)continue;
      if(seen.has(row.id)||matched.has(id)||row.ambiguous||verified[kind].get(id)!==row.id){
        conflicts.add(id);
        conflicts.add(seen.get(row.id));
      }
      seen.set(row.id,id);
      matched.set(id,row);
    }
    for(const id of conflicts)matched.delete(id);
    return matched;
  }
  return {ships:index('ships',ships),equipment:index('equipment',equipment)};
}
export function resolvedId(index,row){
  return row?.sourceId&&index.get(row.sourceId)?.id===row.id?row.sourceId:null;
}
export function ownership(kind,entry){
  if(!entry)return 'unknown';
  return (kind==='ships'?entry.copies.length:entry.quantity)>0?'owned':'none';
}
export function validAccount(data){
  if(!fields(data,['schemaVersion','revision','ships','equipment'])||data.schemaVersion!==1||
     !whole(data.revision)||!dictionary(data.ships)||!dictionary(data.equipment))return false;
  const seen=new Set();
  for(const [group,entry] of Object.entries(data.ships)){
    if(!fields(entry,['copies'])||!Array.isArray(entry.copies))return false;
    for(const copy of entry.copies){
      if(!fields(copy,['id','level','retrofit'])||typeof copy.id!=='string'||!/^[\w-]{1,96}$/.test(copy.id)||seen.has(copy.id))return false;
      if('level' in copy&&(!whole(copy.level)||!copy.level||copy.level>ACCOUNT_LEVEL_CAP))return false;
      if('retrofit' in copy&&(typeof copy.retrofit!=='boolean'||(verified.ships.has(group)&&!supportsRetrofit(group))))return false;
      seen.add(copy.id);
    }
  }
  return Object.values(data.equipment).every(entry=>fields(entry,['quantity'])&&whole(entry.quantity));
}
export function parseQuantity(value){
  if(typeof value!=='string'||!/^\d+$/.test(value)||!whole(Number(value)))
    throw Error('Enter a whole number from 0 to 9,007,199,254,740,991 using digits only.');
  return Number(value);
}
export function personalCopy(id,level,retrofit=''){
  const copy={id};
  if(level!==''){
    if(typeof level!=='string'||!decimal.test(level)||Number(level)>ACCOUNT_LEVEL_CAP)
      throw Error('Enter a level from 1 to '+ACCOUNT_LEVEL_CAP+' or leave it blank.');
    copy.level=Number(level);
  }
  if(!['','yes','no'].includes(retrofit))throw Error('Choose a retrofit status.');
  if(retrofit)copy.retrofit=retrofit==='yes';
  return copy;
}

const unavailable='Cannot access browser storage. Check site permissions and try again.';
const protectedData='The saved account is malformed or uses an unsupported format. Its original data is protected. Editing and backup are unavailable.';
export const conflict='Account changed in another tab. Review the latest records before editing again.';
export function readAccount(storage){
  let raw;
  try {raw=storage.getItem(ACCOUNT_KEY);}
  catch {return {error:unavailable,data:empty(),raw:null};}
  if(raw===null)return {data:empty(),raw,error:''};
  try {
    const data=JSON.parse(raw);
    // JSON.parse otherwise silently keeps the last duplicate member and
    // rounds certain fractional numbers. v1 strings cannot contain colons.
    if(validAccount(data)&&raw.split(':').length===JSON.stringify(data).split(':').length&&
       !/[0-9][.eE]/.test(raw.replace(/"(?:[^"\\]|\\.)*"/g,'')))return {data,raw,error:''};
  } catch { /* Keep the original string untouched. */ }
  return {error:protectedData,data:empty(),raw};
}

// The editor supplies a single replacement record. Removal is explicit.
// Re-read inside the exclusive lock, comparing the exact snapshot even after
// a reset or a same-revision replacement. Never retry a stale write.
export async function saveAccount({storage,locks,base,kind,id,entry,isCurrent}){
  const commit=()=>{
    const current=readAccount(storage);
    if(base.error||current.error)throw Error(base.error||current.error);
    if(current.raw!==base.raw||current.data.revision!==base.data.revision||!isCurrent())throw Error(conflict);
    if(!Object.hasOwn(verified,kind)||!verified[kind].has(id))throw Error('Unverified identity. Nothing saved.');
    const next=current.data;
    if(entry===null)delete next[kind][id];
    else next[kind][id]=entry;
    next.revision++;
    if(!validAccount(next))throw Error('Invalid account change. Nothing saved.');
    const raw=JSON.stringify(next);
    try {storage.setItem(ACCOUNT_KEY,raw);}
    catch {throw Error('Could not save. Check available space and browser permissions. Your draft is still open.');}
    if(readAccount(storage).raw!==raw)throw Error(conflict);
    return {data:next,raw,error:''};
  };
  return locks?.request?locks.request(ACCOUNT_KEY,{mode:'exclusive'},commit):commit();
}
export function accountBackup(snapshot){
  if(snapshot.error||!validAccount(snapshot.data))throw Error(protectedData);
  return JSON.stringify({app:'avalon-azurlane',kind:'account',format:1,
    exportedAt:new Date().toISOString(),account:snapshot.data},null,2);
}
