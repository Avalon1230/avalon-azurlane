import {escapeHtml as E} from './domain.js';
import {CLIENT_URL} from './forge.js';
import {STAGE,CLOCK,timingStage,timingRun,formationRun,referenceShips} from './combat-timing.js';

const seconds=n=>Number(n.toFixed(2))+'s';
const percent=(time,total)=>100*time/total+'%';
const span=(w,total)=>'left:'+percent(w.start,total)+';width:'+percent(w.end-w.start,total);

function chart(run,label){
  if(run.status!=='estimate')return '<p role="status">'+E(run.reason)+'</p>';
  const {duration,scans,buffs,lanes}=run;
  const bars=(windows,style)=>windows.map(w=>'<i class="'+style+'" style="'+span(w,duration)+
    '" title="'+seconds(w.start)+' – '+seconds(w.end)+'"></i>').join('');
  const track=marks=>'<div class="clock-track" aria-hidden="true">'+
    '<i class="clock-off" style="width:'+percent(run.from,duration)+'"></i>'+marks+'</div>';
  const bands=bars(scans,'clock-scan');
  const axis=[0,0.25,0.5,0.75,1].map(f=>'<span>'+seconds(duration*f)+'</span>').join('');
  const opportunities=scans.filter(w=>lanes.filter(l=>l.events.some(e=>e.at>=w.start&&e.at<w.end)).length>1);
  const activations=lanes.reduce((sum,l)=>sum+l.events.length,0);
  const aligned=lanes.reduce((sum,l)=>sum+l.aligned,0);
  const branch=run.queued?(run.feedback?'Eligible Hood rolls succeed':'Hood rolls miss'):'Reference cycles';
  return `<section class="clock-chart" aria-label="${E(label)}"><strong>${E(label)}</strong>
    <small>${branch} · ${run.account?'Account RLD':'RLD '+run.reload}</small>
    ${lanes.length?'<div class="clock-total">'+activations+' activations'+(run.radar?' · '+aligned+' in possible scans':'')+'</div>':''}
    <div class="clock-axis">${axis}</div>
    ${run.radar?'<div>Helena Retrofit · possible +40% damage taken</div>'+track(bands):'<p>No verified Helena Retrofit in this comparison. Scan alignment unavailable.</p>'}
    ${buffs.length?'<div>Hood · possible +40% main fleet RLD</div>'+track(bars(buffs,'clock-buff')):''}
    ${lanes.map(l=>`<div class="clock-label"><b>${l.name} · ${run.queued?'RLD '+l.reload:seconds(l.cycle)+' cycle'}</b>
      <span>${run.radar?l.aligned+'/'+l.events.length+' in scans':l.events.length+' activations'}</span></div>
      ${track(bands+l.events.map(e=>'<b class="'+(e.inside?'clock-hit':'')+'" title="'+seconds(e.at)+'" style="left:'+percent(e.at,duration)+'"></b>').join(''))}
      <small>${E(l.gear)} · ${l.preload?'preloaded at 0s':l.first>=duration?'no readiness before stop':'first ready '+seconds(l.first)}</small>`).join('')}
    ${!lanes.length?'<p>No supported activations. Try a pinned main gun on Hood or Nelson, or a complete Aquila wing.</p>':''}
    ${opportunities.length?'<p>Multiple ships activate in scans starting at '+opportunities.map(w=>seconds(w.start)).join(', ')+'.</p>':''}
    ${run.skipped.map(x=>'<small>'+E(x)+'</small>').join('')}
    <details><summary>Activation times and windows · rounded</summary>
    ${run.queued?'<p>Ready → activation. A single time means immediate use. * marks an eligible Hood roll.</p>':''}
    ${lanes.map(l=>'<p>'+l.name+' · '+(l.events.map(e=>(e.ready<e.at?seconds(e.ready)+' → ':'')+seconds(e.at)+(e.roll?'*':'')+(e.inside?' ◆':'')).join(', ')||'None in range')+'</p>').join('')}
    ${[['Possible scans',scans],['Possible reload buffs',buffs]].map(([title,ws])=>ws.length?'<p>'+title+' · '+ws.map(w=>seconds(w.start)+'–'+seconds(w.end)).join(', ')+'</p>':'').join('')}
    </details>
    ${run.feedback&&buffs.length?`<details><summary>Reload changes · before → after</summary>
      <p>Each row shows the change time, new RLD and revised readiness. A ready weapon keeps its place.</p>
      ${lanes.map(l=>'<b>'+l.name+'</b>'+l.transitions.map(t=>'<small>'+seconds(t.at)+' · RLD '+Number(t.rld.toFixed(2))+' · '+seconds(t.before)+' → '+seconds(t.ready)+'</small>').join('')).join('')}
    </details>`:''}</section>`;
}

export function differences(before,after){
  if(before.status!=='estimate'||after.status!=='estimate')return '';
  const notes=[];
  for(const old of before.lanes){
    const next=after.lanes.find(l=>l.group===old.group);
    if(!next){notes.push(old.name+' loses verified timing coverage.');continue;}
    const firstShift=old.events.findIndex((e,i)=>e.at!==next.events[i]?.at);
    const changedGear=old.gear!==next.gear;
    if(!changedGear&&firstShift===-1&&old.events.length===next.events.length)continue;
    const delta=next.cycle-old.cycle;
    const pace=delta===0?'same cycle':seconds(Math.abs(delta))+(delta<0?' faster':' slower')+' per cycle';
    const counts=before.radar?old.aligned+' → '+next.aligned+' activations in possible scans':
      old.events.length+' → '+next.events.length+' activations';
    const covers=(lane,w)=>lane.events.some(e=>e.at>=w.start&&e.at<w.end);
    const misses=before.scans.filter(w=>covers(old,w)&&!covers(next,w));
    const gains=after.scans.filter(w=>!covers(old,w)&&covers(next,w));
    const shift=firstShift>=0&&next.events[firstShift]?' First shift '+seconds(old.events[firstShift].at)+' → '+seconds(next.events[firstShift].at)+'.':'';
    notes.push(old.name+' · '+(before.queued?(changedGear?'gear change':'fleet timing shift'):pace)+' · '+counts+'.'+shift+
      (misses.length?' Loses coverage at '+misses.map(w=>seconds(w.start)).join(', ')+'.':'')+
      (gains.length?' Gains coverage at '+gains.map(w=>seconds(w.start)).join(', ')+'.':''));
  }
  for(const l of after.lanes)if(!before.lanes.some(x=>x.group===l.group))notes.push(l.name+' gains timing coverage.');
  return notes.map(n=>'<p class="clock-change">'+E(n)+'</p>').join('');
}

function caveat(run){
  if(run.status!=='estimate')return '';
  const effect=run.queued?(run.feedback?'Every eligible Hood roll succeeds and changes active loads.':'Every Hood roll misses. No reload bonus.'):
    'Hood’s possible buffs are shown without changing reload.';
  return '<p>'+(run.radar?'◆ Activation inside a possible scan (60% chance). ':'')+
    (run.lanes.some(l=>l.group==='20403')?effect+' ':'')+'Impact time and actual damage are unknown.</p>';
}
export function referenceView(options){
  const run=fast=>timingRun({...options,account:false,radar:true,ships:referenceShips(fast)});
  const a=run(false),b=run(true);
  if(a.status!=='estimate')return chart(a,'');
  return differences(a,b)+caveat(a)+'<div class="clock-pair">'+chart(a,'Reference · Hood with Mk 6')+
    chart(b,'Substitution · Hood with Twin 381mm')+'</div>';
}

export function formationView(options,models,picks){
  if(!options)return '';
  const current=formationRun(options,models);
  if(!picks)return '<div class="clock-panel" id="clock-formation">'+chart(current,'Boss fleet · '+(options.account?'account timing':'reference timing'))+caveat(current)+'</div>';
  const after=formationRun(options,models,picks);
  const delta=differences(current,after);
  return delta?'<div class="clock-panel">'+delta+chart(after,'After this swap')+'</div>':'';
}

export function timingPanel(scenario){
  if(!timingStage(scenario))return '<p><a href="#/fleet?scenario='+STAGE+'">Compare firing windows in EN 3-4 Normal →</a></p>';
  return `<details id="clock-panel" class="clock-panel"><summary>Combat timeline · EN 3-4 Normal</summary>
    <p>Hiryuu · Lv. 33 · medium armor. The dungeon clock is 180s. The expedition lists 120s. Neither establishes the boss interval. Set a hypothetical target start after earlier waves.</p>
    <div class="clock-controls">
    <label>Target from (s)<input id="clock-from" type="number" min="0" max="179" value="0"></label>
    <label>Stop at (s)<input id="clock-end" type="number" min="1" max="180" value="180"></label>
    <label>Reference RLD<input id="clock-rld" type="number" min="1" max="500" value="100"></label>
    <label>Helena Retrofit assumption<select id="clock-sg"><option value="no">No SG Radar · 20s</option><option value="yes">SG Radar · 16s</option></select></label>
    <label>Firing model<select id="clock-branch"><option value="reference">Reference cycles</option><option value="miss">Queue · Hood misses</option><option value="success">Queue · Hood succeeds</option></select></label>
    <label>Reported fleet only<select id="clock-account"><option value="no">Reference RLD</option><option value="yes">Account RLD</option></select></label></div>
    <p id="clock-help">Queue models assume a shared 1s gun cooldown and a separate 0.5s airstrike cooldown. Hood rolls at 70% when eligible. Compare both outcomes with the same inputs.</p>
    <p>Use the gear buttons below for your Boss Fleet. Account RLD uses reported forms with no strengthening or gear stat bonuses. Missing inputs exclude that ship. The sample and theoretical plans always use reference RLD. SG Radar is a manual assumption.</p>
    <div id="clock-status" role="status"></div>
    <div id="clock-example">${referenceView({scenario,duration:CLOCK,from:0,reload:100,sg:false})}</div>
    <details><summary>Evidence and calculation limits</summary>
    <p>Dungeon 305400 sets the stage clock. Expedition 304000 separately lists 120s. Target start is hypothetical. Attacks continue through earlier waves. Only enemies present when a scan starts count. Windows include their start and exclude their end.</p>
    <p>Maximum limit break, +10 gear and level 10 skills. Reference cycles include estimated recovery. Queue models start reloading on use. The 0.5s gun recovery runs alongside reload. Ready weapons wait for their category. Airstrikes go first on ties, then formation order. The model excludes animation, frame and aiming delays.</p>
    <p>The model enforces the full category cooldown even when a buff moves readiness just inside it. Client behavior at that boundary is uncertain. Aquila uses a complete weighted wing. A dive bomber in slot 2 grants one preload and a 10% loading reduction. The queued preload is ready at 0s and assumes a fresh 0.5s gate. The other charge loads from 0s.</p>
    <p>Radar Scan Plus repeats every 20s for 10s on success. Hood starts on a 12s cooldown. Only a success restarts it and grants +40% of base RLD for 8s to the main fleet. No travel, impact, manual holds, Dev/Fate combat or unrelated buffs are modeled.</p>
    <a href="${CLIENT_URL}/gamecfg/dungeon/305400.lua" target="_blank" rel="noopener">Stage</a> ·
    <a href="${CLIENT_URL}/gamecfg/buff/buff_13400.lua" target="_blank" rel="noopener">Radar</a> ·
    <a href="${CLIENT_URL}/gamecfg/buff/buff_10290.lua" target="_blank" rel="noopener">Hood</a> ·
    <a href="${CLIENT_URL}/gamecfg/buff/buff_14380.lua" target="_blank" rel="noopener">Aquila</a> ·
    <a href="${CLIENT_URL}/mod/battle/data/weapon/battleweaponunit.lua" target="_blank" rel="noopener">Reload logic</a></details>
  </details>`;
}
