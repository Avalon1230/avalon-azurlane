import test from 'node:test';
import assert from 'node:assert/strict';
import {clientResponse} from '../scripts/client-response.mjs';

test('a temporary upstream failure can recover without consuming the final response',async()=>{
  const delays=[],statuses=[503,502,200];
  const response=await clientResponse('fixture',{get:async()=>new Response('data',{status:statuses.shift()}),wait:n=>delays.push(n)});
  assert.deepEqual(delays,[1000,2000]);
  assert.equal(response.status,200);
  assert.equal(await response.text(),'data');
});
test('limit retries and preserve permanent errors and long retry instructions',async()=>{
  for(const [status,headers,expected] of [[504,{},3],[404,{},1],[503,{'Retry-After':'90'},1],[429,{},1]]){
    let calls=0;
    const response=await clientResponse('fixture',{get:async()=>{calls++;return new Response(null,{status,headers});},wait:()=>{}});
    assert.equal(response.status,status);
    assert.equal(calls,expected);
  }
});
