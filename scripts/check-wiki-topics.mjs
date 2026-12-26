// One bounded request. Never publish an upstream change automatically.
import {wikiTopics} from '../src/wiki-topics.js';
import {pathToFileURL} from 'node:url';

export function changes(pages) {
  return wikiTopics.map(([title,reviewed])=>{
    const current=pages.find(p=>p.title===title.replaceAll('_',' '))?.revisions?.[0];
    const latest=current?.revid;
    return {title,reviewed,latest,timestamp:current?.timestamp,
      status:!Number.isSafeInteger(latest)?'unavailable':latest===reviewed?'unchanged':'review'};
  });
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const url=new URL('https://azurlane.koumakan.jp/w/api.php');
  url.search=new URLSearchParams({action:'query',format:'json',formatversion:'2',prop:'revisions',
    rvprop:'ids|timestamp',titles:wikiTopics.map(([title])=>title).join('|')});
  try{
    const response=await fetch(url,{headers:{'User-Agent':'AVALON/0.10.0 (https://github.com/Avalon1230/avalon-azurlane)'},signal:AbortSignal.timeout(20000)});
    if(!response.ok)throw Error('HTTP '+response.status);
    const rows=changes((await response.json()).query.pages);
    console.log(JSON.stringify(rows,null,2));
    if(rows.some(r=>r.status==='unavailable'))process.exitCode=2;
    else if(rows.some(r=>r.status==='review'))process.exitCode=1;
  }catch(error){
    console.error('Wiki unavailable. No coverage conclusions.',error.message);
    process.exitCode=2;
  }
}
