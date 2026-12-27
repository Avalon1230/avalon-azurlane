import test from 'node:test';
import assert from 'node:assert/strict';
import {academyRows,plans,metaResults,remaining} from '../src/progression.js';
import {meta,projects,archives,labels,conditions} from '../src/progression-data.js';
import {archiveStages} from '../src/events-view.js';
import {offline} from '../scripts/offline.mjs';

test('academy filters, groups repeated listings and preserves verified costs',()=>{
  assert.equal(projects.length,773);
  for(const [,series,,time,,task,items] of projects){
    assert(series>=1&&series<=9&&time>0);
    assert(!task||conditions[task]);
    for(const [key,n] of items)assert(labels[key]&&n>0);
  }
  const matches=academyRows({...plans,query:'valparaiso'});
  assert(matches.some(r=>r.code==='D-737-MI'&&r.items[0][1]===3000));
  const free=academyRows({...plans,budget:'free',minutes:'360'});
  assert(free.length&&free.every(r=>!r.items.length&&r.minutes<=360));
  assert.equal(free.filter(r=>r.code==='C-153-MI').length,1);
  assert.equal(academyRows({...plans,level:'1'}).length,0);
});
test('META calculations respect the selected Dock copy, manual overrides and track bounds',()=>{
  assert.equal(Object.keys(meta).length,69);
  const snapshot={data:{ships:{970701:{copies:[{breaks:2},{breaks:3}]}}}};
  const p={...plans,points:'4999'};
  const html=metaResults(p,snapshot);
  assert.match(html,/1 points? to 5,000/);
  assert.match(html,/10,000 coins total/);
  assert.match(metaResults({...p,copy:'1'},snapshot),/All three breaks complete/);
  assert.match(metaResults({...p,breaks:'0'},snapshot),/14,000 coins total/);
  assert.equal(snapshot.data.ships[970701].copies[0].breaks,2);
  assert.deepEqual(remaining([[1,2],[1,4],[1,3]],1),[[1,7]]);
  assert.equal(remaining([],1),null);
  assert.equal(remaining([],''),null);
});
test('archive records never leak into original or non-EN runs',()=>{
  assert.equal(Object.keys(archives).length,50);
  assert.equal(Object.values(archives).flatMap(x=>x.stages).length,481);
  const run={region:'EN',kind:'war-archives',releaseState:'released'};
  const show=o=>archiveStages('virtual-tower',{...run,...o});
  assert.match(show(),/SP4.*Boss Lv. 80/);
  for(const o of [{region:'JP'},{kind:'original'},{releaseState:'scheduled'}])assert.equal(show(o),'');
});
test('local reader only serves the manifest and build artifacts',async t=>{
  const server=await offline(0);
  t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port;
  const page=await fetch(base);
  assert.match(page.headers.get('content-security-policy'),/default-src 'self'/);
  for(const path of ['/.git/config','/docs/PROJECT_STATUS.md','/scripts/offline.mjs'])assert.equal((await fetch(base+path)).status,404);
  assert.equal((await fetch(base,{method:'POST'})).status,404);
});
