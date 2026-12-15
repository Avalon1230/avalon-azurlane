import { imageMarkup } from './media.js';
import { renderCombatComparison } from './combat-view.js';
import { augmentImageMarkup } from './augment-assets.js';
import { LOADOUT_MODES } from './loadout-intelligence.js';
import { researchedOptions, LOADOUT_EVIDENCE_SOURCES } from './loadout-evidence.js';

const E=v=>String(v??'').replace(/[&<>"']/g,c=>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function slotLabel(slot) {
  if(slot.kind==='augment')return 'Augment';
  if(slot.kind==='auxiliary')return 'Auxiliary';
  if(slot.kind==='special')return 'Extra slot';
  return 'Weapon / aircraft';
}
function sourceStatus(slot) {
  if(slot.kind==='augment')return slot.verified?'Module matches our records':slot.provisional?'Fits this class · check ship':'Module not confirmed';
  if(slot.provisional)return 'Possible slot · check in-game';
  return slot.verified?'Matches our records':'Slot not confirmed';
}
function slotNote(slot) {
  const efficiency=Number.isFinite(slot.maxEfficiency)?' · '+Math.round(slot.maxEfficiency*100)+'% max':'';
  const mounts=Number.isInteger(slot.maxMounts)?' · '+slot.maxMounts+' mounts':'';
  return slot.source+efficiency+mounts;
}
function renderCompactSlot(slot) {
  const label=slotLabel(slot);
  const picked=slot.selected;
  const name=picked?.name||(
    slot.kind==='augment'?(slot.augmentType?'Type: '+slot.augmentType:'Augment not verified')
      :slot.provisional?'Choose auxiliary':'No confirmed equipment'
  );
  // Augments use exact source icon mappings, never the regular gear icon mapper.
  const isAugment=slot.kind==='augment';
  const image=isAugment
    ? augmentImageMarkup(picked,'asset-roster-equipment')
    :picked?imageMarkup(picked,'equipment','asset-roster-equipment'):
      '<span class="loadout-compact-placeholder" aria-hidden="true">'+
      (slot.kind==='auxiliary'?'+':'?')+'</span>';
  const action=picked?(isAugment?'loadout-augment-inspect':'loadout-inspect'):'loadout-slot-info';
  const attribute=picked?(isAugment?' data-augment="'+E(picked.id)+'"':' data-equip="'+E(picked.id)+'"')
    :' data-slot="'+slot.index+'"';
  const gear='<button type="button" class="loadout-tile-gear'+(!picked?' loadout-tile-unverified':'')+
    '" data-action="'+action+'"'+attribute+' aria-label="'+
    E(picked?'Inspect '+name+(isAugment?' augment details':' equipment stats and acquisition'):
      'Inspect '+label+' eligibility and options')+'">'+image+
    '<span class="loadout-tile-name" title="'+E(name)+'">'+E(name)+'</span></button>';
  const choiceStatus=slot.manual?'Your pick':slot.selected?'Auto-filled · unreviewed':'Unverified';
  return '<article class="loadout-compact-slot'+(slot.provisional?' provisional':'')+
    (slot.kind==='augment'?' augment':'')+'" data-loadout-slot="'+slot.index+'">'+
    '<div class="loadout-tile-heading"><span>'+(slot.index+1).toString().padStart(2,'0')+' · '+E(label)+'</span>'+
    (slot.manual?'<span title="Personal pick">★</span>':'')+'</div>'+
    '<div class="loadout-tile-type" title="'+E(slot.type)+'">'+E(slot.type)+'</div>'+
    gear+
    '<span class="loadout-choice-status" title="'+E(slot.manual?'Your saved choice; not a performance rating':'This gear fits the recorded slot. We have not confirmed it as the best choice.')+'">'+E(choiceStatus)+'</span>'+
    '<button type="button" class="loadout-tile-more" data-action="loadout-slot-info" data-slot="'+slot.index+
    '" aria-label="Review compatible equipment for '+E(slot.type)+'">'+
    (slot.kind==='augment'?'Module options':'Compatible options')+' ↗</button>'+
    '</article>';
}
export function renderLoadoutPanel(model) {
  const tabs=LOADOUT_MODES.map(mode=>'<button type="button" data-action="loadout-mode" data-mode="'+E(mode.id)+
    '" class="loadout-mode'+(mode.id===model.mode?' active':'')+'" aria-pressed="'+(mode.id===model.mode)+'">'+
    E(mode.name)+'</button>').join('');
  const tiles=model.slots.map(renderCompactSlot).join('');
  const aquilaSecond=model.sourceId==='60701'?model.slots.find(slot=>slot.index===1):null;
  const aquilaAdvice=aquilaSecond?
    '<p class="loadout-skill-conditional"><strong>Aquila · slot 2 skill switch:</strong> Fighter = healing/shielding; Dive Bomber = offensive preload/damage. '+
    'Auto-filled gear is not a healer preset. Choose the role you need. '+
    (!['Fighter','Dive Bomber'].every(type=>aquilaSecond.categories.includes(type))?
      'Our slot data does not confirm both options; check her slot in-game.':'Choose the appropriate type under Compatible options.')+
    '</p>':'';
  return '<section class="ship-loadout-panel ship-loadout-compact" id="ship-profile-loadout" aria-labelledby="ship-loadout-title">'+
    '<div class="loadout-heading"><div><span class="eyebrow">AVALON TACTICAL INTELLIGENCE</span>'+
    '<h2 id="ship-loadout-title">Loadout Planner (WIP)</h2></div>'+
    '<span class="loadout-status loadout-status-wip" title="Work in progress: auto-filled gear fits the slot, but is not a best-gear recommendation">WIP · Unreviewed</span></div>'+
    '<p class="loadout-wip-note"><strong>Work in progress.</strong> Auto-filled gear fits the recorded slots, but we haven’t confirmed the best build yet. Check how each choice works with your ship’s skills, the enemy’s armor and your fleet.</p>'+'<div class="loadout-modes" role="group" aria-label="Loadout mission context">'+tabs+'</div>'+
    aquilaAdvice+
    '<div class="loadout-slots loadout-compact-grid" role="group" aria-label="Ship equipment positions">'+tiles+'</div>'+
    '<p class="loadout-brief">'+E(model.description)+'</p>'+
    '<div class="loadout-footer"><span>Best builds are still being reviewed</span>'+
      '<button type="button" class="loadout-reset" data-action="loadout-reset">Reset my picks</button></div>'+

    '</section>';
}
export function filteredLoadoutCandidates(slot,query='') {
  const term=String(query||'').trim().toLocaleLowerCase();
  const options=Array.isArray(slot?.candidates)?slot.candidates:[];
  if(!term)return options;
  return options.filter(item=>[
    item.name,item.category,item.rarity,item.sourceId,item.matchLevel
  ].some(value=>String(value||'').toLocaleLowerCase().includes(term)));
}
function renderResearchNotes(slot,mode){
  if(slot.kind==='augment')return '';
  const notes=researchedOptions(slot,mode);
  if(!notes.length)return '';
  const entries=notes.map(({item,note})=>{
    const source=LOADOUT_EVIDENCE_SOURCES[note.source];
    return '<li><strong>'+E(item.name)+'</strong>'+
      (item.id===slot.selected?.id?' · current choice':' · another option')+
      '<p>'+E(note.evidence)+'</p>'+
      '<p><strong>When it applies:</strong> '+E(note.conditions)+'</p>'+
      '<p><strong>Trade-off:</strong> '+E(note.alternative)+'</p>'+
      (source?'<a href="'+E(source.url)+'" target="_blank" rel="noopener noreferrer">'+E(source.name)+'</a>':'')+
      '</li>';
  }).join('');
  return '<details class="loadout-picker-research"><summary>Specialist research notes ('+notes.length+')</summary>'+
    '<p>These guides discuss particular gear and matchups. They are not a ranked build for this ship.</p>'+
    '<ul>'+entries+'</ul></details>';
}
export function renderLoadoutAlternatives(model,slotIndex,{query='',limit=50,combatContext={},report=null}={}) {
  const slot=model?.slots?.find(s=>s.index===slotIndex);
  if(!slot)return '';
  const filtered=filteredLoadoutCandidates(slot,query);
  const shown=filtered.slice(0,Math.max(1,Number.isSafeInteger(limit)?limit:50));
  const choices=shown.map(item=>{
    const aug=slot.kind==='augment';
    const icon=aug?augmentImageMarkup(item,'asset-picker'):
      imageMarkup(item,'equipment','asset-picker');
    const scope=aug?(item.matchLevel==='ship-specific'?'Exclusive · exact ship ID':'General · class eligibility'):
      item.category;
    return '<div class="loadout-choice">'+
      '<button type="button" class="loadout-choice-inspect" data-action="'+(aug?'loadout-augment-inspect':'loadout-inspect')+'"'+
        (aug?' data-augment="'+E(item.id)+'"':' data-equip="'+E(item.id)+'"')+
        ' aria-label="Inspect '+E(item.name)+(!aug&&report?' · '+E(report(item)):'')+'">'+icon+
        '<span><strong>'+E(item.name)+'</strong><small>'+E(item.rarity||'Unverified')+
        ' · '+E(scope)+'</small>'+(!aug&&report?'<small class="account-report">'+E(report(item))+'</small>':'')+'</span></button>'+
      '<button type="button" class="outline-btn compact" data-action="loadout-select"'+
        ' data-slot="'+slot.index+'" data-equip="'+E(item.id)+'"'+
        (slot.selected?.id===item.id?' disabled':'')+'>'+
        (slot.selected?.id===item.id?'Selected':'Select')+'</button></div>';
  }).join('');
  const status=slot.manual?'Your saved choice':slot.selected?'Auto-filled choice · not ranked':'No current selection';
  const statusExplanation=slot.manual
    ?'Your choice is saved. The comparisons below cover only the mechanics we can calculate, not the whole build.'
    :slot.selected?'This gear fits the recorded slot. We haven’t confirmed it as the best pick, and the options list is not a performance ranking.'
    :'You haven’t selected gear for this slot yet.';
  const current=slot.selected
    ?'<strong>'+E(slot.selected.name)+'</strong><span class="loadout-picker-current-status">'+E(status)+'</span>'
    :'<strong>Nothing selected</strong><span class="loadout-picker-current-status">'+E(status)+'</span>';
  const research=renderResearchNotes(slot,model?.mode||'general');
  return '<div class="picker-backdrop detail-backdrop" data-action="loadout-close-alternatives">'+
    '<aside class="picker-panel detail-panel loadout-picker-panel" role="dialog" aria-modal="true" aria-label="Equipment evidence and options for '+E(slot.type)+'">'+
      '<div class="picker-head"><div><span class="eyebrow">SLOT '+(slot.index+1)+' · WORK IN PROGRESS</span><h2>'+E(slot.type)+'</h2></div>'+
        '<button type="button" class="icon-btn" data-action="loadout-close-alternatives" aria-label="Close options">✕</button></div>'+
      '<div class="detail-scroll">'+
        '<section class="loadout-picker-current"><div class="loadout-picker-current-head">'+current+'</div>'+
          '<p>'+E(statusExplanation)+'</p>'+
          '<small>Source: '+E(slotNote(slot))+'</small></section>'+
        renderCombatComparison(model,slotIndex,combatContext)+research+
        (slot.selected?'<button class="loadout-detail-inspect outline-btn compact" type="button" data-action="'+
          (slot.kind==='augment'?'loadout-augment-inspect':'loadout-inspect')+'"'+
          (slot.kind==='augment'?' data-augment="'+E(slot.selected.id)+'"':' data-equip="'+E(slot.selected.id)+'"')+'>'+
          (slot.kind==='augment'?'Inspect sourced augment stats':'Inspect selected equipment stats and acquisition')+' ↗</button>':'')+
        '<h3 class="loadout-options-heading">Compatible equipment ('+slot.candidates.length+')</h3>'+
        (!slot.provisional&&slot.typeCodes?.length?'<p class="loadout-picker-info">This ship’s slot accepts the listed equipment types. Hull restrictions and limit groups already used in other positions narrow the choices.</p>':'')+
        '<label class="loadout-choice-search-label" for="loadout-choice-search">Browse source-eligible items · not ranked by performance</label>'+
        '<input id="loadout-choice-search" class="loadout-choice-search" type="search" value="'+E(query)+
          '" placeholder="Search names, types, rarity or IDs" autocomplete="off" aria-label="Search compatible equipment for this slot">'+
        '<p class="loadout-picker-info" role="status">'+shown.length+' shown of '+filtered.length+
          ' matching · '+slot.candidates.length+' eligible</p>'+
        (choices||'<p class="loadout-picker-info">No matching source candidates. Clear the search to see other eligible gear.</p>')+
        (filtered.length>shown.length?'<button type="button" class="outline-btn compact loadout-more-choices" data-action="loadout-more-alternatives">'+
          'Show more ('+(filtered.length-shown.length)+' remaining)</button>':'')+
      '</div><div class="picker-footer"><button type="button" class="ghost-btn" data-action="loadout-close-alternatives">Close</button></div>'+
    '</aside></div>';
}

