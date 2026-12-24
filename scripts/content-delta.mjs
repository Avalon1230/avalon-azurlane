/** Compare reviewed records to a local Git revision without fetching or writing. */
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual as equal} from 'node:util';
import assert from 'node:assert/strict';
import {validateEventCatalog} from '../src/events.js';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024});
const base=git('rev-parse','--verify','--end-of-options',(process.argv[2]||'origin/main')+'^{commit}').trim();
const old=file=>JSON.parse(git('show',base+':'+file));
const current=file=>JSON.parse(readFileSync(file,'utf8'));
const path='data/events/catalog.json',before=old(path),after=current(path);
assert.deepEqual(validateEventCatalog(after),[]);
const index=rows=>Object.fromEntries(rows.map(row=>[row.id,row]));
function changes(a,b){
 return {added:Object.keys(b).filter(k=>!Object.hasOwn(a,k)),removed:Object.keys(a).filter(k=>!Object.hasOwn(b,k)),
   changed:Object.keys(b).filter(k=>Object.hasOwn(a,k)&&!equal(a[k],b[k]))};
}
const regional=(c,region)=>index(c.events.flatMap(e=>e.occurrences.filter(o=>o.region===region)));
const manifest='data/deployment.json',build=current(manifest);
console.log(JSON.stringify({base,version:build.version,fingerprint:build.fingerprint,
 events:changes(index(before.events),index(after.events)),sources:changes(before.sources,after.sources),
 runs:Object.fromEntries(['EN','JP','CN'].map(r=>[r,changes(regional(before,r),regional(after,r))])),
 inputs:changes(old(manifest).files,build.files)},null,2));
