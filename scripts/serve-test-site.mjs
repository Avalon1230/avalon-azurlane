import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';

export async function serveTestSite(root=resolve('.')){
  const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json'};
  const server=createServer(async(req,res)=>{
    try{
      const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
      const file=resolve(root,'.'+(path==='/'?'/index.html':path));
      if(!file.startsWith(root+sep)){res.writeHead(403).end();return;}
      const bytes=await readFile(file);
      res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'}).end(bytes);
    }catch{res.writeHead(404).end();}
  });
  await new Promise((done,fail)=>server.once('error',fail).listen(0,'127.0.0.1',done));
  return {origin:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(done=>server.close(done))};
}
