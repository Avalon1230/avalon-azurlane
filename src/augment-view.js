import { AUGMENT_SOURCE, AUGMENT_SOURCE_DATE, announcedAugmentForShip } from './augment-manifest.js';
import { augmentImageMarkup, augmentIconKey } from './augment-assets.js';
import {CLIENT_URL} from './forge.js';
const E=v=>String(v??'').replace(/[&<>"']/g,c=>(
  {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]
));
const statLabel=Object.freeze({
  hp:'HP',fp:'Firepower',trp:'Torpedo',avi:'Aviation',aa:'Anti-Air',
  rld:'Reload',eva:'Evasion',hit:'Accuracy',asw:'Anti-Submarine',spd:'Speed',luck:'Luck'
});
export function renderAugmentDetails(augment,ships){
  if(augment?.source==='forge-client')return renderForgeAugment(augment);
  if(augment?.source==='avalon-verified')return renderCurrentAugment(augment);
  if(augment?.kind!=='augment'||!['source-augment','official-announcement'].includes(augment?.source))return '';
  const announced=augment.source==='official-announcement';
  const notice=announced?announcedAugmentForShip(augment.sourceId):null;
  if(announced&&!notice)return '';
  const link=E(announced?notice.sourceUrl:AUGMENT_SOURCE);
  const stats=augment.stats?.map(item=>
    '<div><span>'+E(statLabel[item.key]||item.key.toUpperCase())+'</span><strong>'+
    E(item.max)+(Number(item.random)?' · random bonus up to '+E(item.random):'')+
    '</strong></div>').join('')||'';
  const scope=announced?'The publisher announced this module for <a class="text-link" href="#/ships/'+E(notice.shipGroupId)+'">'+E(notice.shipName)+'</a>.'
    :augment.limitGroup>0
      ?augment.shipGroupId
        ?'Exclusive to <a class="text-link" href="#/ships/'+E(augment.shipGroupId)+'">'+E(ships?.get(augment.shipGroupId)?.name||'ship '+augment.shipGroupId)+'</a>.'
        :'Ship-exclusive · collection '+E(augment.limitGroup)+'. Ship identity awaiting verification.'
      :'General augment. Check the ship’s Loadout Planner for class eligibility.';
  return '<div class="picker-backdrop detail-backdrop" data-action="loadout-augment-close">'+
    '<aside class="picker-panel detail-panel" role="dialog" aria-modal="true" aria-label="Inspect augment '+E(augment.name)+'">'+
    '<div class="picker-head"><div><span class="eyebrow">SOURCED AUGMENT</span><h2>'+
      E(augment.name)+'</h2></div><button type="button" class="icon-btn" data-action="loadout-augment-close" aria-label="Close augment details">✕</button></div>'+
    '<div class="detail-scroll"><div class="augment-inspection-art">'+augmentImageMarkup(augment,'asset-augment-detail')+'</div>'+
    '<section class="equipment-acquisition-panel"><h3>Who can use it and where the data comes from</h3>'+
    '<p>'+scope+'</p>'+
    '<p>Rarity: '+E(augment.rarity)+' · Type: '+E(augment.typeCode??'Unverified')+
    ' · Craftable: '+(augment.craftable===null?'Unverified':augment.craftable?'Listed as craftable':'No crafting route listed')+
    ' · Obtainable: '+(augment.obtainable===null?'Unverified':augment.obtainable?'Listed as obtainable':'Availability not confirmed')+'</p>'+ 
    '<p>'+(announced?'Ship GroupID: ':'Source record ID: ')+E(augment.sourceId)+'</p></section>'+ 
    '<div class="profile-table">'+(stats||'<p>We don’t have the stat increases for this module yet.</p>')+'</div>'+
    '<p class="equipment-acquisition-provenance">Source: <a class="text-link" href="'+link+
    '" target="_blank" rel="noopener noreferrer">'+(announced?'Yostar EN notice':'AzurLaneData augments.json')+'</a> · '+E(announced?notice.sourceDate:AUGMENT_SOURCE_DATE)+
    '. Skill upgrades, current availability, ship exceptions and whether this is the best pick still need checking. '+
    (announced?'No verified icon or internal augment item ID is available.':'Artwork: source icon field '+E(augmentIconKey(augment))+' from the original spweapon asset archive hosted by independent fan project JforPlay (not publisher-hosted).')+'</p>'+
    '</div><div class="picker-footer"><button type="button" class="ghost-btn" data-action="loadout-augment-close">Close</button></div>'+
    '</aside></div>';
}

function renderForgeAugment(a){
  const stats=a.stats.map(s=>'<div><dt>'+E(statLabel[s.key]||s.key)+'</dt><dd>'+E(s.base)+' at +0 → '+E(s.max)+
    ' at +10'+(s.random?' · random bonus up to '+E(s.random):'')+'</dd></div>').join('');
  return '<div class="picker-backdrop detail-backdrop" data-action="loadout-augment-close"><aside class="picker-panel detail-panel" role="dialog" aria-modal="true" aria-label="Inspect augment '+E(a.name)+'">'+
    '<div class="picker-head"><h2>'+E(a.name)+'</h2><button type="button" class="icon-btn" data-action="loadout-augment-close" aria-label="Close augment details">×</button></div>'+
    '<div class="detail-scroll"><div class="augment-inspection-art">'+augmentImageMarkup(a,'asset-augment-detail')+'</div>'+
    '<section class="forge-panel"><h3>Ship-exclusive augment</h3><p>Exclusive to <a class="text-link" href="#/ships/'+E(a.shipGroupId)+'">'+E(a.shipName)+'</a> · '+E(a.rarity)+' · Item '+E(a.sourceId)+'</p>'+
    '<p>'+(a.craftable?'Craftable in the EN client.':'The EN client marks this module as uncraftable.')+'</p><h4>Stat increases</h4><dl class="forge-stats">'+stats+'</dl>'+
    '<h4>Skill upgrade at +10</h4><p><strong>'+E(a.from)+' → '+E(a.to)+'</strong></p><p>'+E(a.change)+'</p><p class="equipment-acquisition-provenance">'+
    '<a class="text-link" href="'+CLIENT_URL+'" target="_blank" rel="noopener noreferrer">EN client · skills '+E(a.originalSkillId)+' and '+E(a.upgradedSkillId)+'</a> · '+
    '<a class="text-link" href="'+E(a.wikiUrl)+'" target="_blank" rel="noopener noreferrer">Wiki record and game artwork</a> · '+
    '<a class="text-link" href="'+E(a.sourceUrl)+'" target="_blank" rel="noopener noreferrer">Publisher notice · '+E(a.sourceDate)+'</a></p></section></div>'+
    '<div class="picker-footer"><button class="ghost-btn" data-action="loadout-augment-close">Close</button></div></aside></div>';
}
function renderCurrentAugment(a){
  return '<div class="picker-backdrop detail-backdrop" data-action="loadout-augment-close"><aside class="picker-panel detail-panel" role="dialog" aria-modal="true" aria-label="Inspect augment '+E(a.name)+'"><div class="picker-head"><div><span class="eyebrow">EXCLUSIVE AUGMENT</span><h2>'+E(a.name)+'</h2></div><button type="button" class="icon-btn" data-action="loadout-augment-close" aria-label="Close augment details">✕</button></div><div class="detail-scroll"><div class="augment-inspection-art">'+augmentImageMarkup(a,'asset-augment-detail')+'</div><p>'+E(a.rarity)+' · Exclusive to <a class="text-link" href="#/ships/'+E(a.shipGroupId)+'">'+(a.shipGroupId==='1180001'?'Liliel / Ririsa':'Miriella / Mikari')+'</a>.</p><h3>Stat increases · base → +10</h3><div class="profile-table">'+a.stats.map(s=>'<div><span>'+E(statLabel[s.key]||s.key)+'</span><strong>'+E(s.base)+' → '+E(s.max)+'</strong></div>').join('')+'</div><h3>Acquisition</h3><p>'+E(a.acquisition)+'</p><a class="text-link" href="#/events/'+E(a.eventId)+'">Event schedule & missions →</a><h3>Augment effect</h3><p>'+E(a.effect)+'</p><h3>Skill upgrade at +10</h3><p>'+E(a.upgrade)+'</p><p class="equipment-acquisition-provenance">Source ID '+E(a.sourceId)+' · checked '+E(a.sourceDate)+' · <a class="text-link" href="'+E(a.sourceUrl)+'" target="_blank" rel="noopener noreferrer">Koumakan ↗</a>. AVALON maintains these wiki/client-verified records. Skill mechanics are described, not simulated. Historical event acquisition does not establish current availability; check Events. No crafting route is verified.</p></div><div class="picker-footer"><button class="ghost-btn" data-action="loadout-augment-close">Close</button></div></aside></div>';
}

