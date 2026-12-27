import test from 'node:test';
import assert from 'node:assert/strict';
import {queueTotals,balance} from '../src/academy-queue.js';
import {academyRows,plans} from '../src/progression.js';

test('Academy totals count repeated costs and missions independently in slot order',()=>{
  const {minutes,costs,slots}=queueTotals([851,1813,851,1804,1826]);
  assert.equal(minutes,810);
  assert.deepEqual([...costs],[[1,11000],[20001,5]]);
  assert.deepEqual(slots.map(row=>row.end),[150,180,330,570,810]);
  assert.deepEqual(slots.map(row=>row.task),[0,0,0,52010,52011]);
  assert.equal(queueTotals([1804,1826]).costs.size,0);
  assert.equal(queueTotals([]).minutes,0);
});
test('Every grouped project preserves its underlying queue costs and duration',()=>{
  for(const row of academyRows({...plans,series:'all'})){
    const {costs,minutes,slots}=queueTotals([row.id]);
    assert.deepEqual([...costs],row.items);
    assert.equal(minutes,row.minutes);
    assert.equal(slots[0].code,row.code);
    assert.equal(slots[0].task,row.task);
  }
});
test('Optional stock distinguishes unknown from zero and rejects non-integers',()=>{
  assert.equal(balance(3000,''),'');
  assert.equal(balance(3000,'0'),'Short by 3,000');
  assert.equal(balance(3000,'3000'),'0 left');
  assert.equal(balance(5,'12'),'7 left');
  for(const n of ['-1','1.5','1e4','1000000000','<script>'])assert.match(balance(5,n),/^Enter /);
});
