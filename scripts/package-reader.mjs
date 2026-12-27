// Archive the finalized commit, never untracked files or browser data.
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readReleaseDocuments} from './release-documents.mjs';
import {releaseErrors} from './release-consistency.mjs';
import {buildRelease} from './build-release.mjs';

const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const head=git('rev-parse','HEAD');
assert.equal(git('status','--porcelain','--untracked-files=normal'),'','Package from a clean checkout');
const docs=await readReleaseDocuments('.');
assert.deepEqual(releaseErrors(docs,{requireReleased:true}),[]);
const {version,files}=await buildRelease('.',{check:true});
const base='AVALON-'+version;
const zip=base+'.zip';
await mkdir('dist',{recursive:true});
const paths=[...Object.keys(files),'src/release-data.js','data/deployment.json','scripts/offline.mjs',
  'THIRD_PARTY_NOTICES.md','START-HERE.md','package.json'];
git('archive','--format=zip','--prefix='+base+'/','--output=dist/'+zip,head,'--',...paths);
const hash=createHash('sha256').update(await readFile('dist/'+zip)).digest('hex');
await writeFile('dist/'+zip+'.sha256',hash+'  '+zip+'\n');
console.log(head,zip,hash);
