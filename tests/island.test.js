import test from 'node:test';
import assert from 'node:assert/strict';
import {productionPlan} from '../src/island.js';
import {recipes,labels} from '../src/island-data.js';

test('all EN recipes produce acyclic, balanced plans including shared materials',()=>{
  assert.equal(Object.keys(recipes).length,154);
  for(const id of Object.keys(recipes)){
    const rows=productionPlan(id,9999);
    assert.equal(rows.at(-1).id,Number(id));
    const expected={[id]:9999};
    const visited=new Set();
    for(const row of rows.reverse()){
      assert(labels[row.id]);
      assert.equal(row.needed,expected[row.id]);
      visited.add(row.id);
      const recipe=recipes[row.id];
      if(!recipe)continue;
      assert.equal(row.batches*recipe.yieldCount,row.needed+row.extra);
      assert(row.extra>=0&&row.extra<recipe.yieldCount);
      for(const [key,n] of recipe.inputs){
        assert(!visited.has(key));
        expected[key]=(expected[key]||0)+n*row.batches;
      }
    }
    assert.equal(Object.keys(expected).length,visited.size);
  }
});
test('tofu batches use intermediate stock before planting',()=>{
  const get=stock=>productionPlan(3012,9,stock).find(x=>x.id===1006).missing;
  assert.equal(get({}),18);
  assert.equal(get({3011:2}),9);
  assert.equal(get({3012:1,1006:8}),1);
  assert.equal(get({3012:9}),0);
});
test('reject out of range targets and stock',()=>{
  for(const n of [0,-1,1.5,10000,NaN])assert.throws(()=>productionPlan(3011,n));
  assert.throws(()=>productionPlan('constructor',1));
  assert.throws(()=>productionPlan(3011,1,{2006:-1}));
});
