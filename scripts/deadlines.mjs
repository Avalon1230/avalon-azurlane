import catalog from '../data/events/catalog.json' with {type:'json'};
import {EVENT_REGIONS,eventDeadlines} from '../src/events.js';

const now=Date.now();
console.log('Partial catalog reviewed',catalog.updatedAt,'as of',new Date(now).toISOString());
for(const region of Object.keys(EVENT_REGIONS)){
  const rows=eventDeadlines(catalog,{region},now);
  console.log('\n'+region,rows.length,'exact action deadlines');
  for(const {event,occurrence,phase} of rows){
    console.log(phase.at.value,event.title,occurrence.id,phase.label);
    for(const id of new Set([...phase.at.sourceIds,...phase.sourceIds])){
      console.log(' ',catalog.sources[id].url);
    }
  }
}
