import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import catalog from '../data/events/catalog.json' with {type:'json'};
import hashes from '../docs/reconciliation/prism-icons.json' with {type:'json'};
import {eventPreviews} from '../src/event-previews.js';

const urls=new Set();
for(const event of catalog.events)for(const run of event.occurrences){
  for(const [url] of eventPreviews(event,run))urls.add(url);
}
assert.equal(urls.size,Object.keys(hashes).length);
for(const url of urls){
  const id=url.match(/images\/(?:skin|equipment)\/(\d+)/)[1];
  const response=await fetch(url,{signal:AbortSignal.timeout(30000)});
  assert.equal(response.status,200,url);
  const bytes=Buffer.from(await response.arrayBuffer());
  assert.equal(bytes.toString('hex',0,8),'89504e470d0a1a0a',url);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hashes[id],url);
}
console.log('Verified',urls.size,'event preview icons');
