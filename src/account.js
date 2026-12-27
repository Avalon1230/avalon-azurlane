import {SHIP_GROUPS,EQUIPMENT_IDS,ACCOUNT_LEVEL_CAP,RETROFIT_GROUPS} from './account-identities.js';
import {SHIPS,EQUIPMENT} from './catalog.js';
import {researchShip} from './research-ships.js';

export const ACCOUNT_KEY='avalon.azurlane.account.v1';
const decimal=/^[1-9]\d*$/;
const identity=id=>typeof id==='string'&&decimal.test(id)&&Number.isSafeInteger(Number(id));
const fields=(obj,allowed)=>obj!==null&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).every(k=>allowed.includes(k));
const dictionary=obj=>obj!==null&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).every(identity);
const whole=n=>Number.isSafeInteger(n)&&n>=0&&!Object.is(n,-0);
const empty=()=>({schemaVersion:1,revision:0,ships:{},equipment:{}});
const retrofits=new Set(RETROFIT_GROUPS.map(String));
export const supportsRetrofit=id=>retrofits.has(id);
// The three Bulins lack a four-form chain in the reviewed client.
export const supportsBreaks=id=>verified.ships.has(id)&&!researchShip(id)&&!['10000','10001','10002'].includes(id);
export const awakeningCaps=[100,105,110,115,120,125];
export function newCopyId(){
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
}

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
  if(!fields(data,['schemaVersion','revision','ships','equipment','acquisition'])||data.schemaVersion!==1||
     !whole(data.revision)||!dictionary(data.ships)||!dictionary(data.equipment))return false;
  if('acquisition' in data&&(!dictionary(data.acquisition)||Object.values(data.acquisition).some(v=>typeof v!=='boolean')))return false;
  const seen=new Set();
  for(const [group,entry] of Object.entries(data.ships)){
    if(!fields(entry,['copies','parked'])||!Array.isArray(entry.copies))return false;
    if('parked' in entry&&(!Array.isArray(entry.parked)||entry.copies.length||!entry.parked.length))return false;
    for(const copy of entry.parked??entry.copies){
      if(!fields(copy,['id','level','retrofit','oath','affinity','breaks','awakening','dev','fate'])||
        typeof copy.id!=='string'||!/^[\w-]{1,96}$/.test(copy.id)||seen.has(copy.id))return false;
      if('level' in copy&&(!whole(copy.level)||!copy.level||copy.level>ACCOUNT_LEVEL_CAP))return false;
      if('retrofit' in copy&&(typeof copy.retrofit!=='boolean'||(verified.ships.has(group)&&!supportsRetrofit(group))))return false;
      if(!validProgress(group,copy))return false;
      seen.add(copy.id);
    }
  }
  return Object.values(data.equipment).every(entry=>fields(entry,['quantity'])&&whole(entry.quantity));
}
function validProgress(group,copy){
  const research=researchShip(group), known=verified.ships.has(group);
  if('oath' in copy&&typeof copy.oath!=='boolean')return false;
  if('affinity' in copy&&(!whole(copy.affinity)||copy.affinity>200))return false;
  if('breaks' in copy&&(!whole(copy.breaks)||copy.breaks>3||(known&&!supportsBreaks(group))))return false;
  if('awakening' in copy&&!awakeningCaps.includes(copy.awakening))return false;
  if('dev' in copy&&(!whole(copy.dev)||copy.dev>30||(known&&!research)))return false;
  if('fate' in copy&&(!whole(copy.fate)||copy.fate>5||(known&&research?.fateIds?.length!==5)||
    (copy.fate>0&&'dev' in copy&&copy.dev!==30)))return false;
  return true;
}
export function copyDraft(group,id,values){
  const copy=personalCopy(id,values.level,values.retrofit);
  if(values.oath){
    if(!['yes','no'].includes(values.oath))throw Error('Choose an oath status.');
    copy.oath=values.oath==='yes';
  }
  for(const key of ['affinity','breaks','awakening','dev','fate']){
    if(!values[key])continue;
    if(!/^\d+$/.test(values[key]))throw Error('Use whole numbers for personal progress.');
    copy[key]=Number(values[key]);
  }
  if(copy.affinity>200)throw Error('Enter affinity from 0 to 200 or leave it blank.');
  if(!validProgress(group,copy))throw Error('Check the progression fields. Positive Fate requires Dev 30 when Dev is recorded.');
  return copy;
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
function strictJSON(raw){
  const data=JSON.parse(raw);
  // Count object members outside strings (timestamps contain colons). Duplicate
  // keys, including escaped spellings, disappear on a JSON round trip.
  const tokens=s=>s.replace(/"(?:[^"\\]|\\.)*"/g,'');
  const source=tokens(raw);
  if(source.split(':').length!==tokens(JSON.stringify(data)).split(':').length||/[0-9][.eE]/.test(source))
    throw Error('Duplicate fields or non-integer numbers.');
  return data;
}
export function parseBackup(raw){
  try{
    const file=strictJSON(raw);
    if(fields(file,['app','kind','format','exportedAt','account'])&&file.app==='avalon-azurlane'&&
      file.kind==='account'&&file.format===1&&typeof file.exportedAt==='string'&&
      new Date(file.exportedAt).toISOString()===file.exportedAt&&validAccount(file.account))return {...file,account:reconcile(file.account)};
  }catch{ /* Never partially import a malformed file. */ }
  throw Error('Invalid or unsupported AVALON account backup. Nothing saved.');
}
// Project legacy history into the fleet's existing ship index without writing on read.
function reconcile(data){
  const used=new Set(Object.values(data.ships).flatMap(e=>(e.parked??e.copies).map(c=>c.id)));
  for(const [id,acquired] of Object.entries(data.acquisition??{})){
    if(!verified.ships.has(id)||!acquired||data.ships[id]?.copies.length||data.ships[id]?.parked)continue;
    let key='archive-'+id;
    for(let n=1;used.has(key);n++)key='archive-'+id+'-'+n;
    data.ships[id]={copies:[{id:key}]};
  }
  for(const [id,entry] of Object.entries(data.ships)){
    if(verified.ships.has(id)&&Object.hasOwn(data.acquisition??{},id))data.acquisition[id]=!!entry.copies.length;
  }
  return data;
}
export function readAccount(storage){
  let raw;
  try {raw=storage.getItem(ACCOUNT_KEY);}
  catch {return {error:unavailable,data:empty(),raw:null};}
  if(raw===null)return {data:empty(),raw,error:''};
  try {
    const data=strictJSON(raw);
    if(validAccount(data))return {data:reconcile(data),raw,error:''};
  } catch { /* Keep the original string untouched. */ }
  return {error:protectedData,data:empty(),raw};
}

// Only the individual editor may remove a record or replace recorded copies.
export function saveAccount({kind,id,entry,...options}){
  return transact(options,next=>{
    if(!Object.hasOwn(verified,kind)||!verified[kind].has(id))throw Error('Unverified identity. Nothing saved.');
    if(kind==='ships'){
      if(entry===null)delete next.acquisition?.[id];
      else (next.acquisition??={})[id]=!!entry.copies.length;
    }
    if(entry===null)delete next[kind][id];
    else next[kind][id]=entry;
  });
}
export function saveBatch({changes,...options}){
  return transact(options,next=>{
    if(!changes.length)throw Error('No changes to save.');
    for(const {kind,id,entry,collection} of changes){
      const index=kind==='acquisition'?'ships':kind;
      if(!Object.hasOwn(verified,index)||!verified[index].has(id))throw Error('Unverified identity. Nothing saved.');
      if(kind==='acquisition'){
        if(entry===null)delete next.acquisition?.[id];
        else (next.acquisition??={})[id]=entry;
        continue;
      }
      const previous=next[kind][id];
      if(collection&&kind==='ships')(next.acquisition??={})[id]=!!entry.copies.length;
      if(kind==='ships'&&previous?.copies?.length&&!entry.copies.length&&
        JSON.stringify(entry.parked)===JSON.stringify(previous.copies)){
        next.ships[id]=entry;
        (next.acquisition??={})[id]=false;
        continue;
      }
      if(previous?.copies?.length){
        const [copy]=previous.copies;
        if(previous.copies.length!==1||copy.level!==undefined||entry.copies.length!==1||
          JSON.stringify({...copy,level:entry.copies[0].level})!==JSON.stringify(entry.copies[0]))
          throw Error('Edit existing copies individually.');
      }
      next[kind][id]=entry;
    }
  });
}
// Re-read inside the exclusive lock, comparing the exact snapshot even after
// a reset or a same-revision replacement. Never retry a stale write.
async function transact({storage,locks,base,isCurrent},apply){
  const commit=()=>{
    const current=readAccount(storage);
    if(base.error||current.error)throw Error(base.error||current.error);
    if(current.raw!==base.raw||current.data.revision!==base.data.revision||!isCurrent())throw Error(conflict);
    const next=current.data;
    apply(next);
    reconcile(next);
    next.revision++;
    if(!validAccount(next))throw Error('Invalid account change. Nothing saved.');
    const raw=JSON.stringify(next);
    try {storage.setItem(ACCOUNT_KEY,raw);}
    catch {throw Error('Could not save. Check available space and browser permissions. Your draft is still open.');}
    if(readAccount(storage).raw!==raw)throw Error(conflict);
    return {data:next,raw,error:''};
  };
  if(!locks?.request)return commit();
  // A queued renderer can still read its old localStorage bytes after the
  // preceding exclusive lock was released. Remember contention at submission,
  // before waiting on the account queue. Only the holder may commit. Both
  // outcomes stay ordered with account readers and writers on the original lock.
  return locks.request(ACCOUNT_KEY+':writer',{mode:'exclusive',ifAvailable:true},writer=>
    locks.request(ACCOUNT_KEY,{mode:'exclusive'},()=>{
      if(!writer)throw Error(conflict);
      return commit();
    }));
}
export function accountBackup(snapshot){
  if(snapshot.error||!validAccount(snapshot.data))throw Error(protectedData);
  return JSON.stringify({app:'avalon-azurlane',kind:'account',format:1,
    exportedAt:new Date().toISOString(),account:snapshot.data},null,2);
}
