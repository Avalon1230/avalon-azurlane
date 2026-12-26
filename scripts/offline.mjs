// Loopback only. Serve the checked release files from memory, without remote feeds.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {BUILD} from '../src/release-data.js';

const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.md':'text/plain'};
const digest=b=>createHash('sha256').update(b).digest('hex');
export async function offline(port=49149){
  const get=file=>readFile(new URL('../'+file,import.meta.url));
  const manifest=await get('data/deployment.json');
  const {files,status,version,fingerprint}=JSON.parse(manifest);
  assert.deepEqual({status,version,fingerprint},BUILD);
  assert.equal(digest(JSON.stringify(files)),fingerprint);
  const allowed=new Map([['/data/deployment.json',manifest],['/src/release-data.js',await get('src/release-data.js')]]);
  for(const [file,hash] of Object.entries(files)){
    assert(/^(index\.html|CHANGELOG\.md|(?:src|data|assets)\/[\w./-]+)$/.test(file)&&!file.includes('..'));
    const body=await get(file);
    assert.equal(digest(body),hash,file+' differs from the release');
    allowed.set('/'+file,body);
  }
  const server=createServer((req,res)=>{
    const path=req.url.split('?')[0]||'/';
    const key=path==='/'?'/index.html':path;
    if(req.headers.host!==server.address().address+':'+server.address().port||
       !['GET','HEAD'].includes(req.method)||!allowed.has(key)){
      res.writeHead(404).end();return;
    }
    res.writeHead(200,{'Content-Type':types[extname(key)]+'; charset=utf-8','Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"});
    res.end(allowed.get(key));
  });
  await new Promise((ok,fail)=>server.once('error',fail).listen(port,'127.0.0.1',ok));
  return server;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  await offline();
  console.log('AVALON '+BUILD.version+' · http://127.0.0.1:49149/ · Ctrl+C to stop');
  console.log('Local storage is separate from the public site. Remote catalogs and artwork are unavailable.');
}
