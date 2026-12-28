import {escapeHtml as E} from './domain.js';
import {eventOccurrenceTitle,EVENT_REGIONS,EVENT_CATEGORIES,EVENT_STATUSES,eventCountdown,formatEventTime,safeEventUrl} from './events.js';
import {eventHref} from './events-view.js';
import {researchShip} from './research-ships.js';
import {bridgeOperations,bridgeDate} from './bridge.js';

function linkTo(row,section){
  return `<a id="bridge-${section}-${E(row.occurrence.id)}" href="${eventHref(row.event,row.occurrence)}">${E(eventOccurrenceTitle(row.event,row.occurrence))}</a>`;
}

function countdown(at,now,completion='Deadline reached'){
  if(at?.kind!=='exact'||Date.parse(at.value)<=now)return '';
  return `<strong class="bridge-counter" role="timer" aria-live="off" data-event-countdown="${E(at.value)}" data-event-complete="${completion}">${E(eventCountdown(at,now))}</strong>`;
}

function panel(id,title,rows,limit,item,empty){
  const list=items=>`<ul class="bridge-list">${items.map(item).join('')}</ul>`;
  const extra=rows.length-limit;
  return `<section class="bridge-panel" aria-labelledby="bridge-${id}"><h2 id="bridge-${id}">${title}</h2>
    ${rows.length?list(rows.slice(0,limit)):`<p class="bridge-empty">${empty}</p>`}
    ${extra>0?`<details id="bridge-more-${id}"><summary id="bridge-expand-${id}">Show ${extra} more<span class="sr-only"> · ${title}</span></summary>${list(rows.slice(limit))}</details>`:''}</section>`;
}

export function renderBridge({catalog,filters,status},researchSaved={},now=Date.now()){
  const {region,zone}=filters;
  const header=`<header class="bridge-heading"><div><div class="eyebrow">COMBAT INFORMATION CENTER</div><h1>The Bridge</h1></div>
    <div class="bridge-region" role="group" aria-label="Server region">${Object.keys(EVENT_REGIONS).map(r=>`<button type="button" id="bridge-region-${r}" data-action="bridge-region" data-region="${r}" aria-pressed="${r===region}">${r}</button>`).join('')}</div></header>`;
  const shortcuts=`<nav class="bridge-shortcuts" aria-label="Quick navigation">${[['events','All events'],['ships','Ship Index'],['fleet','Fleet Lab'],['modes','Game Modes'],['tiers','Tier Boards']].map(([p,label])=>`<a id="bridge-shortcut-${p}" href="#/${p}">${label} <span aria-hidden="true">↗</span></a>`).join('')}</nav>`;
  if(!catalog)return header+`<section class="bridge-panel" role="status"><h2>${status==='error'?'Event catalog unavailable':'Loading regional operations…'}</h2>${status==='error'?'<button class="outline-btn" id="bridge-retry" data-action="events-retry">Retry event catalog</button>':''}</section>`+shortcuts;
  const {ongoing,upcoming,deadlines,maintenance,recent,notices}=bridgeOperations(catalog,region,now);
  const spotlight=ongoing.find(r=>r.event.artwork&&['collaboration','major','mini','raid'].includes(r.event.category))||ongoing[0];
  let feature='<div class="bridge-feature-copy"><h2>No confirmed ongoing operation</h2><p>See upcoming operations for the next reviewed schedule.</p></div>';
  if(spotlight){
    const {event,occurrence}=spotlight,art=event.artwork;
    feature=`${art&&safeEventUrl(art.url)?`<img class="bridge-banner" src="${E(art.url)}"${safeEventUrl(art.fallbackUrl)?` data-fallback-src="${E(art.fallbackUrl)}"`:''} alt="" referrerpolicy="no-referrer" data-event-art>`:''}
      <div class="bridge-feature-copy"><span class="bridge-tag">${E(region)} · Operational focus</span><h2>${linkTo(spotlight,'focus')}</h2><p>${E(event.description)}</p><span class="bridge-feature-end">Closes ${E(formatEventTime(occurrence.end,zone))}</span>${countdown(occurrence.end,now)}</div>`;
  }
  const priority=panel('deadlines','Priority deadlines',deadlines,3,({row,id,label,at})=>
    `<li><div>${linkTo(row,'deadline-'+id)}<small>${E(label)} · ${E(formatEventTime(at,zone))}</small></div>${countdown(at,now)}</li>`,'No upcoming exact claim, shop or operation deadline is recorded for this server.');
  const operations=panel('ongoing','Ongoing operations',ongoing,4,row=>
    `<li><div>${linkTo(row,'ongoing')}<small>${E(EVENT_CATEGORIES[row.event.category])} · ${E(EVENT_STATUSES[row.status])}</small></div><span class="bridge-time">Ends ${E(formatEventTime(row.occurrence.end,zone))}</span></li>`,'No ongoing operation is confirmed in this catalog.');
  const next=panel('upcoming','Upcoming operations',upcoming,3,row=>
    `<li><div>${linkTo(row,'upcoming')}<small>${E(EVENT_STATUSES[row.status])} · ${E(formatEventTime(row.occurrence.start,zone))}</small></div>${row.status==='upcoming'?countdown(row.occurrence.start,now,'Start reached'):''}</li>`,'No upcoming operation is recorded for this server.');
  const maint=panel('maintenance','Maintenance schedule',maintenance,3,({row,label,at})=>
    `<li><div>${linkTo(row,'maintenance-'+at.kind)}<small>${E(label)} · ${E(formatEventTime(at,zone))}</small></div></li>`,'No upcoming maintenance window is recorded for this server.');
  const dispatch=panel('dispatches','Official dispatches',notices,3,s=>
    `<li><div><a href="${E(s.url)}" rel="noopener noreferrer" target="_blank">${E(s.title)} ↗</a><small>${s.publishedAt?'Published '+E(s.publishedAt):'Publication date unconfirmed'} · Checked ${E(bridgeDate(s.checkedAt,zone))}</small></div></li>`,'No publisher notice is linked for this server.');
  const additions=panel('additions','Recent additions',recent.slice(0,5),3,row=>
    `<li><div>${linkTo(row,'recent')}<small>${row.status==='permanent'?'War Archives addition':E(EVENT_CATEGORIES[row.event.category])} · ${E(formatEventTime(row.occurrence.start,zone))}</small></div></li>`,'No confirmed regional releases have a recorded start.');
  const tracked=Object.entries(researchSaved).filter(([id,progress])=>researchShip(id)&&(progress.start!==null||progress.complete.length));
  const research=tracked.length?panel('research','Your research missions',tracked,3,([id,progress])=>{
    const ship=researchShip(id);
    return `<li><div><a href="#/ships/${E(id)}">${E(ship.name)}</a><small>${progress.complete.length} of ${ship.missions.length} missions marked complete on this device</small></div></li>`;
  },''):'';
  return `<div class="bridge">${header}<div class="bridge-freshness"><span>${E(region)} server</span> · Times in ${E(zone)} · Partial catalog reviewed ${E(bridgeDate(catalog.updatedAt,zone))}</div>
    <div class="bridge-top"><section class="bridge-feature" aria-label="Operational focus">${feature}</section>${priority}</div>
    <div class="bridge-grid">${operations}<div class="bridge-stack">${next}${maint}</div>${dispatch}${additions}</div>${research}${shortcuts}</div>`;
}
