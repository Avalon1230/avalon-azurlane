import {eventPreviews} from './event-previews.js';
import {archives} from './progression-data.js';
import {eventEncounterLinks} from './encounter-view.js';
import {encounterRoute,forOccurrence} from './encounters.js';
import {escapeHtml as E} from './domain.js';
import {imageMarkup} from './media.js';
import {EVENT_REGIONS,EVENT_CATEGORIES,EVENT_STATUSES,EVENT_ZONE,eventRows,eventDeadlines,eventOccurrenceTitle,occurrenceStatus,eventSection,occurrenceSortTime,formatEventTime,eventCountdown,safeEventUrl,isEventDeadline} from './events.js';

const kindName={original:'Original release',rerun:'Rerun','war-archives':'Permanent addition',campaign:'Campaign'};
const contentGroups={ship:'Ships',equipment:'Equipment',augment:'Exclusive augments','gear-skin':'Cosmetic gear skins',outfit:'Character outfits',cosmetic:'Other cosmetics',furniture:'Furniture',currency:'Event currencies',mission:'Missions',reward:'Rewards & milestones',shop:'Shops',mechanic:'Event mechanics',requirement:'Unlock requirements',other:'Related content'};
function option(value,label,selected){return `<option value="${E(value)}"${value===selected?' selected':''}>${E(label)}</option>`;}
function select(name,label,values,selected){return `<label class="event-filter"><span>${E(label)}</span><select id="event-${E(name)}" aria-label="${E(label)}" data-event-filter="${E(name)}">${values.map(([v,l])=>option(v,l,selected)).join('')}</select></label>`;}
function sourceLinks(ids,catalog){return [...new Set(ids||[])].map(id=>{const s=catalog.sources[id];return s&&safeEventUrl(s.url)?`<a href="${E(s.url)}" target="_blank" rel="noopener noreferrer">${E(s.shortTitle||s.title)} ↗</a>`:'';}).join(' · ');}
function badge(status){return `<span class="event-status event-status-${E(status)}">${E(EVENT_STATUSES[status]||status)}</span>`;}
function previews(event,run,limit=3){
  if(safeEventUrl(event.artwork?.url))return '';
  const images=eventPreviews(event,run).slice(0,limit);
  if(!images.length)return '';
  return '<span class="event-rewards">'+images.map(([url,name])=>
    '<img width="38" height="38" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="'+E(url)+'" alt="'+E(name)+'" title="'+E(name)+'" data-event-preview>'
  ).join('')+'</span>';
}
function art(event,run){
  const index=archives[event.id];
  if(!safeEventUrl(event.artwork?.url)&&index&&run?.region==='EN'&&run.kind==='war-archives'&&run.releaseState==='released'){
    const peaks=index.stages.map(row=>Math.max(0,...row[4]));
    const highest=Math.max(...peaks);
    if(highest)return '<div class="archive-chart"><div>EN · '+peaks.length+' stages<strong>Highest boss Lv. '+highest+'</strong></div>'+
      '<div class="archive-bars" aria-hidden="true">'+peaks.map(n=>'<i style="height:'+100*n/highest+'%"></i>').join('')+'</div></div>';
  }
  if(!safeEventUrl(event.artwork?.url))return '';
  return `<div class="event-art"><span class="event-art-fallback" aria-hidden="true">◇</span>${event.artwork&&safeEventUrl(event.artwork.url)?`<img src="${E(event.artwork.url)}"${safeEventUrl(event.artwork.fallbackUrl)?` data-fallback-src="${E(event.artwork.fallbackUrl)}"`:''} alt="${E(event.artwork.alt)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-event-art>`:''}</div>`;}
function timer(t,label,now){return `<div class="event-timer"><span>${E(label)}</span><strong${t?.kind==='exact'?` role="timer" aria-live="off" data-event-countdown="${E(t.value)}" data-event-complete="${label==='Unlock'?'Unlocked':'Deadline reached'}"`:''}>${E(t?.kind==='exact'&&Date.parse(t.value)<=now&&label==='Unlock'?'Unlocked':eventCountdown(t,now))}</strong></div>`;}
function availability(o,now){return occurrenceStatus(o,now)==='permanent'?'Permanent content · available in War Archives':'Planned War Archives addition · not available yet';}
export function eventHref(e,o){return '#/events/'+E(e.id)+'?occurrence='+E(o.id);}
function period(o,zone,now){return `<span>${E(formatEventTime(o.start,zone))}</span><span>${o.end?'until '+E(formatEventTime(o.end,zone)):E(availability(o,now))}</span>`;}
function currentTimer(o,status,now){return ['ongoing','maintenance'].includes(status)?timer(o.end,'Time remaining',now):status==='upcoming'?timer(o.start,'Launch',now):['pending','unknown','delayed'].includes(status)?`<p class="event-date-note">${status==='delayed'?'Delayed · revised launch TBA':E(eventCountdown(o.start,now))}</p>`:'';}
function card(row,filters,now){
  const {event:e,occurrence:o,status}=row;
  return `<article class="event-card${e.featured?' event-featured':''}" data-event-card="${E(e.id)}">${art(e,o)}<div class="event-card-body"><div class="event-card-meta">${badge(status)}<span>${E(o.region)} · ${E(EVENT_CATEGORIES[e.category])}</span>${e.featured?'<span class="event-featured-label">FEATURED</span>':''}${previews(e,o)}</div><h3><a href="${eventHref(e,o)}">${E(eventOccurrenceTitle(e,o))}</a></h3>${e.franchise?`<p class="event-franchise">${E(e.franchise)}</p>`:''}<p>${E(e.description)}</p><div class="event-period">${period(o,filters.zone,now)}</div>${currentTimer(o,status,now)}<span class="text-link event-card-link" aria-hidden="true">Explore event →</span></div></article>`;
}
function timeline(rows,filters,now){
  return `<ol class="event-timeline" aria-label="Chronological event timeline">${rows.map(r=>`<li><div class="event-timeline-date">${E(formatEventTime(r.occurrence.start,filters.zone))}</div><div><div class="event-card-meta">${badge(r.status)}<span>${E(r.occurrence.region)} · ${E(kindName[r.occurrence.kind])}</span></div><h3><a href="${eventHref(r.event,r.occurrence)}">${E(eventOccurrenceTitle(r.event,r.occurrence))}</a></h3><p>${r.occurrence.end?'Ends '+E(formatEventTime(r.occurrence.end,filters.zone)):E(availability(r.occurrence,now))}</p>${currentTimer(r.occurrence,r.status,now)}</div></li>`).join('')}</ol>`;
}
export function renderEvents({catalog,filters,status='idle',error='',now=Date.now(),filtersExpanded=false}={}){
  const heading=`<header class="event-page-heading"><div><div class="eyebrow">OPERATION CHRONICLE</div><h1>Events</h1><p>What’s happening. What’s next. What came before.</p></div><span class="event-timezone">Times shown in ${E(filters.zone)}</span></header>`;
  if(!catalog)return heading+`<section class="event-empty" role="status"><h2>${status==='error'?'Event records are unavailable':'Opening the event catalog…'}</h2><p>${status==='error'?'Your saved fleets and loadouts are still available. Try loading the catalog again.':'Loading the reviewed event catalog.'}</p>${status==='error'?`<button class="outline-btn" data-action="events-retry">Retry</button><details><summary>Loading details</summary><p>${E(error)}</p></details>`:''}</section>`;
  const rows=eventRows(catalog,filters,now),years=[...new Set(catalog.events.flatMap(e=>e.occurrences.filter(o=>o.region===filters.region).map(o=>(o.start.value||o.start.date||'').slice(0,4))).filter(Boolean))].sort().reverse();
  const controls=`<div class="event-controls" id="event-controls"${filtersExpanded?"":" hidden"}><label class="event-search"><span>Search events & rewards</span><input id="event-query" data-event-filter="query" type="search" autocomplete="off" value="${E(filters.query)}" placeholder="Event, ship, franchise…"></label>${select('region','Server region',Object.entries(EVENT_REGIONS),filters.region)}${select('year','Year',[['all','All years'],...years.map(y=>[y,y])],filters.year)}${select('category','Category',[['all','All categories'],...Object.entries(EVENT_CATEGORIES)],filters.category)}${select('status','Status',[['all','All statuses'],...Object.entries(EVENT_STATUSES)],filters.status)}${select('sort','Chronology',[['newest','Newest first'],['oldest','Oldest first']],filters.sort)}${select('zone','Display timezone',[[EVENT_ZONE,'Manila · UTC+8'],['UTC','UTC'],['Asia/Tokyo','Japan · UTC+9'],['Asia/Shanghai','China · UTC+8'],['Etc/GMT+7','EN server · UTC−7']],filters.zone)}<button class="outline-btn compact" data-action="events-clear">Reset filters</button></div>`;
  const activeFilters=[filters.region+' server',...(filters.query?['Search: “'+filters.query+'”']:[]),...(filters.year!=='all'?['Year '+filters.year]:[]),...(filters.category!=='all'?[EVENT_CATEGORIES[filters.category]||filters.category]:[]),...(filters.status!=='all'?[EVENT_STATUSES[filters.status]||filters.status]:[]),...(filters.sort!=='newest'?['Oldest first']:[]),...(filters.zone!==EVENT_ZONE?['Timezone '+filters.zone]:[])];
  const filterBar=`<div class="event-filter-shell"><button class="event-filter-toggle" type="button" data-action="events-filters-toggle" aria-expanded="${filtersExpanded}" aria-controls="event-controls"><span>⚲ Search & filters</span><small>${E(activeFilters.join(' · '))}</small><span aria-hidden="true">${filtersExpanded?'▴':'▾'}</span></button>${controls}</div>`;
  const summary=`<div class="event-result-bar"><p role="status">${new Set(rows.map(r=>r.event.id)).size} matching identities · ${filters.region} server</p><div class="event-view-switch" role="group" aria-label="Event presentation">${['cards','timeline'].map(v=>`<button class="filter-chip${filters.view===v?' active':''}" data-action="events-view" data-view="${v}" aria-pressed="${filters.view===v}">${v==='cards'?'Cards':'Timeline'}</button>`).join('')}</div></div>`;
  const jumps=[];
  const sections=[['ongoing','Ongoing'],['upcoming','Upcoming'],['past','Past Events'],['war-archives','War Archives']].map(([key,title])=>{
    const matching=rows.filter(r=>r.section===key);
    if(!matching.length)return '';
    jumps.push('<button class="filter-chip" data-action="event-jump" data-section="events-'+key+'">'+title+'</button>');
    const count=new Set(matching.map(r=>r.event.id)).size;
    return `<section class="event-section" aria-labelledby="events-${key}"><div class="event-section-title"><h2 id="events-${key}">${title}</h2><span>${count} ${count===1?'identity':'identities'}</span></div>${filters.view==='timeline'?timeline(matching,filters,now):`<div class="event-grid">${matching.map(r=>card(r,filters,now)).join('')}</div>`}</section>`;
  }).join('');
  const shortcuts=jumps.length>1?'<nav class="event-shortcuts" aria-label="Jump to events">'+jumps.join('')+'</nav>':'';
  const results=rows.length?shortcuts+deadlineAgenda(catalog,filters,now)+sections:
    '<div class="event-empty">No matches for these filters on '+E(filters.region)+'. <button class="outline-btn compact" data-action="events-show-all">Show all on this server</button></div>';
  return heading+`<p class="event-coverage">Growing catalog · ${catalog.events.length} verified event identities. This is a partial catalog; an empty section does not mean the game has no other events. Reviewed ${E(catalog.updatedAt.slice(0,10))}.</p>`+filterBar+summary+results;
}
function contentLink(item,catalog,region){
  if(item.relatedEventId){
    const event=catalog.events.find(e=>e.id===item.relatedEventId);
    const run=event?.occurrences.find(o=>o.region===region);
    return run?eventHref(event,run):null;
  }
  if(item.shipId)return '#/ships/'+encodeURIComponent(item.shipId)+(item.skinId?'?skin='+encodeURIComponent(item.skinId):'');
  if(item.augmentId)return '#/augments/'+encodeURIComponent(item.augmentId);
  if(item.equipmentId)return '#/equipment/'+encodeURIComponent(item.equipmentId);
  return null;
}
function contentItem(item,catalog,region){
  const url=contentLink(item,catalog,region);
  const refs=item.sourceIds.filter(id=>!catalog.sources[id]?.region||catalog.sources[id].region===region);
  const thumbnail=item.artwork&&safeEventUrl(item.artwork.url)?`<span class="event-item-art" role="img" aria-label="${E(item.name)} · original game art or placeholder"><span aria-hidden="true">◇</span><img src="${E(item.artwork.url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-event-art></span>`:item.shipId?imageMarkup({sourceId:item.shipId,name:item.name},'ship','event-item-art'):item.equipmentId?imageMarkup({sourceId:item.equipmentId,name:item.name},'equipment','event-item-art'):'';
  return `<article class="event-content-item" id="event-item-${E(item.id)}">${thumbnail}<h3>${url?`<a class="text-link" href="${E(url)}">${E(item.name)} ↗</a>`:E(item.name)}</h3>${item.rarity?`<span class="chip">${E(item.rarity)}</span>`:''}${item.kind==='gear-skin'?'<span class="chip">Cosmetic · no combat stats</span>':''}<p>${E(item.description||'Details have not been verified yet.')}</p>${item.quantity!=null?`<p>Quantity: ${E(item.quantity)}</p>`:''}${item.cost!=null?`<p>Cost: ${E(item.cost)} ${E(item.currency||'')}</p>`:''}<small class="event-item-source">${E(item.regions.join(' / '))} · ${sourceLinks(refs,catalog)}${thumbnail?' · Original game art':''}</small></article>`;
}
export function archiveStages(id,run){
  if(run?.region!=='EN'||run.kind!=='war-archives'||run.releaseState!=='released')return '';
  const archive=archives[id];
  if(!archive)return '';
  return '<details class="archive-index"><summary>EN archive · '+archive.stages.length+' stages</summary>'+
    '<p>Boss levels from the permanent EN maps. Limited rewards and drop locations are excluded.</p><ol>'+
    archive.stages.map(([,code,name,level,boss])=>'<li><strong>'+E(code)+'</strong> '+E(name)+
      (level?' · Commander Lv. '+level:'')+(boss.length?' · Boss Lv. '+boss.join(' / '):' · Boss level unknown')+'</li>').join('')+
    '</ol><a class="text-link" href="https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/410061ec19cede65943ee5dc46422de6521c8830/EN/sharecfg/re_map_template.lua" target="_blank" rel="noopener noreferrer">EN archive '+archive.id+' ↗</a></details>';
}
export function renderEventDetail({catalog,eventId,occurrenceId=null,filters,status,error,now=Date.now(),scheduleExpanded=false}={}){
  if(!catalog)return renderEvents({catalog,filters,status,error,now});
  const e=catalog.events.find(e=>e.id===eventId);
  if(!e)return `<section class="event-empty"><h1>Event not found</h1><p>This event is not in the current catalog.</p><a class="outline-btn" href="#/events">Return to Events</a></section>`;
  const region=e.occurrences.find(o=>o.id===occurrenceId)?.region||filters.region,zone=filters.zone,runs=e.occurrences.filter(o=>o.region===region).sort((a,b)=>(occurrenceSortTime(b)??Infinity)-(occurrenceSortTime(a)??Infinity));
  const active=runs.find(o=>o.id===occurrenceId)||runs.find(o=>['ongoing','maintenance','upcoming','pending','unknown','delayed'].includes(occurrenceStatus(o,now)))||runs[0];
  const activeStatus=active?occurrenceStatus(active,now):null;
  const visible=item=>item.regions.includes(region)&&item.occurrenceIds?.includes(active?.id);
  const archive=archiveStages(e.id,active);
  const content=(e.content||[]).filter(visible),stages=(e.stages||[]).filter(visible);
  const validRun=active&&(!occurrenceId||active.id===occurrenceId);
  const encounters=validRun?forOccurrence(e.id,active):[];
  // Place each link on its own stage card when the whole regional run is mapped.
  const inline=stages.length&&stages.length===encounters.length&&stages.every(s=>encounters.some(entry=>entry.id===s.encounter?.id));
  const dossiers=validRun&&!inline?eventEncounterLinks(e.id,active):'';
  const stageLink=s=>inline?'<p><a class="text-link" href="'+E(encounterRoute(s.encounter.id))+'">Fleet Lab · '+E(s.name.startsWith('EXTRA')?s.difficulty:s.name.split(' · ')[0])+' ↗</a></p>':'';
  const sections=Object.entries(contentGroups).map(([kind,label])=>{const items=content.filter(i=>i.kind===kind);return items.length?`<section class="event-detail-section"><h2>${E(label)}</h2><div class="event-content-grid">${items.map(i=>contentItem(i,catalog,region)).join('')}</div></section>`:'';}).join('');
  const regionalRuns=Object.keys(EVENT_REGIONS).map(r=>{
    const regional=e.occurrences.filter(o=>o.region===r).sort((a,b)=>(occurrenceSortTime(b)??Infinity)-(occurrenceSortTime(a)??Infinity));
    return {region:r,occurrence:regional.find(o=>['ongoing','upcoming'].includes(eventSection(occurrenceStatus(o,now))))||regional[0]};
  });
  const regionalOverview=regionalRuns.map(({region:r,occurrence:o})=>`<article data-event-region="${E(r)}"><h3>${E(EVENT_REGIONS[r])}</h3>${o?`${badge(occurrenceStatus(o,now))}${currentTimer(o,occurrenceStatus(o,now),now)}<p class="event-date-note">${o.end?'Ends '+E(formatEventTime(o.end,zone)):E(availability(o,now))}</p>`:'<p>Schedule TBA · no verified regional record.</p>'}</article>`).join('');
  const deadlines=(active?.phases||[]).filter(p=>isEventDeadline(p)&&p.at.kind==='exact'&&Date.parse(p.at.value)>now);
  const urgent=deadlines.filter(p=>Date.parse(p.at.value)-now<=48*60*60*1000);
  const remaining=activeStatus==='ended'?deadlines.filter(p=>['shop','claim'].includes(p.kind)):[];
  const claimNotice=remaining.length?'<p class="event-coverage">This run has ended. Remaining deadlines include '+
    remaining.map(p=>E(p.label)+' · '+E(formatEventTime(p.at,zone))).join(' · ')+'.</p>':'';
  const urgentSummary=urgent.length?`<aside class="event-urgent" aria-label="Confirmed deadlines within 48 hours"><strong>${E(region)} · Closing within 48 hours</strong><ul>${urgent.map(p=>`<li>${E(p.label)} · ${E(formatEventTime(p.at,zone))}</li>`).join('')}</ul></aside>`:'';
  const schedule=`<section class="event-detail-section" id="event-schedule"><h2>Schedule & deadlines</h2><p>Exact times use ${E(zone)}. Date-only announcements retain their source timezone; maintenance estimates are not launch times.</p><div class="event-schedules event-schedules-compact">${regionalOverview}</div>${urgentSummary}<button type="button" id="event-schedule-toggle" class="event-filter-toggle" data-action="event-schedule-toggle" aria-expanded="${scheduleExpanded}" aria-controls="event-schedule-details"><span>Detailed schedules & milestones</span><small>${E(region)} · ${active?.phases?.length||0} milestones</small><span aria-hidden="true">${scheduleExpanded?'▴':'▾'}</span></button><div id="event-schedule-details"${scheduleExpanded?'':' hidden'}><div class="event-schedules">${regionalRuns.map(({region:r,occurrence:o})=>`<article><h3>${E(EVENT_REGIONS[r])}</h3>${o?`<div class="event-period">${period(o,zone,now)}</div>${o.note?`<p>${E(o.note)}</p>`:''}<small>${sourceLinks(o.sourceIds,catalog)}</small>`:'<p>No verified regional record.</p>'}</article>`).join('')}</div>${active?.phases?.length?`<h3>${E(region)} phases & reward deadlines</h3><ul class="event-phases">${active.phases.map(p=>`<li><div><strong>${E(p.label)}</strong><p>${E(formatEventTime(p.at,zone))}</p><small>${sourceLinks(p.sourceIds,catalog)}</small></div>${timer(p.at,isEventDeadline(p)?'Deadline':'Unlock',now)}</li>`).join('')}</ul>`:'<p>No additional milestones have been verified for this occurrence.</p>'}</div></section>`;
  const history=`<section class="event-detail-section" id="event-history"><h2>Release history</h2><p>Original releases, reruns and permanent additions share this encyclopedia entry. Historical rewards belong to their recorded occurrence.</p><ol class="event-history">${[...e.occurrences].sort((a,b)=>(occurrenceSortTime(a)??Infinity)-(occurrenceSortTime(b)??Infinity)).map(o=>`<li><strong>${E(o.region)} · ${E(kindName[o.kind])}</strong> ${badge(occurrenceStatus(o,now))}<div class="event-period">${period(o,zone,now)}</div><small>${sourceLinks(o.sourceIds,catalog)}</small>${(o.revisions||[]).map(r=>`<p class="event-revision">Revised ${E(r.changedAt)}: ${E(r.note)} · ${sourceLinks(r.sourceIds,catalog)}</p>`).join('')}</li>`).join('')}</ol></section>`;
  const used=new Set([...(e.sourceIds||[]),...e.occurrences.flatMap(o=>[...o.sourceIds,...o.start.sourceIds,...(o.end?.sourceIds||[]),...(o.phases||[]).flatMap(p=>p.sourceIds)]),...(e.content||[]).flatMap(i=>[...i.sourceIds,...(i.artwork?.sourceIds||[])]),...(e.stages||[]).flatMap(i=>i.sourceIds),...(e.artwork?.sourceIds||[])]);
  const sourceSection=`<section class="event-detail-section" id="event-sources"><h2>Sources & coverage</h2><p>Reviewed ${E(e.verifiedAt.slice(0,10))}. Koumakan is our primary encyclopedia; publisher notices and client records verify regional schedules and mechanics.</p><ul class="event-source-list">${[...used].map(id=>{const s=catalog.sources[id];return `<li><a class="text-link" href="${E(s.url)}" target="_blank" rel="noopener noreferrer">${E(s.title)} ↗</a><small>${E(s.type)} · ${s.revision?'revision '+E(s.revision)+' · ':''}${s.publishedAt?'published '+E(s.publishedAt)+' · ':''}checked ${E(s.checkedAt.slice(0,10))}${s.revisedAt?' · revised '+E(s.revisedAt):''}</small></li>`;}).join('')}</ul>${e.artwork?'<p class="event-art-credit">Original game artwork belongs to its respective rights holders. Images are served by the attributed source; AVALON is an unofficial fan project.</p>':''}<h3>Still to document</h3><ul>${e.missing.map(m=>`<li>${E(m)}</li>`).join('')}</ul></section>`;
  return `<div class="event-detail"><a class="outline-btn compact" href="#/events">← All events</a><header class="event-detail-heading"><div class="eyebrow">${E(EVENT_CATEGORIES[e.category])}${e.franchise?' · '+E(e.franchise):''}</div><h1>${E(eventOccurrenceTitle(e,active))}</h1><p>${E(active?.capsuleOption ? active.note : e.description)}</p>${previews(e,active,12)}</header>${art(e,active)}<div class="event-detail-tools">${select('region','Content for server',Object.entries(EVENT_REGIONS),region)}${select('occurrence','Occurrence',runs.map(o=>[o.id,kindName[o.kind]+' · '+(o.start.date||o.start.value?.slice(0,10)||'addition date TBA')]),active?.id)}<span>Times: ${E(zone)}</span>${activeStatus?badge(activeStatus):''}</div><nav class="event-detail-nav" aria-label="Event information sections">${[['event-schedule','Schedule'],['event-rewards','Obtainable content'],['event-stages','Stages'],['event-history','History'],['event-sources','Sources']].map(([id,title])=>`<button class="filter-chip" data-action="event-jump" data-section="${id}">${title}</button>`).join('')}</nav>${e.synopsis?`<section class="event-detail-section"><h2>Story</h2><p>${E(e.synopsis)}</p></section>`:''}${schedule}<div id="event-rewards"><div class="event-section-title"><h2>${E(region)} ${activeStatus==='ended'?'historical rewards':'recorded content'}</h2><span>${active?E(kindName[active.kind]):'Unverified region'}</span></div>${claimNotice||(activeStatus==='ended'?'<p class="event-coverage">This run has ended. These are its recorded rewards; they do not establish current availability.</p>':active?.kind==='war-archives'?`<p class="event-coverage">${E(availability(active,now))}. Only content verified for this regional permanent addition is listed; original limited rewards are kept in their historical occurrences.</p>`:'')}${sections||'<p class="event-empty">We do not yet have verified rewards for this server and occurrence.</p>'}</div><section class="event-detail-section" id="event-stages"><h2>Stages & encounter notes</h2>${archive}${dossiers}${stages.length?`<div class="event-content-grid">${stages.map(s=>`<article class="event-content-item"><h3>${E(s.name)}</h3><p>${E(s.description||'')}</p>${s.difficulty?`<p>Difficulty: ${E(s.difficulty)}</p>`:''}${s.boss?`<p>Boss: ${E(s.boss.name||'TBA')}${s.boss.level?' · Lv. '+E(s.boss.level):''}${s.boss.armor?' · '+E(s.boss.armor)+' armor':''}</p>`:''}${s.requirements?`<p>Unlock: ${E(s.requirements)}</p>`:''}${stageLink(s)}<small>${sourceLinks(s.sourceIds,catalog)}</small></article>`).join('')}</div>`:(dossiers||archive)?'':'<p>Stage and enemy records have not been verified for this occurrence.</p>'}<div class="event-fleet-note"><h3>Fleet Lab</h3><p>Event-specific fleet recommendations await verified encounter models and battle validation. You can plan manually in the existing Fleet Lab.</p><button class="outline-btn compact" data-action="event-fleet">Open Fleet Lab · Events</button></div></section>${history}${sourceSection}</div>`;
}

function deadlineAgenda(catalog,filters,now){
  const items=eventDeadlines(catalog,filters,now);
  if(!items.length)return '';
  return '<section class="event-agenda" aria-label="Upcoming deadlines"><h2>'+E(filters.region)+' deadlines · '+items.length+'</h2><ul>'+
    items.map(({event,occurrence,phase,time})=>
      '<li><a href="'+eventHref(event,occurrence)+'"><span>'+E(phase.label)+
      '<small>'+E(eventOccurrenceTitle(event,occurrence))+'</small></span><time datetime="'+E(phase.at.value)+'">'+
      (time-now<=48*3600000?'Due soon · ':'')+E(formatEventTime(phase.at,filters.zone))+'</time></a></li>'
    ).join('')+'</ul></section>';
}
