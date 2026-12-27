import {escapeHtml as E} from './domain.js';
import {collectionGoals} from './collection-plan.js';
import {renderShipRosterTile} from './ship-roster.js';
import {researchShip} from './research-ships.js';
import {SHIP_GROUPS,EQUIPMENT_IDS} from './account-identities.js';
import {ACCOUNT_KEY,saveBatch,conflict} from './account.js';
import {workspace,roster,filteredRows,selectVisible,sectionModes,modes,acquisitionLabel,ownershipLabel,
  completeRoster,inverse,planBatch,planRestore} from './account-batch.js';

const button=(action,label,extra='')=>'<button class="outline-btn compact" id="reg-'+action+'" data-register="'+action+'" '+extra+'>'+label+'</button>';
function select(key,label,items,value,attr=''){
  return '<label>'+label+'<select id="reg-'+key+'" '+attr+'>'+items.map(([k,v])=>
    '<option value="'+E(k)+'" '+(k===value?'selected':'')+'>'+E(v)+'</option>').join('')+'</select></label>';
}
function batchFields(state){
  if(state.mode==='quantity')return '<label>Exact quantity per variant<input id="reg-quantity" inputmode="numeric" value="'+E(state.quantity)+'" placeholder="Including equipped"></label>';
  if(!['collect','owned','unowned','level'].includes(state.mode))return '';
  return '<label>'+(state.mode==='level'?'Missing level':'Starting level (optional)')+
    '<input list="level-presets" id="reg-level" inputmode="numeric" value="'+E(state.level)+'" placeholder="1–125"></label>'+
    '<datalist id="level-presets">'+[1,70,100,105,110,115,120,125].map(n=>'<option value="'+n+'"></option>').join('')+'</datalist>';
}
const hints={
  collect:'Selected ships become available in Fleet Lab. Saved progress takes priority over the starting level.',
  remove:'Remove selected ships from fleet availability. Acquiring them again restores their progress.',
  acquired:'Record selected ships as acquired. This leaves My Dock unchanged.',
  unacquired:'Record selected ships as unacquired. This leaves My Dock unchanged.',
  missing:'Check missing ships. Every other visible ship will be marked acquired.',
  forget:'Return selected histories to Unrecorded. Copies and levels stay intact.',
  owned:'Add one copy for each selected group without an owned copy. Existing copies stay intact.',
  none:'Mark selected groups as not owned. Groups with saved copies are protected.',
  unowned:'Check unowned ships. All other visible groups without copies will receive one copy each. Existing copies stay intact.',
  level:'Only a single owned copy with no level can be updated. Edit duplicates individually.',
  quantity:'Replace the reported total for each selected variant, including equipped items. Review reductions before saving.'
};
export function registrationView(snapshot,identities,state){
  const {section,mode,filters,selected,view}=state;
  const data=snapshot.data,gear=section==='equipment',grid=!gear&&view==='grid';
  const privateView=Boolean(filters.status||filters.ownership||filters.history||filters.goal);
  const rows=roster(identities,section),visible=filteredRows(rows,filters,data);
  const full=gear?identities.equipment.size===EQUIPMENT_IDS.length:completeRoster(identities.ships);
  const filter=(key,label,values=[...new Set(rows.map(row=>row[key]).filter(Boolean))].sort())=>
    select(key,label,[['','All'],...values.map(v=>[v,v])],filters[key],'data-roster-filter="'+key+'"');
  const controls='<div class="reg-filters"><label>Search<input type="search" id="reg-query" placeholder="Name or ID" value="'+E(filters.query||'')+'"></label>'+
    (section==='research'?'':filter('category','Category'))+filter('faction','Faction')+(gear?'':filter('hull','Hull'))+filter('rarity','Rarity')+
    (gear?'':filter('status','Collection',['Acquired','Not acquired']))+
    (gear?'':select('goal','Collection task',[['','All'],...Object.entries(collectionGoals).filter(([key])=>['missing','levels'].includes(key)).map(([k,v])=>[k,v.label])],filters.goal,'data-roster-filter="goal"'))+
    button('reset','Reset filters')+'</div>';
  const visibleIds=new Set(visible.map(row=>row.id));
  const hidden=[...selected].filter(id=>!visibleIds.has(id)).length;
  const count='<b id="reg-count" role="status">'+selected.size+' selected'+(hidden?' ('+hidden+' hidden)':'')+' · '+visible.length+' visible</b>';
  const tools='<div class="reg-tools">'+count+button('all','Select all visible')+button('invert','Invert visible')+button('clear','Clear selection')+
    (gear?'':button('view',grid?'Compact table':'Portrait grid'))+'</div>';
  const renderRow=({id,name,item,hull,rarity,faction})=>{
    const entry=data.ships[id],copies=entry?.copies||[],owned=copies.length>0;
    const checked=selected.has(id)?'checked':'';
    const quick=!gear&&!owned&&!entry?.parked;
    const edit=entry?.parked&&!gear?'<small>Select to restore progress</small>':'<button class="reg-edit" id="edit-'+(gear?'equipment':'ships')+'-'+id+'" data-kind="'+(gear?'equipment':'ships')+
      '" data-action="account-edit" data-id="'+id+'" data-quick="'+quick+'" aria-label="'+(quick?'Acquire':'Edit')+' · '+E(name)+'">'+
      (quick?'+ Acquire':gear?'Edit total':'Progress')+'</button>';
    const pick='<input type="checkbox" data-pick="'+id+'" '+checked+' aria-label="Select '+E(name)+' · '+id+'">';
    const facts='<small>'+E([faction,hull,rarity,id].filter(Boolean).join(' · '))+'</small>';
    const research=!gear&&researchShip(id);
    const copySummary=c=>(c.level?'Lv. '+c.level:'Level unknown')+(research?' · Dev '+(c.dev??'unknown'):'')+
      (research?.fateIds?.length===5?' · Fate '+(c.fate??'unknown'):'');
    const info=gear?'<span>Quantity · '+(data.equipment[id]?.quantity??'Unrecorded')+'</span>':
      '<span>'+(owned?'Acquired':'Not acquired')+
      (owned?'<small>'+copies.map(copySummary).join(' / ')+'</small>':'')+'</span>';
    if(grid)return '<li>'+renderShipRosterTile(item,{local:privateView})+
      '<label>'+pick+' Select</label>'+facts+info+edit+'</li>';
    return '<tr><td>'+pick+'</td><td><a class="text-link" href="#/'+(gear?'equipment':'ships')+'/'+id+'">'+E(name)+'</a>'+facts+'</td>'+
      '<td><div class="reg-status">'+info+'</div></td><td>'+edit+'</td></tr>';
  };
  const results=visible.map(renderRow).join('');
  return '<div class="account-page registration">'+(section==='research'?'<p>Personal PR and DR progress belongs to each copy. Use the ship profile for reference stats, mission timers and plans.</p>':'')+
    (!full?'<p class="inventory-error">Partial catalog · only resolved records are shown. '+(gear?'':'Inverse mode is unavailable. ')+
      '<button class="inline-action" data-action="sync-data">Retry catalogs</button></p>':'')+
    controls+'<div class="reg-batch"><div class="reg-fields">'+select('mode','Register',(gear?sectionModes.equipment:['collect','remove','level']).map(k=>[k,modes[k]]),mode)+batchFields(state)+
    '<button id="reg-preview" class="primary-btn compact" data-register="preview" '+(inverse(mode)&&!full?'disabled':'')+'>Review changes</button></div>'+
    '<p>'+hints[mode]+'</p>'+tools+'<p class="inventory-error" id="reg-error" tabindex="-1" role="alert"></p></div>'+
    (visible.length>12?'<button class="reg-return" data-register="return" '+(selected.size?'':'hidden')+'>'+selected.size+' selected · Review ↑</button>':'')+
    (!results?'<p>No matching records. Check filters or retry the catalog.</p>':grid?
      (privateView?'<p>Personal filters use local hull labels to keep your selection private.</p>':'')+'<ul class="reg-grid">'+results+'</ul>':
      '<table class="reg-table"><thead><tr><th>Pick</th><th>'+(gear?'Variant':'Ship')+'</th><th>'+(gear?'Reported total':'Collection')+'</th><th>Inventory</th></tr></thead><tbody>'+results+'</tbody></table>')+'</div>';
}

function review(plan,trigger,options){
  const {changes,skipped,title,scope}=plan;
  const summary=changes.length+(changes.length===1?' change':' changes');
  const list=rows=>'<ul>'+rows.map(r=>'<li><strong>'+E(r.name)+' · '+r.id+'</strong><br>'+E(r.reason)+'</li>').join('')+'</ul>';
  const dialog=document.createElement('dialog');
  dialog.id='inventory-dialog';
  dialog.setAttribute('aria-labelledby','review-title');
  dialog.innerHTML='<h2 id="review-title">'+E(title)+'</h2><p>'+E(scope)+'</p><strong>'+summary+' · '+skipped.length+' skipped</strong>'+
    '<div class="review-list" tabindex="0" role="region" aria-label="Record details">'+(skipped.length?'<details open><summary>Skipped or protected</summary>'+list(skipped)+'</details>':'')+list(changes)+'</div>'+
    '<p id="review-error" class="inventory-error" tabindex="-1" role="alert"></p><div class="editor-actions">'+
    '<button autofocus class="outline-btn compact" id="review-cancel">Cancel</button>'+
    '<button class="primary-btn compact" id="review-confirm" '+(changes.length?'':'disabled')+'>Confirm '+summary+'</button></div>';
  let busy=false,stale=false;
  const confirm=dialog.querySelector('#review-confirm');
  function error(message){
    const notice=dialog.querySelector('#review-error');
    notice.textContent=message;
    notice.focus();
  }
  function storageEvent(event){
    if(event.key!==null&&event.key!==ACCOUNT_KEY)return;
    stale=true;
    confirm.disabled=true;
    error(conflict);
  }
  function close(){
    if(busy)return;
    window.removeEventListener('storage',storageEvent);
    dialog.close();
    dialog.remove();
    (document.getElementById(trigger.id)||document.getElementById('app-content'))?.focus({preventScroll:true});
  }
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  dialog.addEventListener('keydown',event=>event.stopPropagation());
  dialog.querySelector('#review-cancel').onclick=close;
  confirm.onclick=async()=>{
    if(busy||stale)return;
    busy=true;
    confirm.disabled=true;
    try{
      await saveBatch({...options,locks:navigator.locks,changes,isCurrent:()=>!stale&&options.isCurrent()});
      options.changed(summary+' saved on this device.');
      busy=false;
      close();
    }catch(e){busy=false;confirm.disabled=stale;error(e.message);}
  };
  document.body.append(dialog);
  window.addEventListener('storage',storageEvent);
  dialog.showModal();
}

export function registrationController({catalog,snapshot,storage,render,changed}){
  const state=workspace();
  const refresh=target=>{
    const caret=target.selectionStart;
    render();
    const next=document.getElementById(target.id);
    next?.focus({preventScroll:true});
    if(caret!=null)next?.setSelectionRange(caret,caret);
  };
  async function preview(trigger,file){
    const base=snapshot(),identities=catalog();
    try{
      if(file)document.getElementById('restore-error').textContent='';
      const plan=file?planRestore(base,identities,await file.text()):planBatch(base,identities,state);
      if(!trigger.isConnected||catalog()!==identities)throw Error('Catalog changed. Review the roster again.');
      review(plan,trigger,{base,storage,isCurrent:()=>catalog()===identities,changed:message=>{
        state.selected.clear();
        state.level=state.quantity='';
        changed(message);
      }});
    }catch(e){
      const message=document.getElementById(file?'restore-error':'reg-error');
      if(message){message.textContent=e.message;message.focus();}
    }
  }
  function updateSelection(){
    const controls=document.querySelectorAll('[data-pick]');
    for(const input of controls)input.checked=state.selected.has(input.dataset.pick);
    const hidden=state.selected.size-[...controls].filter(input=>input.checked).length;
    document.getElementById('reg-count').textContent=state.selected.size+' selected'+(hidden?' ('+hidden+' hidden)':'')+' · '+controls.length+' visible';
    const back=document.querySelector('.reg-return');
    if(back){
      back.hidden=!state.selected.size;
      back.textContent=state.selected.size+' selected · Review ↑';
    }
    document.getElementById('reg-error').textContent='';
  }
  document.addEventListener('click',({target})=>{
    const goal=target.closest('[data-collection-goal]')?.dataset.collectionGoal;
    if(goal&&Object.hasOwn(collectionGoals,goal)){
      Object.assign(state,workspace(collectionGoals[goal].section));
      state.filters.goal=goal;
      render();
      document.getElementById('reg-goal')?.focus();
      return;
    }
    const action=target.dataset.register;
    if(target.dataset.action==='register-section'){
      if(state.section!==target.dataset.section)Object.assign(state,workspace(target.dataset.section));
      refresh(target);
    }
    if(!action)return;
    if(action==='return'){
      const preview=document.getElementById('reg-preview');
      preview.focus({preventScroll:true});
      preview.scrollIntoView({block:'center'});
      return;
    }
    if(action==='preview')return void preview(target);
    if(action==='view')state.view=state.view==='grid'?'table':'grid';
    else if(action==='reset'){state.filters={};}
    else{
      const ids=[...document.querySelectorAll('[data-pick]')].map(input=>input.dataset.pick);
      state.selected=selectVisible(state.selected,ids,action);
      return updateSelection();
    }
    refresh(target);
  });
  document.addEventListener('change',({target})=>{
    const {pick,rosterFilter}=target.dataset;
    if(pick){
      if(target.checked)state.selected.add(pick);else state.selected.delete(pick);
      return updateSelection();
    }
    if(target.id==='account-file'&&target.files.length){
      void preview(target,target.files[0]);
      target.value='';
      return;
    }
    if(rosterFilter)state.filters[rosterFilter]=target.value;
    else if(target.id==='reg-mode')state.mode=target.value;
    else return;
    refresh(target);
  });
  document.addEventListener('input',({target})=>{
    if(target.id==='reg-query'){
      state.filters.query=target.value;
      refresh(target);
    }
    if(target.id==='reg-level')state.level=target.value;
    if(target.id==='reg-quantity')state.quantity=target.value;
  });
  return state;
}
