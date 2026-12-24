import test from 'node:test';
import assert from 'node:assert/strict';
import {allocate,distribute,replacement} from '../src/gear-allocation.js';
import {swapReport} from '../src/tactician.js';

const gear=(id,equipLimit=0)=>({sourceId:id,id,name:id,equipLimit});
const [a,b,c,d]=['a','b','c','d'].map(id=>gear(id));
const supply=(...items)=>new Map(items.map(x=>[x.id,1]));
const slot=(position,candidates,saved,group=position,index=0)=>({position,candidates,saved:saved?.id,group,index});
const signature=picks=>[...picks].map(([r,x])=>r.position+'='+x.id).sort();

test('four-fleet augmenting path recovers the slot lost by first-fit, independent of row and inventory order',()=>{
  // Greedy takes a, b, then nothing, then c. Moving Alpha to c frees a.
  const rows=[slot('Alpha',[a,c]),slot('Bravo',[a,b]),slot('Charlie',[a,b]),slot('Delta',[c,d])];
  const {picks,limited}=allocate(rows,supply(a,b,c,d));
  assert.equal(limited,false);
  assert.equal(picks.size,4);
  assert.equal(picks.get(rows[0]),c);
  assert.deepEqual(signature(allocate(rows.reverse(),supply(d,c,b,a)).picks),signature(picks));
});
test('saved contention goes to the ship without a fallback, but never trades a saved pick for more fills',()=>{
  const rows=[slot('A',[a,b],a),slot('B',[a,c],a),slot('C',[c])];
  const stock=supply(a,b,c);
  assert.deepEqual(signature(allocate(rows,stock).picks),['A=b','B=a','C=c']);
  rows[1].saved=null;
  assert.deepEqual(signature(allocate(rows,stock).picks),['A=a','C=c']);
});
test('limit groups span different IDs and slots. A forced swap must release the old group first',()=>{
  const x=gear('x',1),y=gear('y',1);
  const rows=[slot('A',[x,b],null,'ship'),slot('B',[y,c],null,'ship',1),slot('C',[b,c])];
  const stock=supply(x,y,b,c);
  const plan=distribute(rows,stock);
  assert.equal(plan.filter(r=>r.selected).length,3);
  assert.equal(plan.filter(r=>r.selected.equipLimit===1).length,1);
  const solo=slot('Single',[x,y],x);
  distribute([solo],stock);
  assert.equal(solo.alternative,y);
  assert.equal(replacement([solo],stock,solo,y).changes.length,0);
});
test('counterfactual reuses released copy, reports displaced save and leaves the baseline unchanged',()=>{
  const stock=supply(a,b);
  const rows=distribute([slot('Alpha',[a,b],a),slot('Bravo',[b,a],b)],stock);
  const before=structuredClone(rows);
  const report=swapReport({rows,total:2,stock},0);
  assert.match(report,/Releases a/);
  assert.match(report,/Bravo.*b → a.*saved pick displaced/);
  assert.deepEqual(rows,before);
  assert.deepEqual(stock,supply(a,b));
  assert.throws(()=>replacement(rows,stock,rows[0],c),/Unavailable/);
  const blocked=distribute([slot('Alpha',[a,b],a),slot('Bravo',[b],b)],stock);
  assert.match(swapReport({rows:blocked,total:2,stock},0),/Bravo.*b → Empty/);
});
test('bounded search returns a legal incumbent even at zero residual scans',()=>{
  const rows=[slot('A',[a,b],a),slot('B',[a],a),slot('C',[a,b])];
  const {picks,limited}=allocate(rows,supply(a,b),{scans:0});
  assert(limited);
  assert.equal(new Set(picks.values()).size,picks.size);
  assert.equal(picks.get(rows[1]),a);
});

// Independent enumeration deliberately uses no solver helpers.
function oracle(rows,stock){
  let best=0;
  const taken=[];
  function visit(i,score){
    if(i===rows.length){best=Math.max(best,score);return;}
    visit(i+1,score);
    const row=rows[i];
    for(const x of row.candidates){
      if(taken.filter(t=>t.x.id===x.id).length>=stock.get(x.id))continue;
      if(taken.some(t=>t.r.group===row.group&&(
        x.equipLimit&&x.equipLimit===t.x.equipLimit||
        row.kind==='auxiliary'&&t.r.kind===row.kind&&t.x.id===x.id&&
          (row.saved!==x.id||t.r.saved!==x.id))))continue;
      taken.push({r:row,x});
      visit(i+1,score+1+(row.saved===x.id?rows.length+1:0));
      taken.pop();
    }
  }
  visit(0,0);
  return best;
}
test('small seeded inventories match exhaustive saved-count then fill-count enumeration',()=>{
  let seed=31;
  const rand=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)%n;
  for(let i=0;i<300;i++){
    const pool=[gear('x',1),gear('y',1),a,b];
    const stock=new Map(pool.map(x=>[x.id,rand(3)]));
    const rows=Array.from({length:5},(_,j)=>({
      ...slot(String(j),pool.filter(()=>rand(3)),pool[rand(6)],String(j%2),j),
      kind:rand(2)?'auxiliary':'weapon'
    }));
    const {picks,limited}=allocate(rows,stock);
    assert.equal(limited,false);
    assert.equal([...picks].reduce((s,[r,x])=>s+1+(r.saved===x.id?6:0),0),oracle(rows,stock),'case '+i);
  }
});

test('24 OpSi ships share stock across 120 gear slots without expanding large counts',()=>{
  const items=Array.from({length:30},(_,i)=>gear('item-'+i));
  const stock=new Map(items.map((x,i)=>[x.id,i===29?Number.MAX_SAFE_INTEGER:4]));
  const rows=Array.from({length:120},(_,i)=>({
    ...slot('ship-'+Math.floor(i/5),items,i%5===0?items[0]:null,String(Math.floor(i/5)),i%5),
    fleet:'opsi-'+'abcd'[Math.floor(i/30)],kind:i%5>2?'auxiliary':'weapon'
  }));
  const {picks,limited}=allocate(rows,stock);
  assert.equal(limited,false);
  assert.equal(picks.size,120);
  assert.equal([...picks].filter(([r,x])=>r.saved===x.id).length,4);
  for(const x of items)assert([...picks.values()].filter(y=>x===y).length<=stock.get(x.id));
  for(let i=0;i<120;i+=5)assert.notEqual(picks.get(rows[i+3]),picks.get(rows[i+4]));
});
