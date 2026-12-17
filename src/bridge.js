import {eventRows,occurrenceSortTime,dateInZone,safeEventUrl,isEventDeadline} from './events.js';

export const SERVER_ZONES={EN:'Etc/GMT+7',JP:'Asia/Tokyo',CN:'Asia/Shanghai'};

// The Bridge reads all occurrences on the selected server independently of Events search filters.
export function bridgeOperations(catalog,region,now){
  const rows=eventRows(catalog,{region,view:'timeline'},now);
  const ongoing=rows.filter(row=>row.section==='ongoing');
  const upcoming=rows.filter(row=>row.section==='upcoming').sort((a,b)=>
    (occurrenceSortTime(a.occurrence)??Infinity)-(occurrenceSortTime(b.occurrence)??Infinity));
  const deadlines=[],maintenance=[],sources=new Set();
  for(const row of rows){
    const {event,occurrence:o,status,section}=row;
    const phases=o.phases||[];
    const references=[o,o.start,o.end,...phases,...phases.map(p=>p.at),...(o.revisions||[])];
    for(const record of references)for(const id of record?.sourceIds||[])sources.add(id);
    // A multi-region item may cite notices for several servers. Only add item-specific
    // dispatches when the item's provenance belongs to this server alone.
    for(const item of event.content||[]){
      if(item.regions.length===1&&item.regions[0]===region&&item.occurrenceIds.includes(o.id)){
        for(const id of item.sourceIds)sources.add(id);
      }
    }
    const construction=phases.some(phase=>phase.kind==='construction');
    const sameEnd=phase=>phase.at.kind===o.end?.kind&&(phase.at.value||phase.at.date)===(o.end.value||o.end.date);
    if(section==='ongoing'&&o.end?.kind==='exact'&&Date.parse(o.end.value)>now){
      const frame=phases.find(p=>p.id==='claim-frame'&&sameEnd(p));
      const label=construction?'Stages and limited construction end':frame?.label||'Operation ends';
      deadlines.push({row,id:'end',label,at:o.end});
    }
    if(section==='ongoing'||status==='ended'){
      for(const phase of phases){
        const coveredByEnd=(phase.kind==='construction'||phase.id==='claim-frame')&&sameEnd(phase);
        if(isEventDeadline(phase)&&phase.at.kind==='exact'&&Date.parse(phase.at.value)>now&&!coveredByEnd){
          deadlines.push({row,id:'phase-'+phase.id,label:phase.label,at:phase.at});
        }
        if(phase.kind==='stage-close'&&phase.at.kind==='maintenance-close'&&!sameEnd(phase)&&dateInZone(now,phase.at.zone)<=phase.at.date){
          maintenance.push({row,label:phase.label,at:phase.at});
        }
      }
    }
    if(section==='upcoming'&&o.start.kind==='maintenance')maintenance.push({row,label:'Opens after maintenance',at:o.start});
    if((section==='upcoming'||section==='ongoing')&&o.end?.kind==='maintenance-close'){
      maintenance.push({row,label:construction?'Stages and limited construction close':'Closes at maintenance',at:o.end});
    }
  }
  deadlines.sort((a,b)=>Date.parse(a.at.value)-Date.parse(b.at.value));
  maintenance.sort((a,b)=>a.at.date.localeCompare(b.at.date));
  const publicationDay=dateInZone(now,SERVER_ZONES[region]);
  const dispatches=new Map();
  for(const id of sources){
    const source=catalog.sources[id];
    if(source?.type==='official'&&safeEventUrl(source.url)&&(!source.publishedAt||source.publishedAt<=publicationDay))dispatches.set(source.url,source);
  }
  const recent=rows.filter(({occurrence:o,status})=>o.releaseState==='released'&&Date.parse(o.releaseConfirmedAt)<=now&&
    ['ongoing','maintenance','permanent','ended'].includes(status)&&occurrenceSortTime(o)!==null);
  const notices=[...dispatches.values()].sort((a,b)=>(b.publishedAt||'').localeCompare(a.publishedAt||''));
  return {ongoing,upcoming,deadlines,maintenance,recent,notices};
}

export function bridgeDate(instant,zone){
  return new Intl.DateTimeFormat('en-GB',{timeZone:zone,day:'2-digit',month:'short',year:'numeric'}).format(new Date(instant));
}
