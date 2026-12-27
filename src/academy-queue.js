// EN TechnologyConst.QUEUE_TOTAL_COUNT. Model a fresh queue, independent of Dock storage.
import {projects,conditions,labels} from './progression-data.js';
import {escapeHtml as E} from './domain.js';

const capacity=5;
const byId=new Map(projects.map(project=>[project[0],project]));
const plan=[];
const stock=new Map();
const fmt=n=>n.toLocaleString('en-US');
const duration=n=>[n>=60&&Math.floor(n/60)+'h',n%60&&n%60+'m'].filter(Boolean).join(' ');

export function queueTotals(ids){
  let minutes=0;
  const costs=new Map();
  const slots=ids.map(id=>{
    const [,series,code,time,level,task,items,prints]=byId.get(id);
    for(const [key,n] of items)costs.set(key,(costs.get(key)||0)+n);
    minutes+=time;
    return {series,code,time,level,task,prints,end:minutes};
  });
  return {minutes,costs,slots};
}

export function balance(required,value){
  if(!value)return '';
  if(!/^\d{1,9}$/.test(value))return 'Enter 0–999,999,999';
  const delta=Number(value)-required;
  return delta<0?'Short by '+fmt(-delta):fmt(delta)+' left';
}

export function queueButton(id,code){
  return '<button type="button" class="outline-btn compact" data-academy-add="'+id+'"'+
    (plan.length===capacity?' disabled':'')+'>Add to plan<span class="sr-only"> · '+E(code)+'</span></button>';
}

function queueRow({series,code,time,level,task,prints,end},index){
  const button=(action,title)=>'<button type="button" class="outline-btn compact" data-academy-edit="'+action+'" data-slot="'+index+
    '" aria-label="'+title+' '+E(code)+' in slot '+(index+1)+'">'+title+'</button>';
  return '<li><div><strong>'+E(code)+' · '+duration(time)+'</strong> · ends at +'+duration(end)+
    '<br><small>Series '+series+' · Lv. '+level+(prints.length?' · '+prints.map(id=>E(labels[id])).join(', '):'')+'</small>'+
    (task?'<p>Before queuing · '+E(conditions[task])+'</p>':'')+'</div><div class="academy-actions">'+
    (index?button('up','Move up'):'')+button('remove','Remove')+'</div></li>';
}

export function queueView(){
  const {minutes,costs,slots}=queueTotals(plan);
  return '<section class="academy-queue" aria-label="Research queue"><h3 tabindex="-1">Queue plan · '+plan.length+' / '+capacity+
    (minutes?' · '+duration(minutes):'')+'</h3>'+
    (plan.length===capacity?'<p>Plan full. Remove a project to add another.</p>':'')+
    (!plan.length?'<p>Add projects below to total time and materials. This plan resets on reload.</p>':
      '<p>From an empty queue, assuming back-to-back projects and completed missions. Filters leave your plan intact. Reload to reset.</p>'+
      '<button type="button" class="outline-btn compact" data-academy-edit="search">Find projects ↓</button>'+
      '<ol>'+slots.map(queueRow).join('')+'</ol>'+
      (costs.size?'<h3>Materials needed</h3><p>Enter available amounts to check your budget.</p><div class="plan-fields">'+
        [...costs].map(([key,n])=>'<label>'+fmt(n)+' × '+E(labels[key])+
          '<input inputmode="numeric" maxlength="9" placeholder="Available" data-academy-stock="'+key+'" value="'+E(stock.get(key)??'')+
          '" aria-label="'+E(labels[key])+' available, '+fmt(n)+' required"><span role="status">'+balance(n,stock.get(key))+'</span></label>').join('')+'</div>':
        '<p>No upfront cost</p>'))+'</section>';
}

export function editAcademyBudget(control){
  const key=Number(control.dataset.academyStock);
  const required=queueTotals(plan).costs.get(key);
  if(!required)return;
  stock.set(key,control.value);
  control.nextElementSibling.textContent=balance(required,control.value);
}

export function handleAcademyClick(event){
  const button=event.target.closest?.('[data-academy-add],[data-academy-edit]');
  if(!button)return;
  const queue=document.querySelector('.academy-queue');
  if(!queue)return;
  const {academyAdd,academyEdit,slot}=button.dataset;
  if(academyEdit==='search'){
    document.querySelector('[data-progress="query"]')?.select();
    return;
  }
  let focus;
  if(academyAdd){
    const id=Number(academyAdd);
    if(!byId.has(id))return;
    if(plan.length===capacity){
      queue.querySelector('h3').focus();
      return;
    }
    plan.push(id);
  }else{
    const i=Number(slot);
    if(!Number.isInteger(i)||i<0||i>=plan.length)return;
    if(academyEdit==='remove'){
      plan.splice(i,1);
      focus=Math.min(i,plan.length-1);
    }else if(academyEdit==='up'&&i>0){
      [plan[i],plan[i-1]]=[plan[i-1],plan[i]];
      focus=i-1;
    }else return;
  }
  queue.outerHTML=queueView();
  const updated=document.querySelector('.academy-queue');
  for(const add of document.querySelectorAll('[data-academy-add]')){
    add.disabled=plan.length===capacity;
  }
  const next=updated.querySelector('[data-academy-edit="'+academyEdit+'"][data-slot="'+focus+'"]');
  (next||updated.querySelector('h3')).focus();
}
