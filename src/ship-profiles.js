import {liveShip} from './live-content.js';
import { researchProgression, RESEARCH_LEVELS } from './research-progression.js';
import { renderResearchStats, renderResearchGear, renderResearchSkills } from './research-stats-view.js';
import { researchShip, researchFrame, portraitClasses } from './research-ships.js';
import { imageMarkup } from './media.js';
import { shipBrowseDisplayNation } from './ship-factions.js';
import { trustedWikiImage } from './wiki-artwork.js';
import { renderLoadoutPanel } from './loadout-view.js';

const E = value => String(value ?? '').replace(/[&<>"']/g, c => (
  {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]
));
const PAINT_HOST = 'https://raw.githubusercontent.com/iujab/azurlane-images/main/paintings/';
const STAT_FIELDS = Object.freeze([
  ['health','HP'],['firepower','FP'],['torpedo','TRP'],['antiwar','AA'],
  ['aviation','AVI'],['reload','RLD'],['evasion','EVA'],['accuracy','ACC'],
  ['speed','SPD'],['luck','LCK'],['antisub','ASW'],['oil','Oil']
]);

export function detailedShipRecord(dataset, sourceId) {
  const id = String(sourceId ?? '');
  if(!/^\d{2,8}$/.test(id))return null;
  const record=dataset && typeof dataset==='object' && !Array.isArray(dataset)?dataset[id]:null;
  const remote=record && String(record.id)===id && record.names?.en ? record : null;
  const reviewed=liveShip(id);
  if(!reviewed)return remote;
  // A retrofit can reuse the original GroupID's existing slot manifest.
  if(!reviewed.wiki || (reviewed.slots && !reviewed.slots.verifiedClientSlots))return reviewed.detail;
  return {...remote,...reviewed.detail,names:{...remote?.names,...reviewed.detail.names},
    stats:{...remote?.stats,...reviewed.wiki.stats},slots:reviewed.wiki.slots};
}
export function trustedShipPainting(url) {
  return typeof url === 'string' && url.startsWith(PAINT_HOST) &&
    /^https:\/\/raw\.githubusercontent\.com\/iujab\/azurlane-images\/main\/paintings\/[\w-]+\.webp$/.test(url)
    ? url : null;
}
function trustedWikiUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === 'azurlane.koumakan.jp' &&
      (parsed.pathname.startsWith('/wiki/') || (parsed.pathname==='/w/index.php' && /^\d+$/.test(parsed.searchParams.get('oldid')||''))) ? parsed.href : null;
  } catch { return null; }
}
const pct = n => Number.isFinite(n) ? (Math.round(n * 1000) / 10).toLocaleString('en-US') + '%' : '—';
const num = n => Number.isFinite(n) ? n.toLocaleString('en-US') : '—';
function profilePanel(title, body, id = '') {
  if(id==='ship-profile-progress'||id==='ship-profile-acquire'||title==='Sources & more information'){
    return '<details open class="ship-profile-panel" id="'+(id||'ship-profile-sources')+'"><summary>'+E(title)+'</summary>'+body+'</details>';
  }
  return '<section class="ship-profile-panel"' + (id ? ' id="' + E(id) + '"' : '') +
    '><h2>' + E(title) + '</h2>' + body + '</section>';
}

/**
 * Game-client WebPs include incomplete backgrounds, Live2D layers or effects.
 * Only use the source-listed, reconstructed PNG painting for the viewer.
 * We deliberately DO NOT fall back to raw *_rw.webp fragments.
 */
export function trustedReconstructedPainting(url) {
  return typeof url==='string' &&
    /^https:\/\/raw\.githubusercontent\.com\/Fernando2603\/AzurLane\/(?:main|1ba7b3f5978db9627e1fdedb169e4277d48a671b|a8183a4aaeb8c4f0dc86b689dc31b3b0caf1b17e)\/images\/skin\/\d{5,10}\/painting(?:_n)?\.png$/.test(url) ? url : null;
}
export function resolveSkinArtwork(skin,variant='default') {
  const wiki=trustedWikiImage(skin?.images?.wiki);
  const reconstructed=trustedReconstructedPainting(skin?.images?.painting);
  const noBg=trustedReconstructedPainting(skin?.images?.paintingNoBackground);
  const wikiNoBg=trustedWikiImage(skin?.images?.wikiNoBackground);
  if(variant==='without-background'&&(wikiNoBg||noBg))return {primary:wikiNoBg||noBg,fallback:wikiNoBg&&noBg?noBg:null,secondFallback:null};
  const primary=wiki||reconstructed||wikiNoBg||noBg;
  const fallback=wiki?(reconstructed||noBg):(reconstructed&&noBg?noBg:null);
  const secondFallback=wiki&&reconstructed&&noBg?noBg:null;
  return {primary:primary||null,fallback:fallback||null,secondFallback:secondFallback||null};
}

function artImage(skin, className, shipName, lazy = true,variant='default') {
  const {primary,fallback,secondFallback} = resolveSkinArtwork(skin,variant);
  if (!primary) return '';
  return '<img class="' + E(className) + '" src="' + E(primary) + '"' +
    (fallback ? ' data-fallback-src="' + E(fallback) + '"' : '') +
    (secondFallback ? ' data-last-resort-src="' + E(secondFallback) + '"' : '') +
    ' alt="' + E(shipName + ' — ' + (skin?.name || 'Artwork')) +
    '" ' + (lazy ? 'loading="lazy" ' : '') +
    'decoding="async" referrerpolicy="no-referrer">';
}
function artworkVariantControls(skin,variant) {
  if(!(trustedWikiImage(skin?.images?.wikiNoBackground)||trustedReconstructedPainting(skin?.images?.paintingNoBackground))||
     !(trustedWikiImage(skin?.images?.wiki)||trustedReconstructedPainting(skin?.images?.painting)))return '';
  return '<div class="ship-art-backgrounds" role="group" aria-label="Artwork background">'+
    [['default','With background'],['without-background','Without background']].map(([value,label])=>
      '<button type="button" class="filter-chip'+(variant===value?' active':'')+'" data-action="profile-art-variant" data-variant="'+value+'" aria-pressed="'+(variant===value)+'">'+label+'</button>').join('')+'</div>';
}
function artworkAcquisition(skin,data) {
  if(!skin?.acquisition&&!skin?.sourceUrl)return '';
  return '<div class="ship-art-acquisition">'+(skin.acquisition?'<p>'+E(skin.acquisition)+'</p>':'')+
    ((skin.eventId||data.eventId)&&skin.acquisition?'<a class="text-link" href="#/events/'+E(skin.eventId||data.eventId)+'">Regional availability & deadlines →</a>':'')+
    (trustedWikiUrl(skin.sourceUrl)?'<a class="text-link" href="'+E(skin.sourceUrl)+'" target="_blank" rel="noopener noreferrer">Artwork source ↗</a>':'')+'</div>';
}
function artworkPanel(data, skinIndex, artworkSkins=[],variant='default') {
  const skins=artworkSkins;
  const index=Math.max(0,Math.min(Math.max(0,skins.length-1),skinIndex));
  const current=skins[index];
  const name=data.names?.en || 'Ship';
  const image=artImage(current,'ship-art-preview-image',name,true,variant);
  return '<section class="ship-art-panel" aria-labelledby="ship-artwork-heading">' +
    '<div class="ship-art-panel-head"><div><span class="eyebrow">OFFICIAL ARTWORK</span>' +
    '<h2 id="ship-artwork-heading">Artwork</h2></div>' +
    '<span class="ship-art-current">' + E(current?.name || 'No artwork available') + '</span></div>' + artworkVariantControls(current,variant) +
    '<button type="button" class="ship-art-preview" data-action="profile-art-open" ' +
    (image ? 'aria-label="Enlarge ' + E(current?.name || name) + ' artwork"' : 'disabled') + '>' +
    image +
    '<span class="ship-art-missing">Artwork unavailable for this skin</span>' +
    (image ? '<span class="ship-art-zoom-hint">Enlarge artwork ↗</span>' : '') +
    '</button>' +
    (skins.length > 1 ? '<div class="ship-art-variants" role="group" aria-label="Choose character artwork">' +
      skins.map((skin,i) => '<button type="button" class="ship-art-variant' +
        (i===index?' active':'') + '" data-action="profile-skin" data-index="' + i +
        '" data-skin-id="' + E(skin.id) + '" aria-pressed="' + (i===index) + '">' + E(skin.name || 'Skin '+(i+1)) +
        '</button>').join('') + '</div>' : '') +
    artworkAcquisition(current,data) + '</section>';
}
function artworkViewer(data, skinIndex, artworkSkins=[],variant='default') {
  const skins=artworkSkins;
  const current=skins[Math.max(0,Math.min(skins.length-1,skinIndex))];
  const name=data.names?.en || 'Ship';
  const image=artImage(current,'ship-art-viewer-image',name,false,variant);
  return '<div class="ship-art-overlay" data-action="profile-art-close">' +
    '<section id="ship-art-lightbox" class="ship-art-lightbox" role="dialog" aria-modal="true" aria-label="Artwork viewer">' +
    '<header class="ship-art-viewer-head"><div><span class="eyebrow">ARTWORK VIEWER</span>' +
    '<h2>' + E(name) + ' · ' + E(current?.name || 'Artwork') + '</h2></div>' +
    '<div class="ship-art-viewer-actions">' +
    '<button type="button" class="outline-btn compact" data-action="profile-art-fullscreen">⛶ Fullscreen</button>' +
    '<button type="button" class="outline-btn compact" data-action="profile-art-close">✕ Close</button></div></header>' +
    '<div class="ship-art-viewer-canvas">' + image +
    '<span class="ship-art-missing">Artwork unavailable for this skin</span></div>' +
    '</section></div>';
}
function rarityBadge(rarity) {
  const kind={'Ultra Rare':'ultra-rare','Decisive':'ultra-rare',
    'Super Rare':'super-rare','Priority':'super-rare',
    'Elite':'elite','Rare':'rare','Normal':'normal'}[rarity]||'unknown';
  return '<span class="ship-profile-rarity rarity-'+kind+'">'+E(rarity||'Unclassified')+'</span>';
}
function profileHead(ship,data,wiki,inventory,loadout) {
  const fallbackName = data?.names?.en || ship?.name || 'Unknown ship';
  const identity = ship ? shipBrowseDisplayNation(ship) : data?.nationality || 'Unclassified';
  const metadata = [identity,data?.class,data?.hullType].filter(Boolean);
  const knownFacts=[
    (wiki?.armor||data?.armor)?['Armor',wiki?.armor||data.armor]:null,
    wiki?.constructionTime?['Build time',wiki.constructionTime]:null,
    wiki?.voiceActor?['Voice actor',wiki.voiceActor]:null,
    wiki?.artist?['Illustrator',wiki.artist]:null
  ].filter(Boolean);
  const facts=knownFacts.length?
    '<dl class="ship-profile-facts">'+knownFacts.map(([key,value])=>
      '<div><dt>'+E(key)+'</dt><dd>'+E(value)+'</dd></div>').join('')+'</dl>':'';
  // Never replace the small shipyard portrait when changing skin art.
  return '<div class="ship-profile-left"><section class="ship-profile-overview '+portraitClasses(ship||data)+'">' + researchFrame(ship||data) +
    '<div class="ship-profile-cover">' + imageMarkup(ship || data,'ship','asset-profile') + '</div>' +
    '<div class="ship-profile-identity"><span class="eyebrow">SHIP RECORD</span><h1>' + E(fallbackName).replaceAll('/', '/<wbr>') + '</h1>' +
    '<p>' + E(metadata.join(' · ')) + '</p>' + rarityBadge(data?.rarity||ship?.rarity) +
    (data?.stars?.stars ? '<div class="ship-profile-stars" aria-label="' + E(data.stars.value) + ' stars">' + E(data.stars.stars) + '</div>' : '') +
    (researchShip(ship||data)?'<p class="research-identity">'+researchShip(ship||data).classification+' · Research Series '+researchShip(ship||data).series+'</p>':'')+facts + '</div></section>' + inventory + (loadout?renderLoadoutPanel(loadout):'') + '</div>';
}

function statPanel(data, level, wiki=null) {
  const wikiStats=wiki?.stats||{};
  const combined={...data.stats,...wikiStats};
  const levels=['levelBase','level100','level120','level125','level100Retrofit','level120Retrofit','level125Retrofit'].filter(k=>combined[k]);
  if(!levels.length) return profilePanel('Statistics','<p class="profile-unavailable">No verified stat block loaded.</p>','ship-profile-stats');
  const active=levels.includes(level)?level:(levels.includes('level120')?'level120':levels[0]);
  const names={
    levelBase:'Base',level100:'Lv. 100',level120:'Lv. 120',
    level125:'Lv. 125',level100Retrofit:'Lv. 100 · Retrofit',level120Retrofit:'Lv. 120 · Retrofit',
    level125Retrofit:'Lv. 125 · Retrofit'
  };
  const choices=levels.map(k=>'<button type="button" class="filter-chip'+(k===active?' active':'')+
    '" data-action="profile-level" data-level="'+E(k)+'" aria-pressed="'+(k===active)+'">'+
    E(names[k]||k)+'</button>').join('');
  const current=combined[active];
  const vals=STAT_FIELDS.filter(([key])=>Number.isFinite(current?.[key]))
    .map(([key,title])=>'<div class="ship-stat"><span>'+E(title)+'</span><strong>'+num(current[key])+'</strong></div>').join('');
  const fromWiki=!!wikiStats[active];
  const clientBase=!fromWiki && active==='levelBase' && data.source==='avalon-verified' && liveShip(data.id)?.slots?.verifiedClientSlots;
  const note=clientBase?'EN client · starting form, before META enhancement.':fromWiki
    ?(active==='levelBase'?'Koumakan Wiki · base stats (no enhancements).':
      'Koumakan Wiki · level 100+ stats at 100 affinity with max enhancements.')
    :'Lycoris game-data snapshot · may use a different affinity/enhancement basis.';
  return profilePanel('Statistics','<p class="ship-data-source">Reference levels and forms · Your personal level is recorded separately.</p><div class="ship-profile-choices" role="group" aria-label="Stat level">'+choices+
    '</div><div class="ship-stat-grid">'+vals+'</div><p class="ship-data-source">'+E(note)+'</p>','ship-profile-stats');
}

function gearPanel(data,wiki=null,loadout=null) {
  // This is the same already-resolved model used by the six-position planner.
  // Never print raw Lycoris fallback labels beside conflicting game/wiki slots.
  const resolved=loadout?.slots?.filter(slot=>slot.kind!=='augment')||[];
  const wikiVerified=Array.isArray(wiki?.slots)&&wiki.slots.length===3;
  const slots=resolved.length?resolved:(wikiVerified?wiki.slots:(Array.isArray(data.slots)?data.slots:[]));
  const rows=slots.map((slot,i)=>{
    const source=resolved.length
      ?'<small class="ship-gear-origin">'+E(slot.provisional?'Possible slot · check in-game':slot.source||'Unverified')+'</small>'
      :'';
    const efficiency=Number.isFinite(slot.minEfficiency)||Number.isFinite(slot.maxEfficiency)
      ?'<span>Efficiency '+pct(slot.minEfficiency)+' → '+pct(slot.maxEfficiency)+'</span>':'';
    return '<div class="ship-gear-slot"><span class="slot-number">'+(i+1)+'</span>'+
      '<strong>'+E(slot.type||'Equipment slot')+source+'</strong>'+
      (Number.isInteger(slot.maxMounts)?'<span class="ship-gear-mount">Max '+slot.maxMounts+'</span>':'')+
      efficiency+(slot.preload>0?'<span>'+(slot.typeCodes?.includes(4)?'Preloaded salvos: ':'Preloaded torpedoes: ')+E(slot.preload)+'</span>':'')+'</div>';
  }).join('');
  const augmentSlot=loadout?.slots?.find(slot=>slot.kind==='augment');
  const augment=augmentSlot
    ?'<div class="ship-gear-slot"><span class="slot-number">+</span><strong>'+E(augmentSlot.type)+
      '<small class="ship-gear-origin">'+E(augmentSlot.source)+'</small></strong></div>'
    :wiki?.augmentType?'<div class="ship-gear-slot"><span class="slot-number">+</span>'+
      '<strong>Augment: '+E(wiki.augmentType)+'</strong></div>':'';
  const note=resolved.length
    ?'Shared with loadout planner · exact-ID game/wiki slots take precedence; potential slots are labeled.'
    :wikiVerified?'Koumakan Wiki · mount counts, unlock-aware types and efficiencies.'
      :'Lycoris equipment-slot categories; exact mount counts not verified.';
  const body=rows||augment?'<div class="ship-gear-list">'+rows+augment+'</div>'+
    '<p class="ship-data-source">'+E(note)+'</p>'
    :'<p class="profile-unavailable">Equipment slot data unavailable.</p>';
  return profilePanel('Equipment slots',body,'ship-profile-gear');
}

function skillsPanel(data,wiki=null) {
  const skills=Array.isArray(data.skills)?data.skills:[];
  const revision=liveShip(data.id)?.provenance.skillIconCommit||'main';
  return profilePanel('Skills',skills.length?
    '<div class="ship-skills-list">' + skills.map(x=>{
      const name=x.names?.en||'Unnamed skill';
      const icon=wiki?.skillIcons?.[x.wikiIconLabel||name];
      const skillIcon=Number.isInteger(icon)&&icon>0&&icon<100000000
        ?'<img class="ship-skill-icon" src="https://raw.githubusercontent.com/Fernando2603/AzurLane/'+E(revision)+'/images/skill/'+icon+
          '.png" alt="" loading="lazy" decoding="async">':'';
      return '<article class="ship-skill skill-'+E(['red','yellow','blue'].includes(x.color)?x.color:'other')+'">' +
        '<div class="ship-skill-head">'+skillIcon+'<h3>'+E(name)+'</h3></div>'+
      (x.augmentOnly?'<small class="ship-data-source">Requires exclusive augment at +10 · replaces the base skill</small>':'')+
      (x.retrofitOnly?'<small class="ship-data-source">Retrofit only · Requires Tactical Learning</small>':'')+
      '<p>'+E(x.description||'Description unavailable')+'</p></article>';
    }).join('')+'</div>' +
    '<p class="ship-data-source">Skill descriptions: '+(data.source==='avalon-verified'?'AVALON summaries of pinned wiki/client mechanics':'Lycoris game-data snapshot')+
    (wiki?' · icons corroborated against Koumakan skill IDs.':'.')+'</p>'
    :'<p class="profile-unavailable">Skill descriptions unavailable.</p>','ship-profile-skills');
}

function retrofitReference(data) {
  const info=data.retrofitInfo;
  const labels={durability:'HP',cannon:'FP',reload:'RLD',antiaircraft:'AA',hit:'ACC',
    equipment_proficiency_1:'Main gun efficiency',equipment_proficiency_3:'AA gun efficiency'};
  const effect=([key,value])=>key==='skill_id'
    ?data.skills.find(skill=>skill.id===value)?.names.en
    :labels[key]+' +'+(key.startsWith('equipment_proficiency_')?pct(value):value);
  const names=new Map(info.nodes.map(node=>[node.id,node.name]));
  const nodes=info.nodes.map(node=>{
    const bonuses=node.effects.map(rank=>Object.entries(rank).map(effect).join(', ')).join(' / ');
    const requires=node.requires.map(id=>names.get(id)).join(' and ');
    return '<li><strong>Lv. '+E(node.minLevel)+' · '+E(node.stars)+'★</strong><span>'+E(node.name)+' · '+E(bonuses)+
      (requires?'<br>Requires '+E(requires):'')+'</span></li>';
  }).join('');
  return '<h3>Permanent retrofit</h3><p>Reference only. Viewing the upgraded form leaves your recorded progress unchanged.</p>'+
    '<p>Fully retrofitted efficiencies for the main gun, secondary and AA gun are '+info.efficiency.map(pct).join(' / ')+
    '. The loadout planner uses the original form.</p><details><summary>Retrofit levels and prerequisites</summary>'+
    '<ol class="ship-break-list">'+nodes+'</ol></details>';
}

function progressionPanel(data,wiki=null) {
  const breaks=wiki?.limitBreaks||(Array.isArray(data.limitBreaks)?data.limitBreaks:[]);
  const tech=wiki?.fleetTech||data.fleetTech?.techPoints;
  const reviewed=liveShip(data.id)?.detail;
  const parts=reviewed?.retrofitInfo?[retrofitReference(reviewed)]:[];
  if(breaks.length)parts.push('<h3>Limit breaks</h3><ol class="ship-break-list">'+
    breaks.map((x,i)=>'<li><strong>Stage '+(i+1)+'</strong><span>'+E(Array.isArray(x)?x.join(' · '):String(x))+'</span></li>').join('')+'</ol>');
  if(tech) parts.push('<h3>Fleet technology</h3><div class="ship-quick-facts">'+
    [['Collection',tech.collection],['Max limit break',tech.maxLimitBreak],['Max level',tech.maxLevel],['Total',tech.total]]
      .map(([k,v])=>'<div><span>'+E(k)+'</span><strong>'+num(v)+'</strong></div>').join('')+'</div>');
  if(parts.length&&wiki)parts.push('<p class="ship-data-source">Wiki-verified limit breaks and fleet-technology points where available.</p>');
  return parts.length?profilePanel('Progression',parts.join(''),'ship-profile-progress'): '';
}

function acquisitionPanel(data,wiki=null) {
  const obtain = data.obtainedFrom?.obtainedFrom;
  const maps = Array.isArray(data.obtainedFrom?.fromMaps) ? data.obtainedFrom.fromMaps : [];
  const available=data.construction?.availableIn;
  const modes=available?Object.entries({
    'Light':available.light,'Heavy':available.heavy,'Aviation':available.aviation,
    'Limited':available.limited,'Exchange':available.exchange
  }).filter(([,yes])=>yes).map(([name])=>name):[];
  const rows = [
    obtain?['Acquisition',obtain]:null,
    maps.length?['Map drops',maps.join(', ')]:null,
    wiki?.constructionTime?['Build time',wiki.constructionTime]:
      data.construction?.constructionTime?['Build time',data.construction.constructionTime]:null,
    modes.length?['Construction pools',modes.join(' · ')]:null,
    wiki?.dropNote?['Wiki availability notes',wiki.dropNote]:null
  ].filter(Boolean);
  const research=researchShip(data);
  if(research)return profilePanel('Acquisition','<button type="button" class="outline-btn" data-action="research-open">Research &amp; Development</button><p>Series '+research.series+' · '+research.classification+' — requirements, missions and your progress.</p>','ship-profile-acquire');
  const notice=liveShip(data.id)?.provenance.availabilitySource;
  return profilePanel('Acquisition',rows.length?
    '<div class="ship-info-rows">'+rows.map(([name,value])=>'<div><span>'+E(name)+'</span><strong>'+E(value)+'</strong></div>').join('')+'</div>'+
    (data.eventId?'<p class="event-related"><a class="text-link" href="#/events/'+E(data.eventId)+'">Event missions, rewards & regional deadlines →</a></p>':'')+
    (notice?'<p><a class="text-link" href="'+E(notice)+'" target="_blank" rel="noopener noreferrer">Official EN maintenance notice ↗</a></p>':'')+
    (wiki?.dropNote?'<p class="ship-data-source">Historical availability; may not reflect current construction pools or active events.</p>':'')
    :'<p class="profile-unavailable">This source does not list where to get this ship.</p>','ship-profile-acquire');
}

function sourcePanel(data, ship, wiki=null) {
  const url=trustedWikiUrl(data.wikiUrl);
  const sourceId = data.id || ship?.sourceId;
  const reviewed=liveShip(sourceId);
  if(reviewed && !reviewed.wiki && reviewed.provenance.artworkSource){
    const client='https://github.com/AzurLaneTools/AzurLaneLuaScripts/tree/'+E(reviewed.provenance.clientCommit)+'/EN';
    return profilePanel('Sources & more information','<p>The EN client supplies the starting stats, skills, equipment slots and META limit breaks. Level 100–125 stat totals are awaiting verification.</p>'+
      '<a class="text-link" href="'+client+'" target="_blank" rel="noopener noreferrer">Pinned EN client ↗</a> · '+
      '<a class="text-link" href="'+E(reviewed.provenance.artworkSource)+'" target="_blank" rel="noopener noreferrer">Original artwork record ↗</a>');
  }
  if(reviewed)return profilePanel('Sources & more information','<p>AVALON maintains this source-verified record independently of optional fan catalogs. Statistics are from the GroupID-matched Koumakan template; equipment restrictions and skill mechanics are corroborated against the pinned EN client.</p><p>Level 100+ statistics use 100 affinity and maximum enhancements. Augment upgrades are described separately and are not applied to displayed base statistics or combat comparisons.</p><a class="text-link" href="'+E(reviewed.provenance.wikiUrl)+'" target="_blank" rel="noopener noreferrer">Koumakan entry ↗</a><p class="ship-data-source">Wiki revision '+E(reviewed.provenance.wikiRevision)+' · '+E(reviewed.provenance.wikiRevisionDate)+' · reviewed '+E(reviewed.provenance.checkedAt.slice(0,10))+' · CC BY-NC-SA 4.0. Skill descriptions are AVALON summaries, not simulated performance.</p><a class="text-link" href="https://github.com/AzurLaneTools/AzurLaneLuaScripts/tree/'+E(reviewed.provenance.clientCommit)+'/EN" target="_blank" rel="noopener noreferrer">Pinned EN client ↗</a>');
  const basis=researchShip(ship||data)
    ?'Research stats, mounts and skill changes use this ship’s pinned client records at 100 affinity. Other profile details come from the wiki and Lycoris where available. Open the calculation notes for the source revision.'
    :wiki
    ?'Ship stats, armor, mount counts, build time and progression facts are drawn from the ship’s verified Koumakan Wiki template, matched by game GroupID. Lycoris supplies skill descriptions and other fields without verified wiki equivalents.'
    :'These details come from Lycoris. We could not confirm this ship against the wiki, so affinity and upgrade assumptions may differ.';
  return profilePanel('Sources & more information',
    '<p>'+E(basis)+'</p>'+
    '<p>Barrage damage, augment compatibility and other affinity values still need checking. Use this profile to plan your build; it is not a combat ranking.</p>'+
    '<div class="ship-profile-actions">'+
    (url?'<a class="outline-btn compact" href="'+E(url)+'" target="_blank" rel="noopener noreferrer">Full Koumakan entry ↗</a>':'')+
    '<a class="outline-btn compact" href="https://github.com/iujab/Lycoris-AzurAPI" target="_blank" rel="noopener noreferrer">Game-data source ↗</a></div>'+
    (wiki?.revision?'<small>Koumakan revision '+E(wiki.revision)+'</small>':'')+
    (sourceId?'<small>Ship ID '+E(sourceId)+'</small>':''));
}

export function renderShipProfile({ inventory='', ship = null, data = null, status = 'idle', level='level120', skinIndex=0, artVariant='default', viewerOpen=false, artworkSkins=[], wikiFacts=null, loadoutModel=null, researchState={}, researchView={}, error='' } = {}) {
  const reviewedSkin=artworkSkins.find(skin=>skin.shipName && skin.eventId);
  const name = data?.names?.en || ship?.name || reviewedSkin?.shipName || 'Ship profile';
  const back='<button type="button" class="outline-btn compact" data-action="profile-back">← Back to roster</button>';
  if(!data){
    const message=status==='failed'
      ? 'Detailed game data could not be loaded. The ship index and saved fleet remain available.'
      : status==='ready'
        ? 'We could not find this ship’s details in our current records.'
        : 'Loading ship statistics, skills and equipment information…';
    return '<div class="ship-profile-page"><div class="ship-profile-loading">'+
      '<h1>'+E(name)+'</h1><p>'+message+'</p>'+back+inventory+
      (status==='failed'?'<button type="button" class="outline-btn compact" data-action="profile-retry">Retry loading</button>':'')+
      (error&&status==='failed'?'<small>'+E(error)+'</small>':'')+
      '</div>' + (reviewedSkin ? artworkPanel({names:{en:name},eventId:reviewedSkin.eventId},skinIndex,artworkSkins,artVariant) +
        (viewerOpen ? artworkViewer({names:{en:name}},skinIndex,artworkSkins,artVariant) : '') : '') + '</div>';
  }
  const wiki=wikiFacts && String(wikiFacts.sourceId)===String(data.id)?wikiFacts:liveShip(data.id)?.wiki||null;
  const research=researchShip(ship||data);
  const researchModel=research?researchProgression(research.id,{...researchState,level:RESEARCH_LEVELS[level]}):null;
  const progression=research?'':progressionPanel(data,wiki);
  const actions='<div class="ship-profile-toolbar" role="group" aria-label="Ship profile actions">' + back +
    (ship ? `<button type="button" class="primary-btn compact" data-action="add-ship" data-ship="${E(ship.id)}" ${ship.ambiguous?'disabled':''}>${ship.ambiguous?'Identity conflict · Cannot assign':'+ Assign to fleet'}</button>` : '') +
    '</div>';
  return '<div class="ship-profile-page">'+actions+
    '<nav class="ship-profile-nav" aria-label="Ship information sections">' +
    [...(loadoutModel?[['Loadout','#ship-profile-loadout']]:[]),
      [research?'Research & Statistics':'Statistics','#ship-profile-stats'],['Gear','#ship-profile-gear'],['Skills','#ship-profile-skills'],['Artwork','#ship-profile-gallery'],...(progression?[['Progression','#ship-profile-progress']]:[]),['Acquisition','#ship-profile-acquire'],['Sources','#ship-profile-sources']]
      .map(([label,href])=>'<button type="button" data-action="profile-jump" data-section="'+E(href.slice(1))+'">'+E(label)+'</button>').join('')+'</nav>'+
    '<div class="ship-profile-layout"><div class="ship-profile-main">'+
    profileHead(ship,data,wiki,inventory,loadoutModel)+
    (researchModel?renderResearchStats(researchModel,level,ship||data,researchState,researchView):statPanel(data,level,wiki))+
    '<div class="ship-profile-details">'+(researchModel?renderResearchGear(researchModel)+renderResearchSkills(researchModel):gearPanel(data,wiki,loadoutModel)+skillsPanel(data,wiki))+'</div>'+
    '</div><div class="ship-profile-side">'+
    '<details id="ship-profile-gallery" open><summary>Artwork &amp; skins</summary>'+artworkPanel(data,skinIndex,artworkSkins,artVariant)+'</details>'+
    acquisitionPanel(data,wiki)+progression+sourcePanel(data,ship,wiki)+
    '</div></div>'+(viewerOpen?artworkViewer(data,skinIndex,artworkSkins,artVariant):'')+'</div>';
}

