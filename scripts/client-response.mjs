import {setTimeout as delay} from 'node:timers/promises';

// Only replay read-only requests when the upstream reports a temporary error.
// Callers retain their HTTP checks and pinned digest checks on the final body.
export async function clientResponse(url,{timeout=60000,get=fetch,wait=delay}={}){
  for(let attempt=0; ;attempt++){
    const response=await get(url,{signal:AbortSignal.timeout(timeout)});
    if(attempt===2||![502,503,504].includes(response.status))return response;
    const retry=response.headers.get('retry-after');
    const ms=retry===null?1000*2**attempt:Number(retry)*1000;
    if(!Number.isFinite(ms)||ms<0||ms>15000)return response;
    await response.body?.cancel();
    console.warn('Temporary client source HTTP '+response.status+', retry '+(attempt+1));
    await wait(ms);
  }
}
