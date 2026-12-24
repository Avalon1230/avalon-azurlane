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
  return `<section class="clock-chart"><strong>${E(label)}</strong>
    <div class="clock-axis">${axis}</div>
    ${run.radar?'<div>Helena Retrofit · possible +40% damage taken</div>'+track(bands):'<p>No Helena in this boss fleet. Scan alignment unavailable.</p>'}
    ${buffs.length?'<div>Hood · possible +40% main fleet RLD</div>'+track(bars(buffs,'clock-buff')):''}
    ${lanes.map(l=>`<div class="clock-label"><b>${l.name} · ${seconds(l.cycle)} cycle</b>
      <span>${run.radar?l.aligned+'/'+l.events.length+' in scans':l.events.length+' activations'}</span></div>
      ${track(bands+l.events.map(e=>'<b class="'+(e.inside?'clock-hit':'')+'" title="'+seconds(e.at)+'" style="left:'+percent(e.at,duration)+'"></b>').join(''))}
      <small>${E(l.gear)} · ${l.preload?'preloaded at 0s':'first ready '+seconds(l.first)}</small>`).join('')}
    ${!lanes.length?'<p>No supported activations. Try a pinned main gun on Hood or Nelson, or a complete Aquila wing.</p>':''}
    ${opportunities.length?'<p>Multiple ships line up at scan starts '+opportunities.map(w=>seconds(w.start)).join(', ')+'.</p>':''}
    ${run.skipped.map(x=>'<small>'+E(x)+'</small>').join('')}
    <details><summary>Activation times and windows · rounded</summary>
    ${lanes.map(l=>'<p>'+l.name+' · '+(l.events.map(e=>seconds(e.at)+(e.inside?' ◆':'')).join(', ')||'None in range')+'</p>').join('')}
    ${[['Possible scans',scans],['Possible reload buffs',buffs]].map(([title,ws])=>ws.length?'<p>'+title+' · '+ws.map(w=>seconds(w.start)+'–'+seconds(w.end)).join(', ')+'</p>':'').join('')}
    </details></section>`;
}

export function differences(before,after){
  if(before.status!=='estimate'||after.status!=='estimate')return '';
  const notes=[];
  for(const old of before.lanes){
    const next=after.lanes.find(l=>l.group===old.group);
    if(!next){notes.push(old.name+' loses verified timing coverage.');continue;}
    if(old.gear===next.gear)continue;
    const delta=next.cycle-old.cycle;
    const pace=delta===0?'same cycle':seconds(Math.abs(delta))+(delta<0?' faster':' slower')+' per cycle';
    const counts=before.radar?old.aligned+' → '+next.aligned+' activations in possible scans':
      old.events.length+' → '+next.events.length+' activations';
    const covers=(lane,w)=>lane.events.some(e=>e.at>=w.start&&e.at<w.end);
    const misses=before.scans.filter(w=>covers(old,w)&&!covers(next,w));
    notes.push(old.name+' · '+pace+' · '+counts+'.'+(misses.length?' Loses coverage at '+misses.map(w=>seconds(w.start)).join(', ')+'.':''));
  }
  for(const l of after.lanes)if(!before.lanes.some(x=>x.group===l.group))notes.push(l.name+' gains timing coverage.');
  return notes.map(n=>'<p class="clock-change">'+E(n)+'</p>').join('');
}

const caveat='<p>◆ Activation inside a possible scan. Each scan has a 60% chance. Hood’s 70% rolls are shown as successes, with no feedback into reload. Impact time and actual damage are unknown.</p>';
export function referenceView(options){
  const run=fast=>timingRun({...options,radar:true,ships:referenceShips(fast)});
  const a=run(false),b=run(true);
  if(a.status!=='estimate')return chart(a,'');
  return differences(a,b)+caveat+'<div class="clock-pair">'+chart(a,'Reference · Hood with Mk 6')+
    chart(b,'Substitution · Hood with Twin 381mm')+'</div>';
}

export function formationView(options,models,picks){
  if(!options)return '';
  const current=formationRun(options,models);
  if(!picks)return '<div class="clock-panel" id="clock-formation">'+chart(current,'Boss fleet · reference timing')+caveat+'</div>';
  const after=formationRun(options,models,picks);
  const delta=differences(current,after);
  return delta?'<div class="clock-panel">'+delta+chart(after,'After this swap')+'</div>':'';
}

export function timingPanel(scenario){
  if(!timingStage(scenario))return '<p><a href="#/fleet?scenario='+STAGE+'">Compare firing windows in EN 3-4 Normal →</a></p>';
  return `<details id="clock-panel" class="clock-panel"><summary>Combat timeline · EN 3-4 Normal</summary>
    <p>Hiryuu · Lv. 33 · medium armor · 180s stage clock. Boss arrival depends on earlier waves. Set a hypothetical target interval. A start of 0s covers all waves.</p>
    <div class="clock-controls">
    <label>Target from (s)<input id="clock-from" type="number" min="0" max="179" value="0"></label>
    <label>Stop at (s)<input id="clock-end" type="number" min="1" max="180" value="180"></label>
    <label>Reference RLD<input id="clock-rld" type="number" min="1" max="500" value="100"></label>
    <label>Helena Retrofit assumption<select id="clock-sg"><option value="no">No SG Radar · 20s</option><option value="yes">SG Radar · 16s</option></select></label></div>
    <p>Sample fleet below. Use the gear buttons to check your boss formation with these assumptions. SG is a manual timing assumption only.</p>
    <div id="clock-example" aria-live="polite">${referenceView({scenario,duration:CLOCK,from:0,reload:100,sg:false})}</div>
    <details><summary>Evidence and calculation limits</summary>
    <p>Dungeon 305400 sets the stage clock. Expedition 304000 separately lists 120s. Target start is hypothetical. Attacks continue through earlier waves. Only enemies present when a scan starts count. Windows include their start and exclude their end.</p>
    <p>Maximum limit break, +10 gear, level 10 reference skills. Guns load first, then add estimated recovery each cycle. Aquila uses the complete weighted wing. A dive bomber in slot 2 grants one preload and a 10% loading reduction. Immediate use is assumed.</p>
    <p>Radar Scan Plus repeats every 20s for 10s on success. Hood starts on a 12s cooldown, with an 8s buff on success. No projectile travel, skill animation, manual holds, personal Dev/Fate or other skill interactions are modeled.</p>
    <a href="${CLIENT_URL}/gamecfg/dungeon/305400.lua" target="_blank" rel="noopener">Stage</a> ·
    <a href="${CLIENT_URL}/gamecfg/buff/buff_13400.lua" target="_blank" rel="noopener">Radar</a> ·
    <a href="${CLIENT_URL}/gamecfg/buff/buff_10290.lua" target="_blank" rel="noopener">Hood</a> ·
    <a href="${CLIENT_URL}/gamecfg/buff/buff_14380.lua" target="_blank" rel="noopener">Aquila</a></details>
  </details>`;
}
