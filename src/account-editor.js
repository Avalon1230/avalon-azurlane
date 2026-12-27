import {ACCOUNT_KEY,conflict,copyDraft,parseQuantity,saveAccount,newCopyId,accountBackup} from './account.js';
import {accountEditor,copyFields} from './account-view.js';

export function downloadAccount(snapshot){
  const blob=new Blob([accountBackup(snapshot)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='avalon-account-v1.json';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}

// Keep the native modal outside the re-rendered page. Async feed updates,
// quota errors and cross-tab events must never discard an in-progress draft.
export function editAccount({trigger,kind,id,base,storage,resolve,changed}){
  const row=resolve();
  if(!row||base.error)return;
  const saved=base.data[kind][id], ship=kind==='ships';
  const previous=saved?.parked?{copies:saved.parked}:saved;
  const dialog=document.createElement('dialog');
  dialog.id='inventory-dialog';
  dialog.setAttribute('aria-labelledby','inventory-title');
  dialog.innerHTML=accountEditor(kind,id,row,previous);
  if(saved?.parked)dialog.querySelector('p').textContent='Not acquired. Save to restore this ship and its progress.';
  const form=dialog.querySelector('form'), copies=form.querySelector('#account-copies');
  function updateProgressControls(){
    if(!ship)return;
    const add=form.querySelector('[data-edit=add]');
    const advanced=form.querySelector('.additional-progress');
    const count=copies.children.length;
    if(count&&!advanced){
      const details=document.createElement('details');
      details.className='additional-progress';
      details.innerHTML='<summary>Additional copies</summary>';
      add.replaceWith(details);
      details.append(add);
    }else if(!count&&advanced)advanced.replaceWith(add);
    add.textContent=count?'+ Add another copy':'+ Acquire';
    for(const [index,group] of Array.from(copies.children).entries()){
      group.querySelector('legend').textContent=count===1?'Progress':'Copy '+(index+1);
      group.querySelector('[data-edit=remove]').hidden=count===1;
    }
  }
  updateProgressControls();
  let stale=false,saving=false,serial=previous?.copies?.length??0;
  const error=message=>{
    const el=form.querySelector('#inventory-error');
    el.textContent=message;
    el.focus();
  };
  const onStorage=event=>{
    if(event.key===ACCOUNT_KEY||event.key===null){
      stale=true;
      error(conflict);
    }
  };
  const finish=()=>{
    window.removeEventListener('storage',onStorage);
    dialog.close();
    dialog.remove();
    const opener=document.getElementById(trigger.id);
    (opener||document.querySelector('.detail-panel .icon-btn')||document.querySelector('#app-content'))?.focus({preventScroll:true});
  };
  function draft(){
    if(!ship)return {quantity:parseQuantity(form.elements.quantity.value)};
    const list=Array.from(copies.children,group=>copyDraft(id,group.dataset.copy,
      Object.fromEntries([...group.querySelectorAll('[name]')].map(el=>[el.name,el.value]))));
    if(!list.length&&!(previous?.copies.length))throw Error('Add a copy or choose Set to none.');
    return {copies:list};
  }
  async function save(action){
    if(saving)return;
    try{
      if(stale)throw Error(conflict);
      const entry=action==='forget'?null:action==='none'?(ship?{copies:[],...(previous?.copies.length?{parked:previous.copies}:{})}:{quantity:0}):draft();
      const lowerQuantity=!ship&&previous&&entry&&entry.quantity<previous.quantity;
      if(action==='forget'&&!confirm('Forget inventory and personal progress for '+row.name+'? This also clears its collection status.'))return;
      if(action==='none'&&ship&&previous?.copies.length&&
        !confirm('Remove all '+previous.copies.length+' saved copies of '+row.name+' from fleet availability? Progress will be retained.'))return;
      if(ship&&action==='edit'&&previous?.copies.some(copy=>{
        const saved=entry.copies.find(c=>c.id===copy.id);
        return saved&&Object.keys(copy).some(key=>saved[key]!==copy[key]);
      })&&!confirm('Replace or clear previously recorded progress for '+row.name+'?'))return;
      if(lowerQuantity&&!confirm('Reduce '+row.name+' from '+previous.quantity+' to '+entry.quantity+' copies?'))return;
      saving=true;
      form.inert=true;
      await saveAccount({storage,locks:navigator.locks,base,kind,id,entry,
        isCurrent:()=>!stale&&resolve()?.id===row.id});
      changed(entry===null?'Record forgotten. Ownership is unknown.':'Inventory saved on this device.');
      finish();
    }catch(e){
      saving=false;
      form.inert=false;
      error(e.message);
    }
  }
  form.addEventListener('input',()=>{
    if(!stale)form.querySelector('#inventory-error').textContent='';
  });
  form.addEventListener('submit',event=>{event.preventDefault();void save('edit');});
  form.addEventListener('click',event=>{
    const action=event.target.dataset.edit;
    if(!action||saving)return;
    if(action==='cancel')return finish();
    if(action==='add'){
      copies.insertAdjacentHTML('beforeend',copyFields({id:newCopyId()},serial++,id));
      updateProgressControls();
      copies.lastElementChild.querySelector('input').focus();
    }else if(action==='remove'){
      const group=event.target.closest('fieldset');
      if(!confirm('Remove '+group.querySelector('legend').textContent+' of '+row.name+' when you save?'))return;
      group.remove();
      updateProgressControls();
      form.querySelector('[data-edit="add"]').focus();
    }else if(action==='none'||action==='forget')void save(action);
  });
  dialog.addEventListener('cancel',event=>{event.preventDefault();if(!saving)finish();});
  dialog.addEventListener('keydown',event=>event.stopPropagation());
  document.body.append(dialog);
  window.addEventListener('storage',onStorage);
  dialog.showModal();
  if(ship&&trigger.dataset.quick==='true'&&!previous?.copies.length)form.querySelector('[data-edit=add]').click();
}
