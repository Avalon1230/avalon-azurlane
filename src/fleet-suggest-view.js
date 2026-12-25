import {renderEncounter,encounterHighlights} from './encounter-view.js';
import { reviewedShips, SUGGEST_SOURCES, SCENARIOS, gearAdvisories } from './fleet-suggest.js';
import { imageMarkup } from './media.js';
const E=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const profileLink=id=>{const s=SUGGEST_SOURCES[id];return s?`<a class="text-link" href="${E(s.url)}" target="_blank" rel="noopener noreferrer">${E(s.label)} ↗</a>`:'';};
function formNote(row,confirmed,warning){
  if(!row.requiresRetrofit)return '';
  const label=!confirmed?'Retrofit reference form. Personal completion is unknown in planning mode.':
    warning?'Role requires a completed retrofit. Verify this copy.':'A copy was reported as retrofitted.';
  return `<div class="suggest-nuance">${E(label)}</div>`;
}
function confirmedSummary(pool,total){
  if(!pool)return '';
  if(pool.unavailable)return '<div class="suggest-note" role="alert">Account records are unavailable. Check Account Intelligence or turn off confirmed ships to plan manually.</div>';
  const {ids,pending,warnings}=pool;
  return `<div class="suggest-account" role="status">
    <div class="suggest-pool-head"><strong>${ids.length} of ${total} reviewed ships confirmed for these roles</strong>
    <a class="text-link" href="#/account">Account Intelligence</a></div>
    <div class="suggest-basis">Only reported copies qualify. Each ship can fill one slot. Retrofit roles require a copy marked complete. Your checked list is unchanged.</div>
    ${pending.length?`<div class="suggest-nuance">Excluded until a retrofit is confirmed · ${E(pending.join(', '))}</div>`:''}
    ${warnings.length?`<div class="suggest-cautions"><strong>Locked picks to check</strong>
      <ul>${warnings.map(row=>`<li>${E(row.fleet)} · ${E(row.slot)} · ${E(row.name)} · ${E(row.reason)}</li>`).join('')}</ul></div>`:''}
  </div>`;
}
export function renderSuggestedFleet({mode,ships,workspace,options={},confirmed=null,preview=null,sourceStatus='loading'}) {
  const scenarioOptions=SCENARIOS[mode.id]||[];
  const current=scenarioOptions.some(x=>x.id===options.scenario)?options.scenario:scenarioOptions[0]?.id;
  const candidates=reviewedShips(ships);
  const owned=new Set(options.ownedIds||[]);
  const checkboxes=(!confirmed&&options.poolOpen?`<div class="suggest-pool-grid">${candidates.map(ship=>`<label class="suggest-ship"><input type="checkbox" data-suggest-owned="${E(ship.id)}" ${owned.has(ship.id)?'checked':''}>${imageMarkup(ship,'ship','asset-owned')}<span>${E(ship.name)}<small>${E(ship.hull)}</small></span></label>`).join('')}</div>`:'');
  const availability = sourceStatus === 'failed' ? ' · Local candidates only' : '';
  // Avoid image requests derived from private candidate lists.
  const portrait=row=>confirmed||row.unresolved
    ?`<span class="asset-media asset-suggestion" aria-hidden="true"><span class="asset-fallback">${E(row.hull||'–')}</span></span>`
    :imageMarkup(row,'ship','asset-suggestion');
  let result='';
  if(preview && preview.modeId===mode.id && (!preview.scenario||preview.scenario===current)){
    const count=preview.changes.length,missing=preview.missing.length,unverified=preview.changes.filter(x=>!x.qualified).length;
    const groups=Object.keys(preview.plan.fleets).map(fleetId=>{
      const delta=preview.changes.filter(row=>row.fleetId===fleetId);
      const locks=preview.locked.filter(row=>row.fleetId===fleetId);
      const absent=preview.missing.filter(row=>row.fleetId===fleetId);
      const content=[
        ...delta.map(x=>`<div class="suggest-item">${portrait(x)}
          <span class="suggest-pos">${E(x.slotId)}</span><strong>${E(x.name)}</strong>
          <span class="suggest-basis">${E(x.rationale)} · ${E(x.role)}</span>${formNote(x,confirmed)}
          <div class="suggest-links">${x.sources.slice(0,2).map(profileLink).join('')}</div>
          ${x.note&&x.note!=='Provisional role classification; inspect skills and gear before deploying.'?`<div class="suggest-nuance">${E(x.note)}</div>`:''}</div>`),
        ...locks.map(x=>{
          const warning=confirmed?.warnings.find(w=>w.id===x.shipId);
          return `<div class="suggest-item suggest-locked">${portrait(x)}
            <span class="suggest-pos">${E(x.slotId)}</span><strong>${E(x.name)} (retained)</strong>
            <span class="suggest-basis">${x.identityConflict?'Slot reserved. This ship was not assessed.':'Your existing pick stays here'+(warning?' · '+E(warning.reason):'')}</span>
            ${formNote(x,confirmed,warning)}</div>`;
        }),
        ...absent.map(x=>`<div class="suggest-item suggest-gap"><span class="suggest-pos">${E(x.slotId)}</span>
          <strong>Unfilled</strong><span class="suggest-basis">Requested: ${E(x.role)}</span></div>`)
      ].join('');
      return `<details class="suggest-fleet"><summary>${E(fleetId.toUpperCase())} <span>${delta.length} suggested · ${locks.length} retained · ${absent.length} unfilled</span></summary><div class="suggest-items">${content}</div></details>`;
    }).join('');
    const advisories=gearAdvisories(mode.id,current).map(x=>`<li><strong>${E(x.label)}:</strong> ${E(x.text)} ${profileLink(x.source)}</li>`).join('');
    result=`<div class="suggest-results"><div class="suggest-result-head" tabindex="-1" role="group" aria-label="Review suggested fleet"><div><strong>Review suggested fleet</strong><small>${count} new · ${preview.locked.length} preserved · ${missing} unfilled · ${unverified} roles to check</small></div><button type="button" class="small-btn" data-action="suggest-apply" ${!count?'disabled':''}>Apply ${count} additions</button></div>
    ${preview.locked.some(row=>row.identityConflict)?'<div class="suggest-note" role="status"><strong>Identity conflict.</strong> Conflicting IDs keep their slots. Suggestions skip them and assess only other ships.</div>':''}
    <div class="suggest-note"><strong>Matched by ship roles.</strong> We haven’t simulated this fleet’s damage, skill timing or gear. Check the lineup before taking it into battle.</div>
    ${groups}<div class="suggest-advice"><strong>Gear and timing to check</strong><ul>${advisories}</ul></div>
    <div class="suggest-cautions"><strong>Limitations and next checks</strong><ul>${preview.notes.map(x=>`<li>${E(x)}</li>`).join('')}</ul></div></div>`;
  }
  return `<section class="suggest-panel"><div class="suggest-heading"><div><div class="eyebrow">AVALON / AUTOMATIC FORMATION PREVIEW</div><h2>Suggest a Fleet</h2><p>Find ships to fill your fleet while keeping the choices you already made.</p></div></div>
    <div class="suggest-toolbar"><label class="select-wrap">Scenario <select id="suggest-scenario">${scenarioOptions.map(s=>`<option value="${E(s.id)}" ${current===s.id?'selected':''}>${E(s.label)}</option>`).join('')}</select></label>
    <label class="suggest-owned-toggle"><input id="suggest-owned-only" type="checkbox" ${confirmed?'disabled':options.ownedOnly?'checked':''}> Use only my checked ships</label>
    <label class="suggest-owned-toggle"><input id="suggest-confirmed" type="checkbox" ${confirmed?'checked':''}> Use confirmed ships (this session)</label>
    <button type="button" class="outline-btn compact" data-action="suggest-generate" ${confirmed?.unavailable?'disabled':''}>Suggest ships</button>
    <button type="button" class="outline-btn compact" data-action="suggest-slots" ${confirmed?.unavailable?'disabled':''}>Suggest ships with verified slots</button></div>
    ${confirmed?confirmedSummary(confirmed,candidates.length):'<div class="suggest-basis">Planning with reference forms. Checkmarks do not record ownership or retrofit completion.</div>'}
    ${renderEncounter(current,mode.id)||encounterHighlights(mode.id)}
    ${confirmed?'':`<div class="suggest-pool-head"><span>${candidates.length} reviewed ships · ${candidates.filter(s=>owned.has(s.id)).length} checked as available${E(availability)}</span><button type="button" class="ghost-btn" data-action="suggest-toggle-pool" aria-expanded="${Boolean(options.poolOpen)}">${options.poolOpen?'Hide':'Show'} ship availability</button></div>`}
    ${!confirmed&&options.poolOpen?`<div class="suggest-pool-actions"><button class="ghost-btn" type="button" data-action="suggest-all-owned">Mark all reviewed ships available</button><button class="ghost-btn" type="button" data-action="suggest-none-owned">Clear available ships</button></div>${checkboxes}`:''}
    ${result}</section>`;
}
