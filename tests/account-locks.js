import assert from 'node:assert/strict';
import {ACCOUNT_KEY} from '../src/account.js';

// Model the two independent Web Lock names. The optional writer claim never
// queues. The account lock always serializes callbacks, including after errors.
export function accountLocks(){
  let claimed=false,queue=Promise.resolve();
  return {async request(name,{mode,ifAvailable},fn){
    assert.equal(mode,'exclusive');
    if(name===ACCOUNT_KEY+':writer'){
      assert.equal(ifAvailable,true);
      if(claimed)return fn(null);
      claimed=true;
      try{return await fn({name,mode});}
      finally{claimed=false;}
    }
    assert.equal(name,ACCOUNT_KEY);
    assert.equal(ifAvailable,undefined);
    const result=queue.then(()=>fn({name,mode}));
    queue=result.catch(()=>{});
    return result;
  }};
}
