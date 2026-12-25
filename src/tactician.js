import {STAGE,reloadAtTen} from './combat-timing.js';
import {timingPanel,formationView} from './combat-timing-view.js';
import {CLIENT_URL} from './forge.js';
import {FLEET_BLUEPRINTS} from './catalog.js';
import {escapeHtml as E} from './domain.js';
import {confirmedRoster} from './fleet-suggest.js';
import {gameShipSlots} from './game-slot-manifest.js';
import {verifiedShipSlots,candidatesForSlot} from './loadout-intelligence.js';
import {compareSlot} from './combat-evaluate.js';
import {researchShip} from './research-ships.js';
import {fleetProgression} from './tactician-progression.js';
import {armorModifier,gearRule} from './tactician-plan.js';

import {allocate,distribute,replacement} from './gear-allocation.js';
export {distribute};

export function planGear({plan,identities,snapshot,saved,owned,armor}){
  if(owned&&snapshot.error)return {error:'Account unavailable. Check your backup before editing inventory.'};
  const ships=[...identities.ships.values()],gear=[];
  // The optional catalog supplies labels. Require local type and restrictions.
  for(const [id,item] of identities.equipment){
    const pinned=gearRule(id,item);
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
      const progression=owned?fleetProgression(group,snapshot):null;
      const slots=verifiedShipSlots({id:group},null,facts).map(s=>{
        const kind=s.categories.includes('Auxiliary')?'auxiliary':'weapon';
        const allowed=progression?.slots?.[s.index]?.types;
        const candidates=candidatesForSlot(ship,{...s,kind},gear,mode)
          .filter(item=>!allowed||allowed.includes(item.typeCode));
        const pick=saved?.[group]?.[mode]?.[s.index];
        return {...s,kind,candidates,group,mode,position,fleet,slot,saved:typeof pick==='string'?pick:null};
      });
      rows.push(...slots);
      models.push({sourceId:group,mode,slots,position,progression});
    }
  }
  distribute(rows,stock);
  for(const row of rows){
    if(row.kind!=='weapon'||!row.alternative)continue;
    // Only offer actual candidates with stock. The force-and-reallocate
    // pass on click accounts for every displaced pick, including saved gear.
    const options=row.candidates.filter(x=>x!==row.selected&&(!stock||stock.get(x.sourceId)>0));
    const extra=new Set();
    if(['20403','20503','60701'].includes(row.group))
      for(const item of options)if(Object.hasOwn(reloadAtTen,item.sourceId))extra.add(item);
    let factor=armorModifier(row.selected,armor),alternative;
    if(factor!==null)for(const item of options){
      const other=armorModifier(item,armor);
      if(other!==null&&other>factor){factor=other;alternative=item;}
    }
    if(alternative)extra.add(alternative);
    extra.delete(row.alternative);
    row.extra=[...extra];
  }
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
  const unlimited=owned?allocate(rows,null):null;
  return {models,skipped,rows,stock,unlimited:unlimited?.picks.size,limited:unlimited?.limited||rows.some(r=>r.limited),total:rows.length,filled:rows.filter(r=>r.selected).length};
}

export function gearPanel(scenario){
  return `<details class="method-disclosure" id="gear-planner"><summary>TACTICIAN · Plan gear across fleets</summary>
    <p>Uses the suggestion preview when present, otherwise your current formation. Surface fleets only. Record copies in <a href="#/account">Account</a> or try unlimited gear.</p>
    ${timingPanel(scenario)}
    <label>Assumed target armor <select id="gear-armor"><option>light</option><option ${scenario===STAGE?'selected':''}>medium</option><option>heavy</option></select></label>
    <button type="button" class="outline-btn compact" data-action="plan-owned">Use reported ships and gear</button>
    <button type="button" class="outline-btn compact" data-action="plan-free">Try theoretical gear</button>
    <div id="gear-results" tabindex="-1" role="region" aria-label="Gear plan"></div></details>`;
}

export function swapReport(result,index,reportTiming,choiceId){
  const row=result.rows[index];
  if(!row?.alternative)return '';
  const choice=choiceId===undefined?row.alternative:row.extra?.find(x=>x.sourceId===choiceId);
  if(!choice)return '';
  const {released,changes,limited,filled,picks}=replacement(result.rows,result.stock,row,choice);
  reportTiming?.(picks,limited);
  const lines=[released?'Releases '+released.name+'.':'Fills this empty slot.',
    filled+'/'+result.total+' filled after this change.'];
  if(released&&released.id===row.saved)lines.push('Replaces your saved pick here.');
  for(const change of changes){
    lines.push(change.position+' · slot '+(change.index+1)+' · '+(change.from?.name??'Empty')+' → '+
      (change.to?.name??'Empty')+(change.lostSaved?' (saved pick displaced)':''));
  }
  if(!changes.length)lines.push('All other assignments stay in place.');
  if(limited)lines.push('Search limit reached. Other arrangements may exist.');
  return lines.join('\n');
}

function describe(row,number,armor){
  const factor=armorModifier(row.selected,armor),other=armorModifier(row.alternative,armor);
  const modifier=factor===null?'':Math.round(factor*100)+'%'+(other===null?'':' vs '+Math.round(other*100)+'%')+
    ' · projectile modifier against '+armor+' armor';
  const pair=row.estimates;
  const estimate=pair?'Estimated cycles '+pair.map(x=>x.cycle.toFixed(2)+'s').join(' vs ')+
    ' · firings in 60s '+pair.map(x=>x.activations).join(' vs ')+
    ' · direct damage in 60s '+pair.map(x=>Math.round(x.directTotal)).join(' vs '):
    row.selected&&row.kind==='weapon'?'Combat comparison unknown':'';
  return `<li>${row.index+1} · ${E(row.type)} — <strong>${E(row.selected?.name||row.gap)}</strong>
    ${row.selected&&row.selected.id===row.saved?'(saved)':''}${row.warning?'<br><em>'+E(row.warning)+'</em>':''}
    ${modifier?'<small>'+E(modifier)+'</small>':''}
    ${estimate?'<small>'+E(estimate)+'</small>':''}
    ${row.alternative?'<button type="button" data-action="gear-swap" data-row="'+number+'">Check swap · '+E(row.alternative.name)+'</button><div class="swap-impact" role="status"></div>':''}
    ${(row.extra??[]).map(item=>{
      const value=armorModifier(item,armor);
      return '<button type="button" data-action="gear-swap" data-row="'+number+'" data-choice="'+E(item.sourceId)+'">Check swap · '+E(item.name)+
        (value===null?'':' · '+Math.round(value*100)+'% vs '+E(armor))+'</button><div class="swap-impact" role="status"></div>';
    }).join('')}</li>`;
}

export function planSummary(report,swap=false){
  if(!report)return '';
  const {document:plan,summary}=report;
  const review=plan.encounterReview;
  return `<section class="gear-coverage">
    ${review?'<h4>'+E(review.label)+' · Before sortie</h4><ul>'+review.advice.map(n=>'<li>'+E(n)+'</li>').join('')+'</ul>':''}
    <h4>${swap?'After swap · ':''}Defense and armor match</h4>
    ${summary.map(line=>'<p>'+E(line)+'</p>').join('')}
    <small>${plan.unfilledPositions} open or skipped ship positions · ${plan.unfilledSlots} unfilled gear slots on included ships. Incoming damage and survival are unknown.</small>
    <button type="button" data-action="${swap?'export-swap':'export-gear'}">${swap?'Export this swap':'Export fleet and gear'} · JSON ↓</button>
    <small>Local file with surface positions, gear, assumptions and sources.${plan.timing?.account?' Includes derived reload and scan eligibility.':''} No account backup or copy IDs.</small></section>`;
}

export function gearResults(result,{owned,armor,preview,timing,report}){
  if(result.error)return E(result.error);
  const {total,filled,models,skipped}=result;
  return `<h3>${preview?'Suggested':'Current'} formation · ${owned?'Reported inventory':'Theoretical'} · ${filled}/${total} slots filled</h3>
  ${!total?'<p>Assign eligible surface ships or generate a suggestion first.</p>':''}
  ${owned&&total?'<p>With unlimited copies, this search fills '+result.unlimited+'/'+total+' on these same ships. The theoretical option also includes unreported ships.</p>':''}
  ${result.limited?'<p>Search limit reached. More slots may be fillable.</p>':''}
  <p>Read-only. Each swap starts from this plan. Recheck ship progression and gear used outside these fleets in game.</p>
  ${planSummary(report)}
  ${total&&!report?'<p>Combined export unavailable. Check the scenario, ship identities and slot restrictions.</p>':''}
  <details><summary>Rules, estimates and sources</summary>
  <p>Keep saved picks first, then fill slots. Ties use scarcity, stable positions and loadout order. Repeated automatic auxiliaries are excluded. Reported totals include gear used elsewhere. Augments, support and subs are excluded. Extra swap buttons highlight timing options or a higher projectile modifier. Each rerun checks inventory and slot rules.</p>
  <p>Maximum limit break slots, narrowed by known account forms for reported ships. Projectile modifiers describe the armor interaction alone. Gun estimates compare current and proposed gear in that order, assuming ${E(armor)} armor, +10, reload and base stat 100, every shot hits. Armor affects comparisons only. Skill damage, survival and adaptation are unknown.</p>
  <a href="${CLIENT_URL}" target="_blank" rel="noopener">Pinned EN gear rules</a> · <a href="./data/combat-source.json" target="_blank" rel="noopener">Combat evidence</a></details>
  ${formationView(timing,models)}
  ${skipped.map(s=>'<p>Skipped · '+E(s)+'</p>').join('')}
  ${models.map(m=>`<details><summary>${E(m.position)} · ${m.slots.filter(s=>s.selected).length}/${m.slots.length}</summary>
    ${m.progression?'<p class="gear-progress">'+E(m.progression.summary)+'</p>':''}
    <a href="#/ships/${m.sourceId}">Review ${m.mode} picks on ship profile</a>
    <ol >${m.slots.map(row=>describe(row,result.rows.indexOf(row),armor)).join('')}</ol></details>`).join('')}`;
}
