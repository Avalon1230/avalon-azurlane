import {FORGE_GEAR} from './forge-data.js';
import {FLEET_BLUEPRINTS} from './catalog.js';
import {escapeHtml as E} from './domain.js';
import {confirmedRoster} from './fleet-suggest.js';
import {gameShipSlots} from './game-slot-manifest.js';
import {verifiedShipSlots,candidatesForSlot} from './loadout-intelligence.js';
import {compareSlot} from './combat-evaluate.js';
import {researchShip} from './research-ships.js';

// One ledger for the entire formation. Only selected items consume copies.
// Stable sorting preserves fleet/position order on ties.
export function distribute(rows,stock){
  const auxiliaries=new Set(),remaining=new Map(stock),limits=new Map(),uses=new Map();
  const available=(row,item)=>item&&(!stock||remaining.get(item.sourceId)>0)&&
    (!item.equipLimit||!limits.get(row.group)?.has(item.equipLimit));
  function reserve(row,item){
    if(!available(row,item))return;
    row.selected=item;
    if(row.kind==='auxiliary')auxiliaries.add(row.group+'/'+item.sourceId);
    if(stock)remaining.set(item.sourceId,remaining.get(item.sourceId)-1);
    if(!limits.has(row.group))limits.set(row.group,new Set());
    if(item.equipLimit)limits.get(row.group).add(item.equipLimit);
    if(!uses.has(item.sourceId))uses.set(item.sourceId,[]);
    uses.get(item.sourceId).push(row.position);
  }
  for(const row of rows){
    if(!row.saved)continue;
    const item=row.candidates.find(x=>x.id===row.saved);
    reserve(row,item);
    if(!row.selected)row.warning=!item?'Saved pick unavailable or incompatible':
      stock&&!stock.has(item.sourceId)?'Saved quantity unknown':
      stock&&stock.get(item.sourceId)===0?'Saved quantity zero':
      stock&&!remaining.get(item.sourceId)?'Saved copy used by '+uses.get(item.sourceId).join(', '):
      'Saved pick shares a limit group';
  }
  const pending=rows.filter(row=>!row.selected);
  for(const row of pending)row.options=row.candidates.filter(item=>available(row,item));
  pending.sort((a,b)=>a.options.length-b.options.length);
  const distinct=(row,item)=>row.kind!=='auxiliary'||!auxiliaries.has(row.group+'/'+item.sourceId);
  for(const row of pending)reserve(row,row.options.find(item=>available(row,item)&&distinct(row,item)));
  for(const row of rows){
    row.alternative=row.candidates.find(item=>item!==row.selected&&available(row,item)&&distinct(row,item));
    if(!row.selected)row.gap=!row.candidates.length?'No matching pinned gear loaded':
      stock&&row.candidates.every(x=>!stock.has(x.sourceId))?'Record quantities in Account':
      'Check stock, repeat auxiliaries and limit groups';
  }
  return rows;
}

export function planGear({plan,identities,snapshot,saved,owned,armor}){
  if(owned&&snapshot.error)return {error:'Account unavailable. Check your backup before editing inventory.'};
  const ships=[...identities.ships.values()],gear=[];
  // The optional catalog supplies labels. Require local type and restrictions.
  for(const [id,item] of identities.equipment){
    const pinned=FORGE_GEAR[id];
    if(pinned&&pinned.type===item.typeCode){
      gear.push({...item,equipLimit:pinned.limit,forbiddenHullIds:pinned.forbidden});
    }else if(item.source==='avalon-verified'&&id==='91420'&&item.typeCode===10){
      gear.push(item);
    }
  }
  const warnings=owned?confirmedRoster(ships,plan,snapshot,s=>s.sourceId).warnings:[];
  const stock=owned?new Map(Object.entries(snapshot.data.equipment).map(([id,x])=>[id,x.quantity])):null;
  const rows=[],skipped=[],groups=new Set(),models=[];
  for(const [fleet,positions] of Object.entries(plan.fleets)){
    const blueprint=FLEET_BLUEPRINTS[fleet];
    if(blueprint.type!=='surface')continue;
    const mode=plan.modeId==='opsi'?'opsi':fleet==='boss'?'boss':fleet==='mob'?'mobbing':'general';
    for(const [slot,id] of Object.entries(positions)){
      if(!id)continue;
      const ship=ships.find(s=>s.id===id),group=ship?.sourceId;
      const position=blueprint.name+' · '+slot+' · '+(ship?.name||id);
      const facts=group&&gameShipSlots(group);
      const problem=warnings.find(w=>w.fleet===fleet&&w.slot===slot)?.reason;
      if(problem||!facts||groups.has(group)){
        skipped.push(position+' — '+(problem||(!facts?'identity or slots unresolved':'duplicate ship')));
        continue;
      }
      groups.add(group);
      const slots=verifiedShipSlots({id:group},null,facts).map(s=>{
        const kind=s.categories.includes('Auxiliary')?'auxiliary':'weapon';
        const candidates=candidatesForSlot(ship,{...s,kind},gear,mode);
        const pick=saved?.[group]?.[mode]?.[s.index];
        return {...s,kind,candidates,group,mode,position,saved:typeof pick==='string'?pick:null};
      });
      rows.push(...slots);
      models.push({sourceId:group,mode,slots,position});
    }
  }
  distribute(rows,stock);
  // Compare only the actual pair. Never infer a personal Dev/Fate or wing.
  for(const model of models){
    if(researchShip(model.sourceId))continue;
    for(const row of model.slots){
      if(row.kind!=='weapon'||!row.selected||!row.alternative)continue;
      const pair=[row.selected,row.alternative];
      const result=compareSlot({...model,slots:model.slots.map(s=>s===row?{...s,candidates:pair}:s)},row.index,{armor});
      if(result.status==='partial'&&result.damageLeader){
        row.estimates=pair.map(item=>result.rows.find(r=>r.id===item.id));
      }
    }
  }
  return {models,skipped,total:rows.length,filled:rows.filter(r=>r.selected).length};
}

export function gearPanel(){
  return `<details class="method-disclosure" id="gear-planner"><summary>TACTICIAN · Plan gear across fleets</summary>
    <p>Uses the suggestion preview when present, otherwise your current formation. Surface fleets only. Record copies in <a href="#/account">Account</a> or try unlimited gear.</p>
    <label>Assumed target armor <select id="gear-armor"><option>light</option><option>medium</option><option>heavy</option></select></label>
    <button type="button" class="outline-btn compact" data-action="plan-owned">Use reported ships and gear</button>
    <button type="button" class="outline-btn compact" data-action="plan-free">Try theoretical gear</button>
    <div id="gear-results" tabindex="-1" ></div></details>`;
}

function describe(row){
  const pair=row.estimates;
  const estimate=pair?'Estimated cycles '+pair.map(x=>x.cycle.toFixed(2)+'s').join(' vs ')+
    ' · firings in 60s '+pair.map(x=>x.activations).join(' vs ')+
    ' · direct damage in 60s '+pair.map(x=>Math.round(x.directTotal)).join(' vs '):
    row.selected&&row.kind==='weapon'?'Combat comparison unknown':'';
  return `<li>${row.index+1} · ${E(row.type)} — <strong>${E(row.selected?.name||row.gap)}</strong>
    ${row.selected?.id===row.saved?'(saved)':''}${row.warning?'<br><em>'+E(row.warning)+'</em>':''}
    ${row.alternative?'<br>Swap option · '+E(row.alternative.name):''}
    ${estimate?'<br>'+E(estimate):''}</li>`;
}

export function gearResults(result,{owned,armor,preview}){
  if(result.error)return E(result.error);
  const {total,filled,models,skipped}=result;
  return `<h3>${preview?'Suggested':'Current'} formation · ${owned?'Reported inventory':'Theoretical'} · ${filled}/${total} slots filled</h3>
  ${!total?'<p>Assign eligible surface ships or generate a suggestion first.</p>':''}
  <p>Read-only. Saved picks first, then slots with fewer options. Automatic picks avoid repeated auxiliaries. Only loaded gear with pinned restrictions is considered. Check each swap separately. Reported totals include gear used elsewhere. Augments, support and subs are excluded.</p>
  <p>Reference slot types at maximum limit break. Check actual ship progression in game. Estimates assume ${E(armor)} armor, +10, reload and base stat 100, every shot hits. No skill damage, survival, adaptation or clear prediction. Armor affects comparisons only.</p>
  ${skipped.map(s=>'<p>Skipped · '+E(s)+'</p>').join('')}
  ${models.map(m=>`<details><summary>${E(m.position)} · ${m.slots.filter(s=>s.selected).length}/${m.slots.length}</summary>
    <a href="#/ships/${m.sourceId}">Review ${m.mode} picks on ship profile</a>
    <ol >${m.slots.map(describe).join('')}</ol></details>`).join('')}`;
}
