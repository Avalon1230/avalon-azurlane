import {fleetTechnology,techProfile} from './fleet-tech.js';
import {escapeHtml as E} from './domain.js';
import {ownership,resolvedId,supportsRetrofit,supportsBreaks,awakeningCaps} from './account.js';
import {researchShip} from './research-ships.js';
import {acquisitionLabel,sections,workspace,completeRoster} from './account-batch.js';
import {collectionPlan} from './collection-plan.js';
import {registrationView} from './account-registration.js';
import {ACCOUNT_LEVEL_CAP} from './account-identities.js';

const label=(kind,id)=>(kind==='ships'?'GroupID ':'Equipment ID ')+id;
const number=n=>n.toLocaleString('en-US');
const copyText=(copy,i,showRetrofit)=>'Copy '+(i+1)+' · '+(copy.level?'Lv. '+copy.level:'Level unknown')+
  (showRetrofit?' · Retrofit '+(copy.retrofit===true?'complete':copy.retrofit===false?'incomplete':'unknown'):'')+
  (copy.oath===undefined?'':copy.oath?' · Oathed':' · No oath')+
  Object.entries({affinity:'Affinity',breaks:'Limit breaks',awakening:'Awakening cap',dev:'Dev',fate:'Fate'})
    .map(([key,title])=>copy[key]===undefined?'':' · '+title+' '+copy[key]).join('');
// Editorial titles can refer to a retrofit used for role planning. The
// inventory itself is grouped by the underlying ship, across all forms.
const displayName=row=>row?.name?.replace(/ \(Retrofit\)$/,'');
const total=(kind,entry)=>kind==='ships'?entry.copies.length:entry.quantity;
const summary=(kind,entry)=>!entry?'Unrecorded':!total(kind,entry)?'None recorded (0)':
  number(total(kind,entry))+(total(kind,entry)===1?' copy':' copies');
function editButton(kind,id,row){
  return '<button type="button" class="outline-btn compact" id="edit-'+kind+'-'+id+'" data-action="account-edit" data-kind="'+kind+
    '" data-id="'+id+'" aria-label="Edit inventory for '+E(row.name)+', '+label(kind,id)+'">Edit inventory</button>';
}
export function accountPanel(kind,item,identities,snapshot){
  const id=resolvedId(identities[kind],item);
  if(!id)return '<p class="inventory-note">Inventory unavailable · No unambiguous reviewed identity'+
    (item?.sourceId?' for '+E(label(kind,item.sourceId)):'')+'. <a class="text-link" href="#/account">Review saved IDs</a></p>';
  if(snapshot.error)return '<p role="alert" class="inventory-error">'+E(snapshot.error)+'</p>';
  const entry=snapshot.data[kind][id], ship=kind==='ships';
  return '<section class="inventory-panel" aria-label="Personal inventory"><div><span class="eyebrow">MY INVENTORY · '+label(kind,id)+
    '</span><strong>'+(ship?(entry?.copies.length?'Acquired':'Not acquired'):summary(kind,entry))+'</strong>'+
    (ship&&entry?.copies.length?'<ul>'+entry.copies.map((c,i)=>'<li>'+copyText(c,i,supportsRetrofit(id))+'</li>').join('')+'</ul>':'')+
    '<p>'+(ship?'Profile forms, stats and R&amp;D selections are references. Record your own levels'+
      (supportsRetrofit(id)?' and retrofit completion':'')+' here.':
      'Reported total includes equipped copies. Availability and enhancement are unknown.')+'</p>'+(ship?techProfile(id,snapshot.data):'')+'</div>'+editButton(kind,id,item)+'</section>';
}
export function gearReport(item,identities,snapshot){
  const id=resolvedId(identities.equipment,item);
  if(!id||snapshot.error)return 'Inventory unavailable';
  return 'Reported total · '+summary('equipment',snapshot.data.equipment[id]);
}
export function inventoryFilter(value,error,ship=false){
  const options=ship?[['all','All ships'],['owned','Acquired'],['missing','Not acquired']]:
    [['all','All records'],['owned','Owned'],['none','Confirmed none'],['unknown','Unrecorded']];
  return '<div class="inventory-filter"><label>Inventory <select id="inventory-filter" '+(error?'disabled':'')+'>'+
    options.map(([key,name])=>
      '<option value="'+key+'" '+(key===value?'selected':'')+'>'+name+'</option>').join('')+
    '</select></label><a class="text-link" href="#/account">Account Intelligence →</a>'+
    (error?'<span role="alert" class="inventory-error">'+E(error)+'</span>':'')+'</div>';
}
export function inventoryRows(kind,rows,value,identities,snapshot){
  if(value==='all'||snapshot.error)return rows;
  return rows.filter(item=>{
    const id=resolvedId(identities[kind],item);
    if(kind==='ships'&&value==='missing')return id&&!snapshot.data.ships[id]?.copies.length;
    return id&&ownership(kind,snapshot.data[kind][id])===value;
  });
}
export function inventoryBadge(kind,item,identities,snapshot){
  const id=resolvedId(identities[kind],item),entry=id&&snapshot.data[kind][id];
  if(!entry)return '';
  if(kind==='ships')return entry.copies.length?'Acquired':'Not acquired';
  return total(kind,entry)?'Owned · '+number(total(kind,entry)):'None · 0';
}
export function renderAccount(snapshot,identities,state=workspace()){
  const heading='<header class="page-heading"><div class="eyebrow">LOCAL RECORDS</div><h1>Account Intelligence</h1>'+
    '<p>Records stay in this browser. Select ships in Collection to update several at once. Acquired ships are available for fleet planning.</p></header>';
  if(snapshot.error)return heading+'<p role="alert" class="inventory-error">'+E(snapshot.error)+'</p>';
  const top=heading+'<nav class="account-nav" aria-label="Account sections">'+Object.entries(sections).map(([key,name])=>
    '<button id="account-'+key+'" data-action="register-section" data-section="'+key+'" '+(state.section===key?'aria-current="page"':'')+'>'+E(name)+'</button>').join('')+'</nav>';
  const backup='<div class="account-backup"><div><strong>Local backup</strong><p>Save an unencrypted copy of this account, including unresolved IDs. Clearing site data removes local records.</p></div>'+
    '<button type="button" data-action="account-export" class="outline-btn compact">Export JSON backup ↓</button></div>';
  if(state.section==='backup')return top+'<div class="account-page">'+backup+
    '<section class="account-list"><h2>Restore missing records</h2><p>Choose an AVALON account JSON backup to review. Only missing, resolved records can be added. Local records, fleet plans, loadouts and preferences stay intact.</p>'+
    '<label>Account backup <input id="account-file" type="file" accept=".json,application/json"></label><p role="alert" id="restore-error"></p></section></div>';
  if(state.section!=='overview')return top+registrationView(snapshot,identities,state);
  const {ships,equipment,acquisition={}}=snapshot.data;
  const copies=Object.values(ships).flatMap(x=>x.copies);
  const quantities=Object.values(equipment).map(x=>x.quantity);
  const owned=(values,noun)=>{
    const count=values.filter(Boolean).length;
    return number(count)+' '+noun+(count===1?'':'s')+' owned';
  };
  const missing=[];
  function list(kind,title,link){
    const rows=Object.entries(snapshot.data[kind]).map(([id,entry])=>{
      const row=identities[kind].get(id);
      const line='<li class="account-record"><div><strong>'+E(displayName(row)||'Unresolved '+(kind==='ships'?'ship':'item'))+'</strong>'+
        '<small>'+label(kind,id)+(row?.rarity?' · '+E(row.rarity):'')+'</small></div><div><b>'+summary(kind,entry)+'</b>'+
        (entry.copies||[]).map((copy,i)=>'<small>'+copyText(copy,i,supportsRetrofit(id)||copy.retrofit!==undefined)+'</small>').join('')+
        '</div>'+(row?editButton(kind,id,row):'')+'</li>';
      if(!row){missing.push(line);return '';}
      return line;
    }).join('');
    return '<section class="account-list"><header><h2>'+title+'</h2><a class="text-link" href="#/'+kind+'">'+link+' →</a></header>'+
      (rows?'<ul>'+rows+'</ul>':'<p>No matching records yet. Open a '+(kind==='ships'?'ship profile':'dossier')+' and choose Edit inventory.</p>')+'</section>';
  }
  const lists=list('ships','Ships','Ship Index')+list('equipment','Equipment','Browse equipment');
  const metric=(value,name,detail)=>'<div><dt>'+name+'</dt><dd>'+number(value)+'</dd><dd>'+detail+'</dd></div>';
  for(const [id,value] of Object.entries(acquisition)){
    if(!identities.ships.has(id))missing.push('<li class="account-record">Archive · GroupID '+id+' · '+acquisitionLabel(value)+'</li>');
  }

  const countText=(n,noun)=>number(n)+' '+noun+(n===1?'':'s');
  return top+'<div class="account-page"><dl class="account-metrics">'+
    metric(Object.values(ships).filter(x=>x.copies.length).length,'Acquired','Ships available for planning')+
    metric(copies.filter(c=>c.level).length,'Levels entered',copies.filter(c=>!c.level).length+' unknown')+
    metric(quantities.reduce((sum,q)=>sum+BigInt(q),0n),'Equipment copies',owned(quantities,'variant'))+
    metric(missing.length,'Unresolved','Included in totals')+'</dl>'+
    '<section class="account-list"><h2>Collection progress</h2><p>'+[...identities.ships.keys()].filter(id=>!ships[id]?.copies.length).length+' not acquired</p><p>'+
    copies.filter(c=>c.oath).length+' oathed · '+copies.filter(c=>c.oath===undefined).length+' oath unknown · '+
    countText(copies.filter(c=>c.retrofit).length,'completed retrofit')+' · '+countText(copies.filter(c=>c.dev!==undefined).length,'development level')+' recorded</p></section>'+
    collectionPlan(snapshot.data,identities.ships,completeRoster(identities.ships))+fleetTechnology(snapshot.data,identities.ships)+backup+
    (missing.length?'<section class="account-list account-unresolved"><h2>Unresolved records</h2><p>These IDs are missing or ambiguous in the current catalogs. Data is preserved. Retry the catalog to resolve them.</p>'+
      '<button type="button" class="outline-btn compact" data-action="sync-data">Retry catalogs</button><ul>'+missing.join('')+'</ul></section>':'')+
    lists+'<p>Levels and retrofit status are personal reports. Research planning, enhancement details, gear reservations and Fleet Tech contributions are separate and excluded from the totals.</p></div>';
}

export function copyFields(copy,i,id){
  const research=researchShip(id);
  const select=(key,label,options)=>'<label>'+label+'<select name="'+key+'"><option value="">Unknown</option>'+
    options.map(([value,name])=>'<option value="'+(typeof value==='boolean'?(value?'yes':'no'):value)+'" '+(copy[key]===value?'selected':'')+'>'+name+'</option>').join('')+'</select></label>';
  const numbers=(key,label,max)=>select(key,label,Array.from({length:max+1},(_,n)=>[n,n]));
  return '<fieldset data-copy="'+E(copy.id)+'"><legend>Copy '+(i+1)+'</legend><div class="copy-progress">'+
    '<label>Level (optional)<input name="level" inputmode="numeric" autocomplete="off" placeholder="1–'+ACCOUNT_LEVEL_CAP+'" value="'+(copy.level??'')+'"></label>'+
    '<label>Affinity<input name="affinity" inputmode="numeric" placeholder="0–200" value="'+(copy.affinity??'')+'"></label>'+
    select('oath','Oath',[[true,'Oathed'],[false,'No oath']])+
    (supportsRetrofit(id)?select('retrofit','Retrofit',[[true,'Complete'],[false,'Incomplete']]):'')+
    (supportsBreaks(id)?numbers('breaks','Limit breaks',3):'')+
    select('awakening','Awakening cap',awakeningCaps.map(n=>[n,n===100?'100 (base)':n]))+
    (research?numbers('dev','Development',30):'')+(research?.fateIds?.length===5?numbers('fate','Fate Simulation',5):'')+
    '</div><button type="button" class="ghost-btn danger" data-edit="remove" aria-label="Remove copy '+(i+1)+'">Remove</button></fieldset>';
}
export function accountEditor(kind,id,row,entry){
  const ship=kind==='ships';
  return '<form novalidate><div class="eyebrow">'+label(kind,id)+'</div><h2 id="inventory-title">'+E(displayName(row))+'</h2>'+
    '<p>Saved here · '+summary(kind,entry)+'</p>'+
    (ship?'<p>Leave unknown levels blank. We check the overall range of 1–'+ACCOUNT_LEVEL_CAP+' only. Form limits are unverified. Reference forms and R&amp;D plans do not change your record.</p>'+
      '<div id="account-copies">'+(entry?.copies||[]).map((copy,i)=>copyFields(copy,i,id)).join('')+'</div>'+
      '<button type="button" class="outline-btn compact" data-edit="add">'+(entry?.copies.length?'+ Add another copy':'+ Acquire')+'</button>':
      '<label>Reported quantity<input autofocus name="quantity" inputmode="numeric" autocomplete="off" placeholder="Whole number" value="'+(entry?.quantity??'')+'"></label>'+
      '<p>Count this exact variant, including equipped copies. Enhancement levels are unrecorded.</p>')+
    '<div class="editor-actions"><button type="button" class="ghost-btn" data-edit="none">'+(ship?'Not acquired':'Set to none')+'</button>'+
    (entry?'<button type="button" class="ghost-btn danger" data-edit="forget">Forget record</button>':'')+'</div>'+
    '<p id="inventory-error" class="inventory-error" role="alert" tabindex="-1"></p>'+
    '<div class="editor-actions"><button type="button" class="outline-btn compact" data-edit="cancel">Cancel</button>'+
    '<button type="submit" class="primary-btn compact">Save inventory</button></div></form>';
}
