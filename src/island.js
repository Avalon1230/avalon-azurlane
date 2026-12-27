import {labels,recipes} from './island-data.js';
import {escapeHtml as esc} from './domain.js';

// Visit every consumer before rounding the shared ingredient to whole batches.
export function productionPlan(product,quantity,stock={}){
  if(!Object.hasOwn(recipes,product)||!Number.isInteger(quantity)||quantity<1||quantity>9999)throw RangeError('Invalid target');
  const order=[],seen=new Set(),demand={[product]:quantity};
  function visit(id){
    if(seen.has(id))return;
    seen.add(id);
    for(const [key] of recipes[id]?.inputs||[])visit(key);
    order.push(id);
  }
  visit(Number(product));
  const steps=[];
  for(const id of order.reverse()){
    const have=stock[id]??0;
    if(!Number.isSafeInteger(have)||have<0||have>999999)throw RangeError('Invalid stock');
    const needed=demand[id],missing=Math.max(0,needed-have),recipe=recipes[id];
    const batches=recipe?Math.ceil(missing/recipe.yieldCount):0;
    for(const [key,n] of recipe?.inputs||[])demand[key]=(demand[key]||0)+n*batches;
    steps.push({id,needed,missing,batches,extra:recipe?batches*recipe.yieldCount-missing:0});
  }
  return steps.reverse();
}

const draft={product:3012,quantity:'1',stock:{}};
const products=Object.keys(recipes).sort((a,b)=>labels[a].localeCompare(labels[b],'en'));
const amount=n=>n.toLocaleString('en-US');
function results(){
  const {product,quantity,stock}=draft;
  try{
    const steps=productionPlan(product,Number(quantity),stock);
    const collect=steps.filter(x=>!recipes[x.id]&&x.missing);
    const work=steps.filter(x=>x.batches);
    const row=({id,batches,extra})=>{
      const {yieldCount,inputs}=recipes[id];
      return `<li><b>${esc(labels[id])} × ${amount(batches*yieldCount)}</b> · ${amount(batches)} batch${batches===1?'':'es'}${extra?' · '+amount(extra)+' extra':''}
        <div>${inputs.map(([key,n])=>esc(labels[key])+' × '+amount(n*batches)).join(' + ')||'No listed inputs'}</div></li>`;
    };
    return `<h2>Gather first</h2><p>${collect.map(x=>esc(labels[x.id])+' × '+amount(x.missing)).join(' · ')||'No outside materials needed.'}</p>
      <h2>Production order</h2>${work.length?'<ol>'+work.map(row).join('')+'</ol>':'Your stock covers the target.'}`;
  }catch{return '<p>Use a target of 1–9,999 and stock of 0–999,999. Enter whole numbers.</p>';}
}
export function islandView(){
  const {product,quantity,stock}=draft;
  const fields=productionPlan(product,1).map(({id})=>`<label>${esc(labels[id])}<input data-stock="${id}" type="number" min="0" max="999999" placeholder="0" value="${stock[id]??''}"></label>`).join('');
  return `<section class="island"><header class="page-heading"><span class="eyebrow">ISLAND PLANNER · EN</span>
    <h1>Production chain</h1><p>Choose what to make. Whole commission batches cover the target after using your stock. Inputs last until reload.</p></header>
    <div class="island-grid"><div><label>Product<select id="island-product">${products.map(id=>`<option value="${id}" ${Number(id)===product?'selected':''}>${esc(labels[id])}</option>`).join('')}</select></label>
    <label>Target quantity<input id="island-target" type="number" min="1" max="9999" value="${esc(quantity)}"></label>
    <button type="button" class="ghost-btn" id="island-jump">View production order ↓</button><h2>In stock</h2>${fields}<button type="button" class="outline-btn" id="island-reset">Clear all stock</button></div>
    <div id="island-results" role="status" tabindex="-1">${results()}</div></div>
    <p>EN formula ${recipes[product].id} · Base commission yields only. Check unlocks, seasonal access and assignment limits in game. Manual harvests, bonuses, secondary drops and time are excluded.</p></section>`;
}
export function islandInput({target}){
  const panel=target.closest('.island');
  if(!panel)return;
  if(target.id==='island-product'||target.id==='island-reset'){
    if(target.id==='island-reset')draft.stock={};
    else draft.product=Number(target.value);
    panel.outerHTML=islandView();
    document.getElementById(target.id).focus();
    return;
  }
  if(target.id==='island-target')draft.quantity=target.value;
  else if(target.dataset.stock)draft.stock[target.dataset.stock]=target.validity.badInput?NaN:Number(target.value);
  else return;
  panel.querySelector('#island-results').innerHTML=results();
}
