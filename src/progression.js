import {conditions,labels,projects,meta} from './progression-data.js';
import {escapeHtml as E} from './domain.js';
import {queueView,queueButton} from './academy-queue.js';
export {handleAcademyClick,editAcademyBudget} from './academy-queue.js';

const fmt=n=>n.toLocaleString('en-US');
const cost=items=>items.map(([id,n])=>fmt(n)+' × '+E(labels[id])).join(' · ');
const names={cannon:'Firepower',air:'Aviation',torpedo:'Torpedo',reload:'Reload'};
const options=(pairs,value)=>pairs.map(([key,label])=>'<option value="'+E(key)+'"'+(String(key)===String(value)?' selected':'')+'>'+E(label)+'</option>').join('');
const select=(key,title,pairs,value)=>'<label>'+title+'<select data-progress="'+key+'">'+options(pairs,value)+'</select></label>';
const input=(key,title,value,attrs)=>'<label>'+title+'<input data-progress="'+key+'" value="'+E(value)+'" '+attrs+'></label>';
const wiki=(page,title)=>'<a class="text-link" rel="noopener noreferrer" target="_blank" href="https://azurlane.koumakan.jp/wiki/'+page+'">'+title+' ↗</a>';
const numeric=(s,max)=>/^\d+$/.test(s)&&Number(s)<=max;
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
export const plans={tab:'academy',series:'9',query:'',budget:'any',minutes:'',level:'',ship:'970701',copy:'0',points:'',breaks:'',tracks:{}};
export function academyRows(p){
  const result=new Map();
  for(const [id,series,code,minutes,level,task,items,prints] of projects){
    if(p.series!=='all'&&series!==Number(p.series))continue;
    if(p.minutes&&minutes>Number(p.minutes)||p.level&&level>Number(p.level))continue;
    if(p.budget==='free'&&items.length||p.budget==='cubes'&&items.some(([id])=>id===20001))continue;
    const target=prints.map(id=>labels[id]).join(', ');
    if(!fold([code,target,...items.map(([id])=>labels[id]),conditions[task]].join(' ')).includes(fold(p.query.trim())))continue;
    const row={series,code,minutes,level,task,items,target};
    result.set(JSON.stringify(row),{...row,id});
  }
  return [...result.values()].sort((a,b)=>a.minutes-b.minutes||b.series-a.series||a.code.localeCompare(b.code));
}
export function academyResults(p){
  if(p.level&&!numeric(p.level,999)||p.minutes&&!numeric(p.minutes,99999))return '<p role="alert">Enter whole, non-negative values.</p>';
  const rows=academyRows(p);
  return '<p role="status">'+rows.length+' matching listings · shortest first</p><div class="project-list">'+rows.map(r=>
    '<article><h3>'+E(r.code)+' · '+r.minutes+' min</h3><small>Series '+r.series+' · Commander Lv. '+r.level+'</small>'+
    (r.target?'<p><strong>'+E(r.target)+'</strong></p>':'')+'<p>'+(cost(r.items)||'No upfront cost')+'</p>'+
    (r.task?'<p>'+E(conditions[r.task])+'</p>':'')+queueButton(r.id,r.code)+'</article>').join('')+'</div>';
}
function academy(p){
  return '<h2>Research Academy</h2><p>Compare EN projects with your time and materials. Identical displayed requirements are grouped. Blueprint previews do not guarantee rewards or current offers. '+wiki('Research_Academy','Project rules')+'</p>'+
    queueView()+'<div class="plan-fields">'+select('series','Series',[['all','All series'],...Array.from({length:9},(_,i)=>[9-i,'Series '+(9-i)])],p.series)+
    input('query','Project, blueprint or cost',p.query,'type="search" placeholder="Code or ship name"')+
    select('budget','Materials',[['any','Any cost'],['free','No upfront cost'],['cubes','Avoid Wisdom Cubes']],p.budget)+
    input('minutes','Max minutes',p.minutes,'inputmode="numeric" placeholder="Any duration"')+
    input('level','Commander level',p.level,'inputmode="numeric" placeholder="Any level"')+
    '</div><div id="project-results">'+academyResults(p)+'</div>';
}
export function remaining(nodes,done){
  if(!numeric(done,nodes.length))return null;
  const totals=new Map();
  for(const [id,n] of nodes.slice(Number(done)))totals.set(id,(totals.get(id)||0)+n);
  return [...totals];
}
function copies(snapshot,id){
  return snapshot?.error?[]:snapshot?.data?.ships?.[id]?.copies||[];
}
export function metaResults(p,snapshot){
  const m=meta[p.ship],copy=copies(snapshot,p.ship)[Number(p.copy)];
  const completed=p.breaks===''?copy?.breaks:Number(p.breaks);
  const steps=m.steps.slice(completed??0);
  const next=m.milestones.find(t=>t>Number(p.points));
  const sync=m.milestones.length?'<p>Ship reward thresholds · '+m.milestones.map(fmt).join(' / ')+'</p>'+
    (p.points===''?'':!numeric(p.points,99999999)?'<p>Enter valid sync points.</p>':next?'<p>'+fmt(next-Number(p.points))+(next-Number(p.points)===1?' point to ':' points to ')+fmt(next)+'</p>':'<p>All listed ship thresholds reached.</p>'):
    '<p>No ship sync thresholds listed for this ship.</p>';
  return sync+'<h3>Somatic activation</h3><p>'+(completed==null?'Limit breaks unknown · full costs':steps.length?'Remaining costs':'All three breaks complete')+'</p>'+
    steps.map(([level,gold,id,n])=>'<p>Lv. '+level+' · '+fmt(gold)+' coins · '+cost([[id,n]])+'</p>').join('')+
    (steps.length?'<strong>'+fmt(steps.reduce((total,r)=>total+r[1],0))+' coins total</strong>':'')+
    '<h3>Fortification materials still needed</h3>'+Object.entries(m.tracks).map(([key,nodes])=>{
      const totals=remaining(nodes,p.tracks[key]||'0');
      return '<p>'+names[key]+' · '+(totals?cost(totals)||'Complete':'Use 0–'+nodes.length)+'</p>';
    }).join('');
}
function metaLab(p,snapshot){
  const m=meta[p.ship],dock=copies(snapshot,p.ship);
  const list=Object.entries(meta).sort((a,b)=>a[1].name.localeCompare(b[1].name)).map(([id,row])=>[id,row.name+(copies(snapshot,id).length?' · Owned':'')]);
  return '<h2>META Lab</h2><p>Plan one ship at a time. Changes here never edit Collection. '+wiki('META_Lab','Upgrade rules')+'</p>'+
    '<div class="plan-fields">'+select('ship','META ship',list,p.ship)+
    (dock.length?select('copy','Collection copy',dock.map((c,i)=>[i,'Copy '+(i+1)+' · Lv. '+(c.level??'?')+' · LB '+(c.breaks??'?')]),p.copy):'<p>'+(snapshot?.error?'Dock unavailable':'No recorded copy')+'</p>')+
    select('breaks','Completed limit breaks',[['','Use Dock if recorded'],[0,'0'],[1,'1'],[2,'2'],[3,'3']],p.breaks)+
    (m.milestones.length?input('points','Sync points',p.points,'inputmode="numeric" placeholder="Optional"'):'')+
    '</div><h3>Completed fortification nodes</h3><p>Blank tracks start at zero. Enter the number of completed nodes in each track.</p><div class="plan-fields">'+
    Object.entries(m.tracks).map(([key,nodes])=>input(key,names[key]+' / '+nodes.length,p.tracks[key]||'','inputmode="numeric" placeholder="0"')).join('')+
    '</div><div id="project-results" aria-live="polite">'+metaResults(p,snapshot)+'</div><a class="text-link" href="#/ships/'+p.ship+'">Open '+E(m.name)+' →</a>';
}
export function progression(snapshot){
  const p=plans;
  return '<section class="progression"><div class="page-heading"><div class="eyebrow">EN · SESSION PLANNER</div><h1>Progression</h1></div>'+
    '<div class="plan-fields">'+select('tab','Planner',[['academy','Research Academy'],['meta','META Lab']],p.tab)+
    '<button type="button" class="outline-btn" data-action="open-technology">Fleet Technology →</button></div>'+
    (p.tab==='academy'?academy(p):metaLab(p,snapshot))+
    '<p>EN client snapshot · '+wiki('Research','Research overview')+' · <a class="text-link" href="https://github.com/AzurLaneTools/AzurLaneLuaScripts/tree/410061ec19cede65943ee5dc46422de6521c8830/EN/sharecfg" target="_blank" rel="noopener noreferrer">Client tables ↗</a></p></section>';
}
export function editPlan(key,value){
  if(Object.hasOwn(names,key))plans.tracks[key]=value;
  else if(Object.hasOwn(plans,key)&&key!=='tracks')plans[key]=value;
  if(key==='ship'||key==='copy'){
    Object.assign(plans,{breaks:'',points:'',tracks:{}});
    if(key==='ship')plans.copy='0';
  }
}
