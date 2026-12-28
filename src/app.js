import {islandView,islandInput} from './island.js';
import {renderDepot,updateDepot,pinnedEquipment} from './depot.js';
import {plans,progression,editPlan,metaResults,academyResults,handleAcademyClick,editAcademyBudget} from './progression.js';
import {wikiTopics} from './wiki-topics.js';
import {referenceView,formationView} from './combat-timing-view.js';
import {gearPanel,planGear,gearResults,swapReport,planSummary} from './tactician.js';
import {assessPlan} from './tactician-advice.js';
import {gameShipSlots} from './game-slot-manifest.js';
import {FORGE_GEAR} from './forge-data.js';
import {renderForgeDossier,renderGearLabPicker,renderGearLevel,renderRecipeResult} from './forge-view.js';
import { researchShip, researchSelection, readResearchState, saveResearchState, missionCountdown, countdownLabel } from './research-ships.js';
import { renderResearchModal } from './research-view.js';
import { captureResearchDialog, restoreResearchDialog } from './research-dialog-state.js';
const researchViews={};
let researchSaved=readResearchState({getItem:key=>localStorage.getItem(key)}), researchOpen=false, researchSaveError=false;
function activeResearch(){return researchShip(state.detail?.sourceId||SHIP_MAP.get(state.detail?.id)?.sourceId);}
function refreshResearchPanel(){const el=document.activeElement,id=el?.id,level=el?.dataset?.action==='profile-level'?el.dataset.level:null,top=window.scrollY;render();if(level)[...document.querySelectorAll('[data-action="profile-level"]')].find(node=>node.dataset.level===level)?.focus({preventScroll:true});if(id)document.getElementById(id)?.focus({preventScroll:true});window.scrollTo(0,top);}
function updateResearch(patch){const r=activeResearch();if(!r)return;researchSaved[r.id]=researchSelection(r,{...researchSaved[r.id],...patch});researchSaveError=!saveResearchState({setItem:(key,value)=>localStorage.setItem(key,value)},researchSaved);refreshResearchPanel();}
function closeResearch(){researchOpen=false;render();document.querySelector('[data-action="research-open"]')?.focus();}
import { MODES, FLEET_BLUEPRINTS, SHIPS, EQUIPMENT, SOURCES } from './catalog.js';
import { SHIP_MAP, createWorkspace, assignShip, countAssigned, findFirstVacancy, slotsForFleet, wikiLookupUrl, escapeHtml, refreshShipIndex } from './domain.js';
import { dockRecord, pickerChoices, PICKER_BATCH } from './fleet-picker.js';
import { readPlans, updatePlan, assignmentIssues, planConflict } from './fleet-plans.js';
import { loadLiveCatalogs, loadDetailedShips, mergeShipCatalog, mergeEquipmentCatalog } from './remote.js';
import { contextCriteria, evaluationState } from './criteria.js';
import { playerUpdates } from './changelog.js';
import { TIER_BOARDS, catalogForBoard, freshTierBoards, normalizeTierBoards, moveTierItem } from './tiers.js';
import { renderTierView } from './tier-view.js';
import { imageMarkup, assetCoverage } from './media.js';
import { renderCatalogIndex, SHIP_ROSTER_BATCH_SIZE, EQUIPMENT_ROSTER_BATCH_SIZE } from './catalog-index.js';
import { renderEquipmentRosterTile, renderEquipmentFamilyDetails } from './equipment-roster.js';
import { equipmentFamilyMembers, EQUIPMENT_GROUP_MODES, EQUIPMENT_BROAD_TYPES } from './equipment-browse.js';
import { renderShipRosterTile } from './ship-roster.js';
import { loadEquipmentDrops, renderEquipmentAcquisition } from './equipment-acquisition.js';
import { renderShipProfile, detailedShipRecord } from './ship-profiles.js';
import { LOADOUT_MODES, buildShipLoadout, validateManualChoice } from './loadout-intelligence.js';
import { renderLoadoutAlternatives } from './loadout-view.js';
import {encounter,encounterRoute,parseEncounterRoute} from './encounters.js';
import {createCombatScenario} from './combat-scenario.js';
const combatScenario=createCombatScenario();
let combatContext = {};
import { renderAugmentDetails } from './augment-view.js';
import { allAugmentRecords } from './augment-manifest.js';
import { renderAugmentIndex, AUGMENT_BATCH_SIZE } from './augment-index.js';
import { loadArtworkCatalog, artworkSkinsForShip } from './artwork-catalog.js';
import {mergeArtworkSkins} from './artwork-merge.js';
import { loadWikiDefaultArtwork } from './wiki-artwork.js';
import { loadWikiShipFacts } from './wiki-ship-facts.js';
import { nationForEquipment, possibleEquipmentHulls } from './catalog-filters.js';
import { shipBrowseDisplayNation } from './ship-factions.js';
import { reviewedShips, confirmedRoster, SCENARIOS, suggestFleet } from './fleet-suggest.js';
import { renderSuggestedFleet } from './fleet-suggest-view.js';
import {LIVE_SHIPS,liveShip} from './live-content.js';
import {reviewedEventArtwork} from './event-artwork.js';
import {renderEvents,renderEventDetail} from './events-view.js';
import {loadEventCatalog,readEventFilters,saveEventFilters} from './events-store.js';
import {normalizeEventFilters,parseEventRoute} from './events.js';
import {renderBridge} from './bridge-view.js';
import {SERVER_ZONES} from './bridge.js';
import {setupSidebar} from './sidebar.js';
import {createEventClock} from './events-clock.js';
import {BUILD,checkDeployment} from './deployment-integrity.js';

const eventState={status:'idle',catalog:null,error:'',eventId:null,occurrenceId:null,filtersExpanded:false,scheduleExpanded:false,filters:readEventFilters({getItem:key=>localStorage.getItem(key)})};
const schedulePage=()=>state.page==='events'||state.page==='overview';
const eventClock=createEventClock({
  document,
  read:()=>({active:schedulePage(),catalog:eventState.catalog,region:eventState.eventId?null:eventState.filters.region,
    scope:state.page+':'+(eventState.eventId||eventState.filters.region),
    includeObservations:state.page==='overview',calendarZone:state.page==='overview'?SERVER_ZONES[eventState.filters.region]:null}),
  onTransition:()=>{refreshEventView();notify('Event schedules have updated.');}
});
async function ensureEvents(){
  if(eventState.status==='loading'||eventState.status==='ready')return;
  eventState.status='loading';eventState.error='';if(schedulePage())refreshEventView();
  try{eventState.catalog=await loadEventCatalog();eventState.status='ready';}
  catch(error){eventState.status='error';eventState.error=error.message;}
  if(schedulePage())refreshEventView();
}
function refreshEventView(){
  const el=document.activeElement,id=el?.id,href=el?.getAttribute('href'),action=el?.dataset?.action,view=el?.dataset?.view,pos=el?.selectionStart,scroll=window.scrollY;
  const openDetails=[...document.querySelectorAll('.bridge details[open]')].map(node=>node.id);
  const insideBridge=state.page==='overview'&&el?.closest('#app-content');
  render();
  for(const key of openDetails){const details=document.getElementById(key);if(details)details.open=true;}
  const next=id?document.getElementById(id):href?[...document.querySelectorAll('a[href]')].find(n=>n.getAttribute('href')===href):action?[...document.querySelectorAll('[data-action]')].find(n=>n.dataset.action===action&&n.dataset.view===view):null;
  (next||(insideBridge?$('#app-content'):null))?.focus({preventScroll:true});try{if(pos!=null)next?.setSelectionRange(pos,pos);}catch{/* search inputs may not support selection */}
  window.scrollTo(0,scroll);
}
function updateEventFilters(patch){
  eventState.filters=normalizeEventFilters({...eventState.filters,...patch});
  if(patch.region)eventState.occurrenceId=null;
  if(!saveEventFilters({setItem:(key,value)=>localStorage.setItem(key,value)},eventState.filters))notify('Event preferences could not be saved in this browser.');
  refreshEventView();
}

const $ = selector => document.querySelector(selector);
const E = escapeHtml;
import {editAccount,downloadAccount} from './account-editor.js';
import {registrationController} from './account-registration.js';
import {accountPanel,renderAccount,inventoryFilter,inventoryRows,inventoryBadge,gearReport} from './account-view.js';
import {ACCOUNT_KEY,readAccount,catalogIdentities,resolvedId} from './account.js';
const accountStorage={
  getItem:key=>localStorage.getItem(key),
  setItem:(key,value)=>localStorage.setItem(key,value)
};
const accountSnapshot=()=>readAccount(accountStorage);
const builtins={ships:SHIPS.slice(),equipment:EQUIPMENT.slice()};
let identities=catalogIdentities(SHIPS,EQUIPMENT);
const registration=registrationController({catalog:()=>identities,snapshot:accountSnapshot,storage:accountStorage,render,
  changed:message=>{invalidateAccountPreview();render();notify(message);}});
function accountShipId(ship){return resolvedId(identities.ships,ship);}
const storageKey = 'avalon.azurlane.plans.v1';
const tierStorageKey = 'avalon.azurlane.tiers.v1';
const suggestStorageKey = 'avalon.azurlane.suggest.v1';
const loadoutStorageKey = 'avalon.azurlane.loadouts.v1';
const AUGMENT_CATALOG=allAugmentRecords();
const AUGMENT_BY_ID=new Map(AUGMENT_CATALOG.map(item=>[item.id,item]));
for(const item of AUGMENT_CATALOG)if(item.source==='forge-client')AUGMENT_BY_ID.set('aug-'+item.sourceId,item);
const pages = [
  { id: 'overview', label: 'The Bridge', icon: '⌂' },
  { id: 'account', label: 'Account Intelligence', icon: '◎' },
  { id: 'progression', label: 'Progression', icon: '↗' },
  { id: 'island', label: 'Island Planner', icon: '⚒' },
  { id: 'modes', label: 'Game Modes', icon: '◈' },
  { id: 'events', label: 'Events', icon: '◇' },
  { id: 'ships', label: 'Ship Index', icon: '♙' },
  { id: 'equipment', label: 'Equipment', icon: '⚙' },
  { id: 'augments', label: 'Augments', icon: '✦' },
  { id: 'fleet', label: 'Fleet Lab', icon: '▦' },
  { id: 'tiers', label: 'Tier Boards', icon: '♛' },
  { id: 'sources', label: 'Sources', icon: '≡' },
  { id: 'updates', label: 'Updates', icon: '↻' }
];
const state = {
  page: 'overview', inventoryFilter:'all', modeId: 'opsi', query: '', hull: 'all', category: 'all',
  shipNation:'all', shipCollabSeries:'all', gearNation:'all', gearHull:'all', shipVisibleCount:SHIP_ROSTER_BATCH_SIZE, shipRosterScrollY:0, gearVisibleCount:EQUIPMENT_ROSTER_BATCH_SIZE,
  augmentQuery:'',augmentScope:'all',augmentType:'all',augmentRarity:'all',augmentVisibleCount:AUGMENT_BATCH_SIZE,
  shipResearch:false,shipResearchSeries:'all',shipSort:'rarity', shipDescending:true, shipRarity:'all', shipAdvancedOpen:false,
  profileLoadoutMode:'general',profileGearId:null,profileAugmentId:null,profileLoadoutPicker:null,profileLoadoutPickerQuery:'',profileLoadoutVisibleCount:50,savedLoadouts:{}, gearSort:'rarity', gearDescending:true, gearRarity:'all', gearBroadType:'all', gearGroup:'type', gearAdvancedOpen:false, profileLevel:'level120',profileSkin:0,profileSkinId:null,artVariant:'default',artViewerOpen:false,
  shipDetails:{status:'idle',data:null,error:''},
  equipmentAcquisition:{status:'idle',index:null,error:''},
  picker: null, pickerQuery: '', detail: null, plans: null, toastTimer: null,
  sync: { status:'loading', ships:0, equipment:0, shipVersion:null, checkedAt:null, errors:[] },
  tierBoard: 'ships', tierQuery: '', tierFilter: 'all', tierInventory: 'all', tierBoards: freshTierBoards(), activeDragItem: null,
  suggestConfirmed:false, suggestOptions: {scenario:'',ownedOnly:false,ownedIds:[],poolOpen:false}, suggestPreview:null
};

function loadSavedLoadouts() {
  try{
    const raw=localStorage.getItem(loadoutStorageKey)||'{}';
    if(raw.length>150000)return;
    const value=JSON.parse(raw);
    if(value&&typeof value==='object'&&!Array.isArray(value))state.savedLoadouts=value;
  }catch{state.savedLoadouts={};}
}
function saveLoadoutPicks() {
  try{
    localStorage.setItem(loadoutStorageKey,JSON.stringify(state.savedLoadouts));
  }catch{notify('Unable to save equipment selections in browser storage.');}
}
function currentShipLoadoutModel(ship,data,sourceId) {
  const id=String(sourceId||data?.id||ship?.sourceId||'');
  // Direct profile URLs use a remote ID even when the merged catalog retains
  // the curated ID. Match the profile renderer when rebuilding for actions.
  ship=ship||SHIPS.find(x=>String(x.sourceId||'')===id);
  const saved=state.savedLoadouts?.[id]?.[state.profileLoadoutMode];
  const model=buildShipLoadout({
    ship,data,wikiFacts:wikiFactsCache.get(id)||null,
    equipment:EQUIPMENT,mode:state.profileLoadoutMode,
    overrides:saved&&typeof saved==='object'&&!Array.isArray(saved)?saved:{}
  });
  const research=researchShip(id);
  if(research){
    const selected=researchSelection(research,researchSaved[id]);
    if(selected.dev!==30||selected.fate!==0)model.combatUnsupportedReason='Combat comparisons use the verified reference ship. Your selected Dev/Fate setup is not supported yet; return to Dev 30 / Fate 0 to compare that reference.';
  }
  return model;
}
const readPlanStorage = () => localStorage.getItem(storageKey);
function closePicker() {
  const picker = state.picker;
  state.picker=null;
  state.pickerQuery='';
  render();
  if (picker) $(`[data-action="choose-slot"][data-fleet="${picker.fleetId}"][data-slot="${picker.slotId}"]`)?.focus();
}
// Serialize writes from cooperating tabs. Compare the original bytes again
// inside the lock, including resets that arrive before their storage event.
async function withPlanLock(commit){
  try {
    if(navigator.locks?.request)return await navigator.locks.request(storageKey,commit);
    return commit();
  }catch{
    notify('Unable to check the saved plan. Nothing was applied. Please retry.');
  }
}
function savePlan(edit,message){
  const base=state.plans, modeId=state.modeId;
  return withPlanLock(()=>{
    if(base!==state.plans||modeId!==state.modeId)return notify('Plan changed. Review it and try again.');
    // A catalog refresh can invalidate a manual pick while waiting for the lock.
    let plan;
    try { plan=edit(currentPlan()); } catch(error) { return notify(error.message); }
    commitPlan(plan,message);
  });
}
function commitPlan(plan, message) {
  state.plans=updatePlan(state.plans,plan,readPlanStorage,value=>localStorage.setItem(storageKey,value));
  state.suggestPreview=null;
  closePicker();
  notify(state.plans.warning || message);
}
window.addEventListener('storage', event => {
  if (event.key !== storageKey && event.key !== null) return;
  state.plans.warning = planConflict;
  state.suggestPreview = null;
  if (state.page === 'fleet') closePicker();
});

const checkedShipLimit=1000;
function loadSuggestOptions() {
  try {
    const x=JSON.parse(localStorage.getItem(suggestStorageKey)||'{}');
    if(!x || typeof x!=='object' || Array.isArray(x)) return;
    state.suggestOptions={
      scenario: typeof x.scenario==='string'?x.scenario:'',
      ownedOnly: x.ownedOnly===true,
      ownedIds: Array.isArray(x.ownedIds)?[...new Set(x.ownedIds.filter(id=>typeof id==='string'&&/^[\w-]{1,96}$/.test(id)))].slice(0,checkedShipLimit):[],
      poolOpen:false
    };
  } catch { /* unavailable */ }
}
function saveSuggestOptions() {
  try { localStorage.setItem(suggestStorageKey,JSON.stringify({
    scenario:state.suggestOptions.scenario,ownedOnly:state.suggestOptions.ownedOnly,
    ownedIds:state.suggestOptions.ownedIds
  })); } catch { notify('Browser storage unavailable for ship availability.'); }
}
function loadTierBoards() {
  try { state.tierBoards = normalizeTierBoards(JSON.parse(localStorage.getItem(tierStorageKey) || '{}')); }
  catch { state.tierBoards = freshTierBoards(); }
}
function saveTierBoards() {
  try { localStorage.setItem(tierStorageKey, JSON.stringify(state.tierBoards)); }
  catch { notify('Cannot save tiers in this browser. Use Export JSON to back up your selections.'); }
}
function movePersonalTier(itemId, tier) {
  if (TIER_BOARDS[state.tierBoard].readOnly) return notify('Combat assessments cannot be edited here. Use a personal board to arrange your favorites.');
  const eligible = catalogForBoard(state.tierBoard, SHIPS, EQUIPMENT);
  try {
    state.tierBoards = moveTierItem(state.tierBoards, state.tierBoard, itemId, tier, eligible);
    saveTierBoards();
    render();
    document.querySelector(`[data-tier-assign="${CSS.escape(itemId)}"]`)?.focus();
  } catch (err) { notify(err.message); }
}
function exportTierBoard() {
  if (TIER_BOARDS[state.tierBoard].readOnly) return notify('Switch to a personal board to export your own rankings.');
  const content = JSON.stringify({
    app: 'avalon-azurlane', format: 1, kind: 'personal-tier-board',
    boardId: state.tierBoard, exportedAt: new Date().toISOString(),
    tiers: state.tierBoards[state.tierBoard]
  }, null, 2);
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `avalon-${state.tierBoard}-tiers.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  notify('Your personal tier board was exported as JSON.');
}
function notify(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.remove('visible'), 3500);
}
function selectTheater(mode,scenario=''){
  state.modeId=mode;
  state.suggestOptions.scenario=scenario;
  state.picker=null;
  state.suggestPreview=null;
}
function fleetHash(){
  const selected=encounter(state.suggestOptions.scenario,state.modeId);
  return selected?encounterRoute(selected.id):'#/fleet';
}
function go(page) {
  sidebar.closeMobile();
  if (!pages.some(p => p.id === page)) page = 'overview';
  state.page = page;
  state.inventoryFilter='all';
  eventState.eventId=null;eventState.occurrenceId=null;eventState.scheduleExpanded=false;
  state.query = '';
  state.hull = 'all';
  state.category = 'all';
  state.shipNation='all';state.shipCollabSeries='all';state.gearNation='all';state.gearHull='all';
  state.shipVisibleCount=SHIP_ROSTER_BATCH_SIZE;state.shipRosterScrollY=0;state.gearVisibleCount=EQUIPMENT_ROSTER_BATCH_SIZE;
  state.augmentQuery='';state.augmentScope='all';state.augmentType='all';state.augmentRarity='all';state.augmentVisibleCount=AUGMENT_BATCH_SIZE;
  state.shipSort='rarity';state.shipDescending=true;state.shipRarity='all';state.shipAdvancedOpen=false;state.gearSort='rarity';state.gearDescending=true;state.gearRarity='all';state.gearBroadType='all';state.gearGroup='type';state.gearAdvancedOpen=false;
  state.picker = null;
  state.detail = null;
  state.artViewerOpen=false;state.profileGearId=null;state.profileAugmentId=null;state.profileLoadoutPicker=null;
  const hash = page==='fleet'?fleetHash():'#/'+page;
  if (location.hash !== hash) history.replaceState(null, '', hash);
  render();
  if (schedulePage()) void ensureEvents();
  window.scrollTo({ top: 0, behavior: 'instant' });
}
function selectedMode() { return MODES.find(mode => mode.id === state.modeId); }
function currentPlan() { return state.plans.workspaces[state.modeId]; }
function countSlots(plan) { return Object.values(plan.fleets).reduce((sum, slots) => sum + Object.keys(slots).length, 0); }
function tag(label) { return `<span class="chip">${E(label)}</span>`; }
function link(url, label, cls = 'text-link') { return `<a href="${E(url)}" target="_blank" rel="noopener noreferrer" class="${cls}">${E(label)} ↗</a>`; }
function eyebrow(text) { return `<div class="eyebrow">${E(text)}</div>`; }
function sectionHeading(title, kicker, sub, wip=false) {
  return `<div class="page-heading">${eyebrow(kicker)}<h1>${E(title)}${wip?' <span class="page-wip-label">WIP</span>':''}</h1><p>${E(sub)}</p></div>`;
}
function nav() {
  const navElement=$('#side-nav');
  if(navElement.dataset.page===state.page)return;
  navElement.dataset.page=state.page;
  navElement.innerHTML = pages.map(p => `<button type="button" class="nav-item ${p.id === state.page ? 'active' : ''}" data-action="navigate" data-page="${p.id}" title="${E(p.label)}" aria-label="${E(p.label)}${p.wip?' · WIP':''}" ${p.id === state.page ? 'aria-current="page"' : ''}><span class="nav-icon" aria-hidden="true">${p.icon}</span><span class="nav-name">${p.label}</span>${p.wip?'<small class="nav-wip-label">WIP</small>':''}</button>`).join('');
  const topic = {island:'Island_Planner',progression:'Research',events:'Events',ships:'List_of_Ships',equipment:'Equipment',augments:'Augmentation',fleet:'Combat',modes:'Combat'}[state.page] || 'Azur_Lane_Wiki';
  const guide = $('#wiki-guide');
  guide.href = 'https://azurlane.koumakan.jp/wiki/' + topic;
  guide.title = 'Open the Azur Lane Wiki · ' + topic.replaceAll('_',' ');
  guide.setAttribute('aria-label', guide.title);
  $('#page-name').textContent = pages.find(p => p.id === state.page)?.label || 'Overview';
}
function warning() {
  const status = state.sync.status;
  // Do not interrupt ordinary browsing with successful source/asset notices.
  if (status !== 'partial' && status !== 'failed') return '';
  const summary = status === 'partial'
    ? 'Some catalog data could not load. You can still browse the records we have.'
    : 'The live catalog could not load. Showing the built-in records for now.';
  return `<div class="info-banner source-availability-warning" role="status"><span class="info-dot">!</span><div><strong>Limited catalog data.</strong> ${E(summary)} <button class="inline-action" data-action="sync-data">Retry</button></div></div>`;
}
function sourceDisclosure() {
  const status = state.sync.status;
  const descriptions = {
    ready: 'Community catalogs are loaded.',
    partial: 'Some records could not load. The built-in catalog and available sources still work.',
    failed: 'Live sources could not load. You can still use the built-in catalog.',
    loading: 'Loading live data. You can browse the built-in catalog while you wait.'
  };
  const checked = state.sync.shipVersion
    ? `<p>Ship snapshot: ${E(new Date(state.sync.shipVersion).toLocaleDateString())}.</p>` : '';
  return `<section class="source-technical"><h2>Data coverage and limitations</h2>
    <p>${E(descriptions[status] || descriptions.loading)} Current source response: ${state.sync.ships.toLocaleString()} ship entries, ${state.sync.equipment.toLocaleString()} equipment entries.</p>
    ${checked}
    <p>Original game-client artwork is linked from independent fan repositories, not hosted by Yostar or Manjuu. Last image audit: ${assetCoverage.availableShipThumbnails}/${assetCoverage.indexedShipsAtAudit} ship thumbnails and ${assetCoverage.availableEquipmentIcons} equipment icons. Some images may be unavailable.</p>
    <p>Game artwork belongs to its respective rights holders. Our catalogs use community data and are not publisher-endorsed. Hull filters help narrow down gear, but individual ships and slots can have exceptions. Rankings are early advice for specific matchups. Fleet suggestions match reviewed ship roles; they do not simulate a full battle. Loadouts show gear that fits, with limited damage and timing comparisons where we have enough data. Complete builds and skill synergy still need work.</p>
    <div class="source-disclosure-links">
      ${link('https://github.com/Avalon1230/avalon-azurlane/blob/main/docs/IMAGE_ASSETS.md','Artwork credits & rights')}
      ${link('https://github.com/Avalon1230/avalon-azurlane/blob/main/docs/CATALOG_FILTERS.md','Catalog coverage & compatibility')}
      ${link('https://github.com/Avalon1230/avalon-azurlane/blob/main/docs/DATA_SOURCES.md','Data source methodology')}
    </div></section>`;
}
function contextPanel() {
  const mode=selectedMode();
  return `<section class="context-panel">${eyebrow('EVALUATION FRAMEWORK')}<h3>${E(mode.name)} decision criteria</h3><p>These factors define what a future mode-specific assessment must measure. No score is assigned until game data and tests support one.</p><div class="tag-row">${contextCriteria(mode.id).map(tag).join('')}</div></section>`;
}

function modeCard(mode) {
  return `<button class="mode-card" type="button" data-action="open-mode" data-mode="${mode.id}">
    <div class="mode-top"><span class="mode-icon">${mode.icon}</span><span class="mini-arrow">↗</span></div>
    ${eyebrow(mode.eyebrow)}<h3>${E(mode.name)}</h3><p>${E(mode.summary)}</p>
    <div class="mode-tags">${mode.metrics.map(tag).join('')}</div>
  </button>`;
}
function renderModes() {
  return `${sectionHeading('Every theater. One command center.', 'MODE REGISTRY / 08', 'Every mode has different mechanics and fleet constraints. Build and evaluate them separately.')}
  <div class="mode-grid all-modes">${MODES.map(modeCard).join('')}</div>`;
}
function searchBar(placeholder, extra = '') {
  return `<div class="filter-bar"><label class="search-wrap"><span aria-hidden="true">⌕</span><input id="catalog-search" type="search" value="${E(state.query)}" placeholder="${E(placeholder)}" autocomplete="off" aria-label="Search catalog" /></label>${extra}</div>`;
}
function inventoryCatalog(kind,records,renderCard){
  const snapshot=accountSnapshot(), filter=state.inventoryFilter;
  return {
    records:inventoryRows(kind,records,filter,identities,snapshot),
    facetRows:records,
    inventoryActive:filter!=='all'&&!snapshot.error,
    renderCard:item=>{
      const card=renderCard(item,{badge:inventoryBadge(kind,item,identities,snapshot),local:filter!=='all'});
      const id=kind==='ships'&&!snapshot.error&&accountShipId(item);
      if(!id)return card;
      const owned=snapshot.data.ships[id]?.copies.length;
      return '<div class="roster-inventory">'+card+'<button id="edit-ships-'+id+'" class="reg-edit" data-action="account-edit" data-kind="ships" data-id="'+id+
        '" data-quick="true" aria-label="Inventory for '+E(item.name)+'">'+(owned?'Edit copies':'+ Own')+'</button></div>';
    }
  };
}
function renderShips() {
  return `${sectionHeading('Ship Index', 'SHIP REGISTRY', 'Browse ships by faction, or search the entire roster.')}${warning()}
  ${inventoryFilter(state.inventoryFilter,accountSnapshot().error,true)}
  ${renderCatalogIndex({kind:'ships',...inventoryCatalog('ships',SHIPS,renderShipRosterTile),query:state.query,nation:state.shipNation,collabSeries:state.shipCollabSeries,hull:state.hull,shipLimit:state.shipVisibleCount,sourceStatus:state.sync.status,sort:state.shipSort,descending:state.shipDescending,rarity:state.shipRarity,shipAdvancedOpen:state.shipAdvancedOpen,research:state.shipResearch,researchSeries:state.shipResearchSeries})}`;
}
function renderAugments() {
  return sectionHeading('Augment Modules','SPECIAL EQUIPMENT','Search by ship or module. Choose Collection exclusives to see matches for your ships.')+
    renderAugmentIndex({records:AUGMENT_CATALOG,scope:state.augmentScope,snapshot:accountSnapshot(),ships:identities.ships,query:state.augmentQuery,type:state.augmentType,rarity:state.augmentRarity,limit:state.augmentVisibleCount});
}
let forgeTarget='', forgeOpen=false;
function renderEquipment() {
  return `${sectionHeading('Equipment', 'EQUIPMENT INDEX', 'Browse equipment, trace crafting recipes and inspect enhancement levels.')}${warning()}
  ${renderGearLabPicker(forgeTarget,forgeOpen,accountSnapshot())}
  ${renderDepot()}
  ${inventoryFilter(state.inventoryFilter,accountSnapshot().error)}
  ${renderCatalogIndex({kind:'equipment',...inventoryCatalog('equipment',EQUIPMENT,renderEquipmentRosterTile),query:state.query,nation:state.gearNation,hull:state.gearHull,category:state.category,equipmentLimit:state.gearVisibleCount,rarity:state.gearRarity,sort:state.gearSort,descending:state.gearDescending,broadType:state.gearBroadType,equipmentGroup:state.gearGroup,equipmentAdvancedOpen:state.gearAdvancedOpen,sourceStatus:state.sync.status})}`;
}
function evidenceLine(record) {
  if(record?.source==='avalon-verified'&&record.sourceId==='91420')return link(record.sourceUrl,'EN client 9.4.85 · equipment 91420');
  if(record?.source === 'lycoris') return `<p><strong>Source:</strong> Lycoris-AzurAPI ship-list.json (independent community snapshot).</p>${link('https://github.com/iujab/Lycoris-AzurAPI/blob/main/data/ship-list.json','Inspect source data')}`;
  if(record?.source === 'fernando') return `<p><strong>Source:</strong> Fernando2603/AzurLane equipment.json (community game-data extraction).</p>${link('https://github.com/Fernando2603/AzurLane/blob/main/equipment.json','Inspect source data')}`;
  return `<p><strong>Source:</strong> Editorial placeholder (not validated).</p>${link('https://github.com/Avalon1230/avalon-azurlane/blob/main/docs/DATA_SOURCES.md','Source methodology')}`;
}
function refreshEquipmentDetail() {
  if(state.detail?.kind!=='equipment'&&!state.profileGearId)return;
  const panel=document.querySelector('.detail-panel .equipment-acquisition-panel');
  const id=state.profileGearId||state.detail?.id;
  const sourceId=state.detail?.sourceId||String(id||'').replace(/^fer-/,'');
  const item=EQUIPMENT.find(e=>e.id===id||String(e.sourceId)===sourceId);
  const record=item||pinnedEquipment(sourceId);
  if(panel&&record)panel.outerHTML=renderEquipmentAcquisition(record,state.equipmentAcquisition);
}
async function ensureEquipmentAcquisition() {
  if(state.equipmentAcquisition.status==='ready'||state.equipmentAcquisition.status==='loading')return;
  state.equipmentAcquisition={status:'loading',index:null,error:''};
  refreshEquipmentDetail();
  try {
    const index=await loadEquipmentDrops();
    state.equipmentAcquisition={status:'ready',index,error:''};
  }catch(err){
    state.equipmentAcquisition={status:'error',index:null,error:String(err?.message||'Source unavailable')};
  }
  refreshEquipmentDetail();
}
function renderDetails(gearId=null) {
  const d=gearId?{kind:'equipment',id:gearId}:state.detail;
  if(d?.kind==='equipment-family')
    return renderEquipmentFamilyDetails(equipmentFamilyMembers(inventoryRows('equipment',EQUIPMENT,state.inventoryFilter,identities,accountSnapshot()),d.id),state.inventoryFilter!=='all');
  const item=d.kind==='ship'?SHIP_MAP.get(d.id):EQUIPMENT.find(x=>x.id===d.id||d.sourceId&&String(x.sourceId)===d.sourceId);
  const pinnedId=d.sourceId || String(d.id||'').replace(/^fer-/,'');
  const record=d.kind==='equipment'&&!item&&pinnedEquipment(pinnedId);
  if(record){
    const details=FORGE_GEAR[pinnedId]?accountPanel('equipment',record,identities,accountSnapshot())+renderForgeDossier(record,accountSnapshot()):
      '<p>Acquisition reference · ID '+E(pinnedId)+'. Full stats require the equipment catalog.</p>';
    return '<div class="picker-backdrop detail-backdrop" data-action="close-detail"><aside class="picker-panel detail-panel" role="dialog" aria-modal="true" aria-label="Inspect equipment"><div class="picker-head"><h2>'+E(record.name)+'</h2><button type="button" class="icon-btn" data-action="close-detail" aria-label="Close detail">×</button></div><div class="detail-scroll">'+details+renderEquipmentAcquisition(record,state.equipmentAcquisition)+'</div></aside></div>';
  }
  if (!item) return `<div class="picker-backdrop detail-backdrop" data-action="close-detail"><aside class="picker-panel detail-panel" role="dialog" aria-modal="true" aria-label="Equipment record"><div class="picker-head"><h2>Equipment record unavailable · ${E(pinnedId)}</h2><button class="icon-btn" data-action="close-detail" aria-label="Close detail">✕</button></div><p>${state.sync.status==='loading'?'Loading the equipment catalog…':'This equipment is not available in the current catalog. Check Account Intelligence for any saved record.'}</p></aside></div>`;
  const ship=d.kind==='ship';
  const rows=ship?[
    ['Nation / browse group',shipBrowseDisplayNation(item)],['Hull',item.sourceHull||item.hull],['Hull code',item.hull],['Rarity',item.rarity||'Unverified'],['Role hints',(item.tags||[]).join(', ')||'Not yet evaluated'],['Record ID',item.sourceId||'Editorial']
  ]:[
    ['Nation of origin',nationForEquipment(item)],['Category',item.category],['Hull compatibility to check',possibleEquipmentHulls(item).join(', ')||'Not verified'],['Rarity',item.rarity||'Unverified'],['Highest enhancement reported',item.enhancement||'Not loaded'],['Source ID',item.sourceId||'Editorial']
  ];
  const statRows=!ship?Object.entries(item.stats||{}).map(([k,v])=>[k.replaceAll('_',' ').toUpperCase(),String(v)]):[];
  return `<div class="picker-backdrop detail-backdrop" data-action="close-detail"><aside class="picker-panel detail-panel" role="dialog" aria-modal="true" aria-label="Inspect ${ship?'ship':'equipment'}"><div class="picker-head"><div>${eyebrow(ship?'SHIP INTELLIGENCE':'EQUIPMENT INTELLIGENCE')}<h2>${E(item.name)}</h2></div><button class="icon-btn" data-action="close-detail" aria-label="Close detail">✕</button></div>
  <div class="detail-scroll"><div class="profile-art">${imageMarkup(item,ship?'ship':'equipment','asset-profile')}</div>
  ${ship?'':accountPanel('equipment',item,identities,accountSnapshot())+renderForgeDossier(item,accountSnapshot())+renderEquipmentAcquisition(item,state.equipmentAcquisition)}
  <div class="profile-table">${[...rows,...statRows].map(([k,v])=>`<div><span>${E(k)}</span><strong>${E(v)}</strong></div>`).join('')}</div>
  <details class="method-disclosure"><summary>Research criteria</summary><section class="context-panel">${eyebrow('MODE-SPECIFIC RESEARCH')}<h3>${E(selectedMode().name)} · assessment pending</h3><p>Additional data needed to analyze performance in this game mode:</p><div class="tag-row">${contextCriteria(state.modeId).map(tag).join('')}</div></section></details>
  <section class="evidence-box"><h3>Evidence trail</h3>${evidenceLine(item)}<p>${link(wikiLookupUrl(item.name),'Search Azur Lane fan wiki')}</p></section></div>
  <div class="picker-footer"><button type="button" class="ghost-btn" data-action="close-detail">Close</button></div></aside></div>`;
}
function modeSelect() {
  return `<label class="mode-selector">THEATER <select id="mode-select">${MODES.map(mode => `<option value="${mode.id}" ${mode.id===state.modeId?'selected':''}>${E(mode.name)}</option>`).join('')}</select></label>`;
}
function setCheckedShips(ids){
  if(ids.size>checkedShipLimit){
    notify('The checked list is limited to 1,000 ships. Clear some checks before adding more.');
  }else{
    state.suggestOptions.ownedIds=[...ids];
    state.suggestPreview=null;
    saveSuggestOptions();
  }
  render();
}
function invalidateAccountPreview(){
  if(!state.suggestConfirmed||!state.suggestPreview)return;
  state.suggestPreview=null;
  if(state.page==='fleet')notify('Account records changed. Generate a new preview.');
}
function suggestionInputs(account=undefined){
  const {modeId,suggestOptions:options}=state;
  const workspace=currentPlan();
  const scenario=(SCENARIOS[modeId].find(item=>item.id===options.scenario)??SCENARIOS[modeId][0]).id;
  const snapshot=state.suggestConfirmed?(account??accountSnapshot()):null;
  const confirmed=snapshot?confirmedRoster(SHIPS,workspace,snapshot,accountShipId):null;
  const {ownedOnly,ownedIds}=options;
  // Re-read on Apply even before a storage event arrives. The raw value also
  // catches resets and simultaneous writes that re-used a revision number.
  const signature=JSON.stringify([modeId,scenario,workspace,SHIPS.map(s=>[s.id,s.sourceId,s.hull,s.ambiguous]),
    confirmed?[snapshot.data?.revision,snapshot.raw,confirmed.ids]:[ownedOnly,ownedIds]]);
  return {input:{modeId,scenario,workspace,ships:SHIPS,ownedOnly,ownedIds,confirmed},signature};
}
async function applySuggestion(){
  const preview=state.suggestPreview;
  function commit(){
    // While a writer held the account lock, this preview may have been
    // invalidated or replaced. Never apply a different preview by accident.
    if(!preview||state.page!=='fleet'||preview!==state.suggestPreview)return;
    const {input,signature}=suggestionInputs();
    if(input.confirmed?.unavailable||signature!==preview.baseSignature){
      state.suggestPreview=null;
      render();
      $('[data-action="suggest-generate"]')?.focus();
      return notify('Suggestion is stale. Generate it again.');
    }
    commitPlan(preview.plan,'Suggested additions applied.');
    $('[data-action="suggest-generate"]')?.focus({preventScroll:true});
  }
  try {
    if(state.suggestConfirmed&&navigator.locks?.request){
      await navigator.locks.request(ACCOUNT_KEY,{mode:'shared'},()=>withPlanLock(commit));
    }else await withPlanLock(commit);
  }catch{
    notify('Could not verify this suggestion. Please try again.');
  }
}
function renderFleet() {
  const mode = selectedMode(), plan = currentPlan(), dock = accountSnapshot();
  const issues = assignmentIssues(plan);
  const blocked = issues.some(row=>row.blocksSuggestions);
  const identityConflict = issues.some(row=>row.identityConflict);
  const checking = state.sync.status==='loading';
  return `${sectionHeading('Fleet Lab', 'TACTICAL PLANNING', 'Build or suggest a formation, then check shared gear, defensive coverage and firing windows in TACTICIAN.')}
  <div class="fleet-toolbar">${modeSelect()}<div class="fleet-controls"><span class="assignment-count">${countAssigned(plan)} / ${countSlots(plan)} assigned</span><button type="button" class="outline-btn compact" data-action="export-plan">Export JSON ↓</button><button type="button" class="ghost-btn danger" data-action="reset-plan">Clear plan</button></div></div>
  ${state.plans.warning ? `<div class="source-alert" role="alert">${E(state.plans.warning)}</div>` : ''}
  ${issues.length ? `<div class="source-alert plan-issues" role="status">
    <strong>${issues.length} reserved ${issues.length===1?'slot needs':'slots need'} review</strong>
    ${identityConflict?`<p>Multiple catalog records share a ship ID. Export keeps the saved ID. Suggestions skip that ship and reserve its slot until a single record returns.
      <button type="button" class="inline-action" id="retry-fleet-catalog" data-action="sync-data" aria-disabled="${checking}">${checking?'Checking catalog…':'Retry catalog'}</button></p>`:''}
    <p>${issues.some(row=>!row.conflict)?'Unresolved ships will reappear when their catalog records return. ':''}${blocked?'Fix duplicate or incompatible assignments before suggesting ships. ':''}Select a slot to replace or remove its assignment.</p>
    ${issues.map(row=>`<p>${E(FLEET_BLUEPRINTS[row.fleet].name)} · ${E(row.slot)} · ${E(row.label)} · ${E(row.id)}</p>`).join('')}
  </div>` : ''}
  <div class="mode-description"><span class="mode-icon">${mode.icon}</span><div><strong>${E(mode.name)}</strong><p>${E(mode.summary)}</p></div></div>
  <details class="method-disclosure"><summary>View scenario criteria</summary>${contextPanel()}</details>${renderSuggestedFleet({mode,ships:SHIPS,workspace:plan,options:state.suggestOptions,preview:state.suggestPreview,confirmed:state.suggestConfirmed?confirmedRoster(SHIPS,plan,accountSnapshot(),accountShipId):null,sourceStatus:state.sync.status})}${gearPanel(mode.id==='campaign'?state.suggestOptions.scenario:null)}<div class="fleet-grid">${mode.fleetTypes.map(id => fleetCard(id, plan, issues, dock)).join('')}</div>
  ${state.picker ? renderPicker(dock) : ''}`;
}
function fleetCard(id, plan, issues, dock) {
  const fleet = FLEET_BLUEPRINTS[id];
  const slots = slotsForFleet(id);
  const used = Object.values(plan.fleets[id]).filter(Boolean).length;
  return `<section class="fleet-card"><div class="fleet-card-head"><div>${eyebrow(fleet.type.toUpperCase() + ' FORMATION')}<h3>${E(fleet.name)}</h3><p>${E(fleet.detail)}</p></div><span class="fleet-count">${used}/${slots.length}</span></div><div class="slot-grid ${fleet.type === 'surface'?'surface-slots':''}">${slots.map(slot => {
    const issue = issues.find(row=>row.fleet===id && row.slot===slot.id);
    if (issue) return `<button type="button" class="fleet-slot filled reserved" data-action="choose-slot" data-fleet="${id}" data-slot="${slot.id}"><small>${E(slot.label)}</small><strong>${E(issue.id)}</strong><span>${E(issue.label)}</span></button>`;
    const assigned = SHIP_MAP.get(plan.fleets[id][slot.id]);
    return `<button type="button" class="fleet-slot ${assigned?'filled':''}" data-action="choose-slot" data-fleet="${id}" data-slot="${slot.id}"><small>${E(slot.label)}</small>${assigned?imageMarkup(assigned,'ship','asset-fleet'):''}<strong>${assigned?E(assigned.name):'+ Assign ship'}</strong><span>${assigned?E(assigned.hull)+' · '+E(dockRecord(assigned,dock,accountShipId).label):E(slot.kind)}</span></button>`;
  }).join('')}</div></section>`;
}
function renderPicker(snapshot) {
  const {fleetId,slotId} = state.picker;
  const slot = slotsForFleet(fleetId).find(s => s.id === slotId);
  const assigned = currentPlan().fleets[fleetId][slotId];
  const issue = assignmentIssues(currentPlan()).find(row=>row.fleet===fleetId && row.slot===slotId);
  const assignedElsewhere = new Set(Object.values(currentPlan().fleets).flatMap(fleet => Object.values(fleet).filter(Boolean)));
  const {ownedOnly,availableOnly,limit}=state.picker;
  const {rows,total}=pickerChoices([...SHIP_MAP.values()],{
    kind:slot.kind,query:state.pickerQuery,ownedOnly,availableOnly,assigned,
    inUse:assignedElsewhere,snapshot,resolve:accountShipId,limit
  });
  return `<div class="picker-backdrop" data-action="close-picker"><aside class="picker-panel" role="dialog" aria-modal="true" aria-label="Choose ship"><div class="picker-head"><div>${eyebrow(FLEET_BLUEPRINTS[fleetId].name)}<h2>${E(slot.label)}</h2></div><button class="icon-btn" data-action="close-picker" aria-label="Close selection">✕</button></div>
  ${issue?`<div class="plan-issues" role="status">${E(issue.label)} · ${E(issue.id)}. Select a replacement or remove the assignment.</div>`:''}
  <label class="search-wrap"><span>⌕</span><input id="picker-search" type="search" placeholder="Find a compatible ship" value="${E(state.pickerQuery)}" aria-label="Search compatible ships" /></label>
  <div class="fleet-picker-tools">
    <label><input id="picker-owned" type="checkbox" ${ownedOnly?'checked':''} ${snapshot.error&&!ownedOnly?'disabled':''}> Acquired only</label>
    <label><input id="picker-free" type="checkbox" ${availableOnly?'checked':''}> Hide in use</label>
    <span role="status">${snapshot.error?'Dock unavailable · ':''}${rows.length} of ${total}</span>
  </div>
  <div class="picker-list">${rows.map(({ship,taken,dock}) => {
    return `<button type="button" class="picker-option" data-action="place-ship" data-ship="${ship.id}" ${taken?'disabled title="Already assigned"':''}>${imageMarkup(ship,'ship','asset-picker')}<span class="ship-badge small">${E(ship.hull)}</span><span class="picker-name">${E(ship.name)}<small>${E([dock.label,...ship.tags].join(' · '))}</small></span><span>${taken?'In use':ship.id === assigned?'Selected':'+'}</span></button>`;
  }).join('') || '<div class="empty">'+(ownedOnly?'No acquired ships match. Check Collection or clear the filter.':'No compatible ships match. Try another search or filter.')+'</div>'}
  ${rows.length<total?'<button type="button" class="outline-btn" data-action="picker-more">Show more ships</button>':''}</div>
  <div class="picker-footer"><button type="button" class="outline-btn compact" data-action="clear-slot" ${assigned?'':'disabled'}>Remove assignment</button><button type="button" class="ghost-btn" data-action="close-picker">Close</button></div></aside></div>`;
}
function renderSources() {
  return `${sectionHeading('Where the advice comes from', 'SOURCES & METHODOLOGY', 'See where our data and advice come from, what we have checked, and what still needs work.')}
  <section class="method-card source-wiki"><h2>Explore the Azur Lane Wiki</h2><p>Community guides and tables extend the coverage here. Check your server’s notices for dates and availability.</p><div class="source-disclosure-links">${wikiTopics.map(([topic,,label])=>link("https://azurlane.koumakan.jp/wiki/"+topic,label)).join("")}</div></section>
  ${sourceDisclosure()}
  <div class="source-grid">${SOURCES.map(source => `<article class="source-card">${eyebrow(source.type)}<h3>${E(source.name)}</h3><p>${E(source.note)}</p>${link(source.url,'Open source')}</article>`).join('')}</div>
  <div class="method-card"><h2>Three different things. Never one misleading tier.</h2><div class="method-grid"><div><span class="method-num">01</span><h3>Game facts</h3><p>Observed or sourced mechanics with version, link, validation status, and licensing notes.</p></div><div><span class="method-num">02</span><h3>Community evidence</h3><p>Tests, guides and discussion with attribution, limitations, and scenario context.</p></div><div><span class="method-num">03</span><h3>AVALON analysis</h3><p>Independent calculations and judgment, labeled as inference with assumptions and uncertainty.</p></div></div><p class="doc-link">${link('https://github.com/Avalon1230/avalon-azurlane/blob/main/docs/SOURCES.md','Read the complete provenance policy')}</p></div>`;
}

function renderUpdates() {
  return sectionHeading('What’s new', 'AVALON / UPDATES', 'Choose a feature to try it with your own collection.') +
    playerUpdates(BUILD, pages, E);
}

const wikiArtCache=new Map();
const wikiFactsCache=new Map(LIVE_SHIPS.map(s=>[s.sourceId,liveShip(s.sourceId).wiki]));
function loadWikiFactsForCurrentShip() {
  const sourceId=String(state.detail?.sourceId||'');
  const record=detailedShipRecord(state.shipDetails.data,sourceId);
  if(!record?.wikiUrl || wikiFactsCache.has(sourceId))return;
  wikiFactsCache.set(sourceId,null);
  void loadWikiShipFacts(record.wikiUrl,sourceId).then(facts=>{
    wikiFactsCache.set(sourceId,facts||null);
    if(facts && state.page==='ships' && state.detail?.sourceId===sourceId && !state.artViewerOpen)render();
  }).catch(()=>wikiFactsCache.set(sourceId,null));
}

function loadWikiArtForCurrentShip() {
  const sourceId=String(state.detail?.sourceId||'');
  const record=detailedShipRecord(state.shipDetails.data,sourceId);
  if(!record?.wikiUrl || wikiArtCache.has(sourceId))return;
  wikiArtCache.set(sourceId,null); // request in flight; do not repeat
  void loadWikiDefaultArtwork(record.wikiUrl).then(url=>{
    wikiArtCache.set(sourceId,url||null);
    if(url && state.page==='ships' && state.detail?.sourceId===sourceId &&
       !state.artViewerOpen)render();
  }).catch(()=>wikiArtCache.set(sourceId,null));
}
async function loadShipProfileData() {
  if(state.shipDetails.status==='loading')return;
  if(state.shipDetails.status==='ready'){
    loadWikiArtForCurrentShip();
    loadWikiFactsForCurrentShip();
    return;
  }
  state.shipDetails={status:'loading',data:null,artwork:null,error:''};
  render();
  const [ships,paintings]=await Promise.allSettled([loadDetailedShips(),loadArtworkCatalog()]);
  if(ships.status==='fulfilled'){
    state.shipDetails={
      status:'ready',
      data:ships.value,
      artwork:paintings.status==='fulfilled'?paintings.value:null,
      error:paintings.status==='rejected'?'Artwork manifest unavailable; ship data remains loaded.':''
    };
  }else{
    state.shipDetails={status:'failed',data:null,artwork:paintings.status==='fulfilled'?paintings.value:null,error:ships.reason?.message||'Unreachable'};
  }
  if(state.page==='ships' && state.detail?.kind==='ship'){
    render();
    if(ships.status==='fulfilled'){
      loadWikiArtForCurrentShip();
      loadWikiFactsForCurrentShip();
    }
  }
}

function openShipProfile(shipId) {
  const item = SHIP_MAP.get(shipId);
  if (!item) return;
  state.shipRosterScrollY=window.scrollY;
  state.page='ships';
  state.detail={kind:'ship',id:item.id,sourceId:String(item.sourceId||'')};
  state.profileSkin=0;state.profileSkinId=null;state.artVariant='default';state.profileLevel='level120';state.artViewerOpen=false;
  state.profileLoadoutMode='general';state.profileGearId=null;state.profileAugmentId=null;state.profileLoadoutPicker=null;state.profileLoadoutPickerQuery='';state.profileLoadoutVisibleCount=50;
  if (state.detail.sourceId) history.pushState(null,'','#/ships/'+encodeURIComponent(state.detail.sourceId));
  render();
  window.scrollTo({top:0,behavior:'instant'});
  void loadShipProfileData();
}
function closeShipProfile() {
  researchOpen=false;
  state.artViewerOpen=false;state.profileGearId=null;state.profileLoadoutPicker=null;state.profileLoadoutPickerQuery='';state.profileLoadoutVisibleCount=50;
  state.detail=null;
  history.pushState(null,'','#/ships');
  render();
  window.scrollTo({top:state.shipRosterScrollY,behavior:'instant'});
}
let shipScrollObserver=null;
function loadMoreShips() {
  if(state.page!=='ships'||state.detail||!document.querySelector('[data-ship-scroll-sentinel]'))return;
  state.shipVisibleCount+=SHIP_ROSTER_BATCH_SIZE;
  render();
}
function observeShipRosterScroll() {
  shipScrollObserver?.disconnect();
  shipScrollObserver=null;
  if(state.page!=='ships'||state.detail||typeof IntersectionObserver==='undefined')return;
  const sentinel=document.querySelector('[data-ship-scroll-sentinel]');
  if(!sentinel)return;
  shipScrollObserver=new IntersectionObserver(entries=>{
    if(!entries.some(entry=>entry.isIntersecting))return;
    shipScrollObserver?.disconnect();
    shipScrollObserver=null;
    loadMoreShips();
  },{rootMargin:'400px 0px'});
  shipScrollObserver.observe(sentinel);
}
let equipmentScrollObserver=null;
function loadMoreEquipment() {
  if(state.page!=='equipment'||state.detail||!document.querySelector('[data-equipment-scroll-sentinel]'))return;
  state.gearVisibleCount+=EQUIPMENT_ROSTER_BATCH_SIZE;
  render();
}
function observeEquipmentRosterScroll() {
  equipmentScrollObserver?.disconnect();
  equipmentScrollObserver=null;
  if(state.page!=='equipment'||state.detail||typeof IntersectionObserver==='undefined')return;
  const sentinel=document.querySelector('[data-equipment-scroll-sentinel]');
  if(!sentinel)return;
  equipmentScrollObserver=new IntersectionObserver(entries=>{
    if(!entries.some(entry=>entry.isIntersecting))return;
    equipmentScrollObserver?.disconnect();
    equipmentScrollObserver=null;
    loadMoreEquipment();
  },{rootMargin:'400px 0px'});
  equipmentScrollObserver.observe(sentinel);
}
function resetEquipmentBatch() {
  state.gearVisibleCount=EQUIPMENT_ROSTER_BATCH_SIZE;
}
// Any application render replaces the planner DOM. Keep a private, detached
// result and compare the bytes even before another tab's storage event arrives.
let gearView=null;
function invalidateGear(message){
  gearView=null;
  const output=document.getElementById('gear-results');
  if(output)output.textContent=message;
}
function timingInputs(){
  if(!document.getElementById('clock-panel'))return null;
  const model=$('#clock-branch').value;
  return {scenario:state.suggestOptions.scenario,from:$('#clock-from').valueAsNumber,
    queued:model!=='reference',feedback:model==='success',account:$('#clock-account').value==='yes',
    duration:$('#clock-end').valueAsNumber,reload:$('#clock-rld').valueAsNumber,sg:$('#clock-sg').value==='yes'};
}
document.addEventListener('input',event=>{
  if(!event.target.closest('#clock-panel'))return;
  invalidateGear('Timing changed. Run the plan again.');
  const options=timingInputs(),example=$('#clock-example');
  example.innerHTML=referenceView(options);
  const invalid=!example.querySelector('.clock-chart');
  for(const field of document.querySelectorAll('#clock-panel input')){
    const range=field.id!=='clock-rld'&&options.from>=options.duration;
    field.setAttribute('aria-invalid',String(invalid&&(range||!Number.isFinite(field.valueAsNumber)||field.validity.rangeOverflow||field.validity.rangeUnderflow)));
    field.setAttribute('aria-describedby',invalid?'clock-error':'clock-help');
  }
  if(invalid)example.firstElementChild.id='clock-error';
  $('#clock-status').textContent=invalid?'':event.target.id==='clock-account'?
    'Run reported gear again to use these settings. The sample uses reference RLD.':
    example.querySelector('.clock-change')?.textContent||'Sample timing updated.';
});
function gearStamp(){
  return JSON.stringify([readPlanStorage(),localStorage.getItem(suggestStorageKey),
    localStorage.getItem(loadoutStorageKey),localStorage.getItem(ACCOUNT_KEY),
    currentPlan(),state.suggestOptions,state.suggestConfirmed,state.suggestPreview?.plan,
    document.getElementById('gear-armor')?.value,timingInputs()]);
}
function currentGear(){
  if(!gearView)return false;
  try{if(gearView.stamp===gearStamp())return true;}catch{ /* storage changed or unavailable */ }
  invalidateGear('Inputs changed. Run the plan again.');
  return false;
}
function downloadPlan(documentData,name){
  const blob=new Blob([JSON.stringify(documentData,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
}
window.addEventListener('pageshow',currentGear);
window.addEventListener('focus',currentGear);
document.addEventListener('visibilitychange',currentGear);
function render() {
  gearView=null;
  // Feed refreshes should leave the current disclosure and keyboard position intact.
  // A refresh can run before the browser dispatches the queued toggle event.
  const directory=document.getElementById('forge-directory');
  if(directory)forgeOpen=directory.open;
  const forgeFocus=state.page==='equipment'&&!state.detail&&directory?.contains(document.activeElement)
    ? ['#forge-directory > summary','#forge-target'].find(selector=>document.activeElement.matches(selector)):null;
  const dossier=state.page==='fleet'?document.querySelector('[data-encounter]'):null;
  const focused=dossier?.contains(document.activeElement)?document.activeElement:null;
  const control=state.page==='fleet'&&document.activeElement?.matches('#suggest-scenario,#mode-select,#suggest-confirmed,#suggest-owned-only,#retry-fleet-catalog')?document.activeElement.id:null;
  const researchDialogState=captureResearchDialog(document);
  if(state.page!=='ships'||state.detail?.kind!=='ship')researchOpen=false;
  nav();
  document.body.classList.toggle('ship-art-viewing', state.artViewerOpen && state.page==='ships' && state.detail?.kind==='ship');
  const views = { island:islandView, progression:()=>progression(accountSnapshot()), account:()=>renderAccount(accountSnapshot(),identities,registration), overview:()=>renderBridge(eventState,researchSaved), modes:renderModes, events:()=>eventState.eventId?renderEventDetail(eventState):renderEvents(eventState), ships:renderShips, equipment:renderEquipment, augments:renderAugments, fleet:renderFleet, sources:renderSources, updates:renderUpdates,
    tiers: () => renderTierView({ boardId: state.tierBoard, boards: state.tierBoards, ships: SHIPS, equipment: EQUIPMENT, query: state.tierQuery, filter: state.tierFilter, sourceStatus: state.sync.status,
      inventory: state.tierInventory, identities, snapshot: accountSnapshot() }) };
  if (state.page === 'ships' && state.detail?.kind === 'ship') {
    const ship=SHIP_MAP.get(state.detail.id) || SHIPS.find(x=>String(x.sourceId||'')===state.detail.sourceId);
    const data=detailedShipRecord(state.shipDetails.data,state.detail.sourceId || ship?.sourceId);
    const recordId=String(state.detail.sourceId || ship?.sourceId || '');
    const wikiPainting=wikiArtCache.get(recordId);
    const artworkSkins=mergeArtworkSkins(recordId,artworkSkinsForShip(state.shipDetails.artwork,recordId),liveShip(recordId)?.artwork,reviewedEventArtwork[recordId])
      .map(skin=>skin.id===recordId+'0' && wikiPainting
        ? {...skin,images:{...skin.images,wiki:wikiPainting}}:skin);
    const selectedSkin=artworkSkins.findIndex(s=>s.id===state.profileSkinId);
    if(selectedSkin>=0)state.profileSkin=selectedSkin;
    const loadoutModel=data?currentShipLoadoutModel(ship,data,recordId):null;
    const snapshot=accountSnapshot();
    const collapsed=[...document.querySelectorAll('.ship-profile-side>details:not([open])')].map(el=>el.id);
    $('#app-content').innerHTML=renderShipProfile({
      inventory:accountPanel('ships',ship||{sourceId:recordId},identities,snapshot),
      ship, data, status:state.shipDetails.status, error:state.shipDetails.error,
      level:state.profileLevel,skinIndex:state.profileSkin,artVariant:state.artVariant,viewerOpen:state.artViewerOpen,artworkSkins,
      wikiFacts:wikiFactsCache.get(recordId)||null,loadoutModel,researchState:researchSaved[recordId]||{},researchView:researchViews[recordId]||{}
    })+(researchOpen?renderResearchModal(recordId,researchSaved[recordId],Date.now(),researchSaveError):'')+(state.profileGearId?renderDetails(state.profileGearId):'')+
      (loadoutModel&&state.profileLoadoutPicker!==null
        ?renderLoadoutAlternatives(loadoutModel,state.profileLoadoutPicker,{report:item=>gearReport(item,identities,snapshot),query:state.profileLoadoutPickerQuery,limit:state.profileLoadoutVisibleCount,combatContext:(combatContext=combatScenario.select(loadoutModel.sourceId,state.profileLoadoutPicker,loadoutModel.mode,encounter(state.suggestOptions.scenario,state.modeId)?.id))}):'')+
      (loadoutModel&&state.profileAugmentId
        ?renderAugmentDetails(loadoutModel.slots.flatMap(slot=>slot.candidates)
          .find(item=>item.id===state.profileAugmentId&&item.kind==='augment')):'');
    for(const id of collapsed){
      const panel=document.getElementById(id);
      if(panel)panel.open=false;
    }
  } else {
    $('#app-content').innerHTML = views[state.page]() + (state.detail?.kind==='augment'
      ?renderAugmentDetails(AUGMENT_BY_ID.get(state.detail.id),identities.ships)
      :state.detail?renderDetails():'');
  }
  document.title = `${state.detail?.kind==='ship' ? (detailedShipRecord(state.shipDetails.data,state.detail.sourceId)?.names?.en || SHIP_MAP.get(state.detail.id)?.name || 'Ship Profile') : pages.find(p=>p.id===state.page)?.label} · AVALON Azur Lane Intelligence`;
  const dialog=document.getElementById('research-dialog');
  document.body.classList.toggle('research-viewing',Boolean(dialog));
  if(dialog)restoreResearchDialog(document,researchDialogState);
  if(dossier&&dossier.dataset.encounter===encounter(state.suggestOptions.scenario,state.modeId)?.id){
    document.querySelector('[data-encounter]')?.replaceWith(dossier);
    focused?.focus({preventScroll:true});
  }
  if(forgeFocus)document.querySelector(forgeFocus)?.focus({preventScroll:true});
  if(control)(document.getElementById(control)??$('#mode-select'))?.focus({preventScroll:true});
  observeShipRosterScroll();
  observeEquipmentRosterScroll();
  if(state.page==='events'&&eventState.eventId){const title=eventState.catalog?.events.find(e=>e.id===eventState.eventId)?.title;if(title)document.title=title+' · AVALON Events';}
  eventClock.sync();
}
function handleAction(target) {
  const {action,page,mode,ship,equip,fleet,slot,board} = target.dataset;
  if(action==='account-edit'){
    const {kind,id}=target.dataset;
    const base=accountSnapshot();
    const resolve=()=>identities[kind]?.get(id);
    if(base.error||!resolve()){render();notify(base.error||'Catalog entry unavailable.');return;}
    editAccount({trigger:target,kind,id,base,storage:accountStorage,resolve,changed:message=>{
      invalidateAccountPreview();
      const scroll=document.querySelector('.detail-scroll')?.scrollTop;
      render();
      const pane=document.querySelector('.detail-scroll');
      if(pane&&scroll!=null)pane.scrollTop=scroll;
      notify(message);
    }});
    return;
  }
  if(action==='account-export'){
    try{downloadAccount(accountSnapshot());notify('Account backup prepared.');}
    catch(error){notify(error.message);}
    return;
  }
  if(action==='bridge-region'){updateEventFilters({region:target.dataset.region});return;}
  if(action==='events-retry'){void ensureEvents();return;}
  if(action==='reload-build'){location.reload();return;}
  if(action==='event-schedule-toggle'){eventState.scheduleExpanded=!eventState.scheduleExpanded;refreshEventView();return;}
  if(action==='events-filters-toggle'){eventState.filtersExpanded=!eventState.filtersExpanded;refreshEventView();return;}
  if(action==='events-view'){updateEventFilters({view:target.dataset.view});return;}
  if(action==='events-clear'){eventState.filters=normalizeEventFilters();updateEventFilters({});return;}
  if(action==='events-show-all'){
    updateEventFilters({query:'',year:'all',category:'all',status:'all'});
    document.querySelector('[data-action="events-filters-toggle"]')?.focus();
    return;
  }
  if(action==='event-jump'){const section=document.getElementById(target.dataset.section);if(section){section.tabIndex=-1;section.focus({preventScroll:true});}section?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});return;}
  if(action==='event-fleet'){selectTheater('events');go('fleet');return;}
  if(action==='ship-research-toggle'){state.shipResearch=!state.shipResearch;state.shipResearchSeries='all';state.shipVisibleCount=SHIP_ROSTER_BATCH_SIZE;render();return;}
  if(action==='research-open'){if(activeResearch()){researchOpen=true;render();}return;}
  if(action==='research-close'){closeResearch();return;}
  if(action==='research-start'){updateResearch({start:Date.now()});return;}
  if(action==='research-set-start'){const input=document.getElementById('research-start-date');const start=Date.parse(input?.value);if(Number.isSafeInteger(start)&&start>=0)updateResearch({start});else{input?.setCustomValidity('Choose a valid research start.');input?.reportValidity();}return;}
  if(action==='augment-details'){
    const item=AUGMENT_BY_ID.get(target.dataset.augment);
    if(!item||state.page!=='augments')return;
    state.detail={kind:'augment',id:item.id};render();
    document.querySelector('.detail-panel .icon-btn')?.focus();return;
  }
  if(action==='augment-load-more'){
    state.augmentVisibleCount+=AUGMENT_BATCH_SIZE;render();return;
  }
  if(action==='augment-clear-filters'){
    state.augmentQuery='';state.augmentScope='all';state.augmentType='all';state.augmentRarity='all';
    state.augmentVisibleCount=AUGMENT_BATCH_SIZE;render();return;
  }
  if (action === 'suggest-toggle-pool') { state.suggestOptions.poolOpen=!state.suggestOptions.poolOpen;render();$('[data-action="suggest-toggle-pool"]')?.focus();return; }
  if (action === 'suggest-all-owned' || action === 'suggest-none-owned') {
    // Marking the reviewed pool must preserve old checks on other identities.
    const ids=new Set();
    if(action==='suggest-all-owned'){
      for(const id of state.suggestOptions.ownedIds)ids.add(id);
      for(const ship of reviewedShips(SHIPS))ids.add(ship.id);
    }
    setCheckedShips(ids);
    document.querySelector('[data-action="'+action+'"]')?.focus();
    return;
  }
  if (action === 'suggest-generate'||action==='suggest-slots') {
    try {
      const {input,signature}=suggestionInputs();
      if(action==='suggest-slots')input.excludedIds=input.ships.filter(s=>!gameShipSlots(s.sourceId)).map(s=>s.id);
      let preferenceBytes;
      try{preferenceBytes=localStorage.getItem(suggestStorageKey);}catch{ /* temporary preview */ }
      state.suggestPreview={...suggestFleet(input),baseSignature:signature,preferenceBytes};
      if(action==='suggest-slots')state.suggestPreview.notes.unshift('New ships require verified slot data. Locked ships stay in place. Open TACTICIAN to allocate gear and check stock.');
      render();
      $('.suggest-result-head')?.focus();
      notify('Suggested formations are ready for review.');
    } catch(error) {state.suggestPreview=null;render();notify('Suggestion unavailable: '+error.message);}
    return;
  }
  if (action === 'suggest-apply') {void applySuggestion();return;}
  if (action === 'ship-toggle-filters') {
    state.shipAdvancedOpen=!state.shipAdvancedOpen;render();
    document.querySelector('[data-action="ship-toggle-filters"]')?.focus();return;
  }
  if (action === 'ship-reset-filters') {
    state.shipResearch=false;state.shipResearchSeries='all';state.hull='all';state.shipRarity='all';state.shipVisibleCount=SHIP_ROSTER_BATCH_SIZE;
    render();return;
  }
  if (action === 'ship-clear-filter') {
    if(target.dataset.field==='hull')state.hull='all';
    else if(target.dataset.field==='rarity')state.shipRarity='all';
    else return;
    state.shipVisibleCount=SHIP_ROSTER_BATCH_SIZE;render();return;
  }
  if (action === 'ship-rarity-filter') {
    state.shipRarity=target.dataset.rarity||'all';state.shipVisibleCount=SHIP_ROSTER_BATCH_SIZE;render();document.getElementById('catalog-start')?.scrollIntoView({block:'start'});return;
  }
  if (action === 'ship-hull-filter') {
    state.hull=target.dataset.hull||'all';state.shipVisibleCount=SHIP_ROSTER_BATCH_SIZE;
    render();document.getElementById('catalog-start')?.scrollIntoView({block:'start'});return;
  }
  if (action === 'ship-sort') {
    const sort=target.dataset.sort;
    if (!['name','rarity','hull'].includes(sort)) return;
    if(sort===state.shipSort) state.shipDescending=!state.shipDescending;
    else {state.shipSort=sort;state.shipDescending=sort==='rarity';}
    state.shipVisibleCount=SHIP_ROSTER_BATCH_SIZE;render();document.getElementById('catalog-start')?.scrollIntoView({block:'start'});return;
  }
  if (action === 'ship-sort-direction') {
    state.shipDescending=!state.shipDescending;state.shipVisibleCount=SHIP_ROSTER_BATCH_SIZE;render();document.getElementById('catalog-start')?.scrollIntoView({block:'start'});return;
  }
  if (action === 'ship-load-more') {loadMoreShips();return;}

  if (action === 'equipment-broad-type') {
    const broad=target.dataset.broad;
    if(!EQUIPMENT_BROAD_TYPES.some(x=>x.id===broad))return;
    state.gearBroadType=broad;state.category='all';resetEquipmentBatch();render();
    document.getElementById('catalog-start')?.scrollIntoView({block:'start'});return;
  }
  if (action === 'equipment-toggle-filters') {
    state.gearAdvancedOpen=!state.gearAdvancedOpen;render();
    document.querySelector('[data-action="equipment-toggle-filters"]')?.focus();
    return;
  }
  if (action === 'equipment-reset-filters') {
    state.inventoryFilter='all';
    state.gearNation='all';state.gearHull='all';state.gearRarity='all';
    state.category='all';state.gearBroadType='all';resetEquipmentBatch();render();return;
  }
  if (action === 'equipment-clear-filter') {
    const field=target.dataset.field;
    if(field==='nation')state.gearNation='all';
    else if(field==='hull')state.gearHull='all';
    else if(field==='rarity')state.gearRarity='all';
    else if(field==='category')state.category='all';
    else return;
    resetEquipmentBatch();render();return;
  }
  if (action === 'equipment-family-open') {
    const id=target.dataset.familyId;
    if(!id||equipmentFamilyMembers(EQUIPMENT,id).length<2)return;
    state.detail={kind:'equipment-family',id};render();
    document.querySelector('.detail-panel .icon-btn')?.focus();return;
  }
  if (action === 'equipment-type-filter') {
    state.category=target.dataset.category||'all';resetEquipmentBatch();render();
    document.getElementById('catalog-start')?.scrollIntoView({block:'start'});return;
  }
  if (action === 'equipment-hull-filter') {
    state.gearHull=target.dataset.hull||'all';resetEquipmentBatch();render();
    document.getElementById('catalog-start')?.scrollIntoView({block:'start'});return;
  }
  if (action === 'equipment-rarity-filter') {
    state.gearRarity=target.dataset.rarity||'all';resetEquipmentBatch();render();
    document.getElementById('catalog-start')?.scrollIntoView({block:'start'});return;
  }
  if (action === 'equipment-sort') {
    const selected=target.dataset.sort;
    if(!['rarity','name','type'].includes(selected))return;
    if(selected===state.gearSort)state.gearDescending=!state.gearDescending;
    else {state.gearSort=selected;state.gearDescending=selected==='rarity';}
    resetEquipmentBatch();render();
    document.getElementById('catalog-start')?.scrollIntoView({block:'start'});return;
  }
  if (action === 'equipment-sort-direction') {
    state.gearDescending=!state.gearDescending;resetEquipmentBatch();render();
    document.getElementById('catalog-start')?.scrollIntoView({block:'start'});return;
  }
  if (action === 'equipment-load-more') {loadMoreEquipment();return;}
  if (action === 'equipment-acquisition-retry') {
    state.equipmentAcquisition={status:'idle',index:null,error:''};
    void ensureEquipmentAcquisition();return;
  }
  if (action === 'loadout-mode') {
    const next=target.dataset.mode;
    if(!LOADOUT_MODES.some(x=>x.id===next)||state.detail?.kind!=='ship')return;
    state.profileLoadoutMode=next;state.profileGearId=null;state.profileAugmentId=null;state.profileLoadoutPicker=null;state.profileLoadoutPickerQuery='';state.profileLoadoutVisibleCount=50;
    render();return;
  }
  if (action === 'loadout-reset') {
    const key=String(state.detail?.sourceId||'');
    if(!/^\d{2,8}$/.test(key))return;
    if(state.savedLoadouts[key])delete state.savedLoadouts[key][state.profileLoadoutMode];
    saveLoadoutPicks();render();notify('Personal picks reset for this ship and mode.');return;
  }
  if (action === 'loadout-slot-info' || action === 'loadout-alternatives') {
    const index=Number(target.dataset.slot);
    const ship=SHIP_MAP.get(state.detail?.id);
    const data=detailedShipRecord(state.shipDetails.data,state.detail?.sourceId);
    const model=currentShipLoadoutModel(ship,data,state.detail?.sourceId);
    // Also show evidence for unknown auxiliary and augment positions; hiding
    // these would falsely imply they were verified or did not exist.
    if(!Number.isSafeInteger(index)||!model?.slots.find(x=>x.index===index))return;
    state.profileLoadoutPicker=index;state.profileLoadoutPickerQuery='';state.profileLoadoutVisibleCount=50;state.profileGearId=null;state.profileAugmentId=null;render();
    document.querySelector('.loadout-picker-panel .icon-btn')?.focus();return;
  }
  if (action === 'loadout-close-alternatives') {
    state.profileLoadoutPicker=null;state.profileLoadoutPickerQuery='';state.profileLoadoutVisibleCount=50;render();return;
  }
  if (action === 'loadout-more-alternatives') {
    if(state.profileLoadoutPicker===null)return;
    const previous=document.querySelector('.loadout-picker-panel .detail-scroll')?.scrollTop||0;
    state.profileLoadoutVisibleCount+=50;
    render();
    const current=document.querySelector('.loadout-picker-panel .detail-scroll');
    if(current)current.scrollTop=previous;
    return;
  }
  if (action === 'loadout-select') {
    const index=Number(target.dataset.slot),equipId=target.dataset.equip;
    const ship=SHIP_MAP.get(state.detail?.id);
    const data=detailedShipRecord(state.shipDetails.data,state.detail?.sourceId);
    const model=currentShipLoadoutModel(ship,data,state.detail?.sourceId);
    if(!validateManualChoice(model,index,equipId))return notify('We cannot confirm that this item fits that slot.');
    const key=String(state.detail.sourceId);
    if(!/^\d{2,8}$/.test(key))return;
    if(!state.savedLoadouts[key]||typeof state.savedLoadouts[key]!=='object')state.savedLoadouts[key]={};
    if(!state.savedLoadouts[key][state.profileLoadoutMode]||typeof state.savedLoadouts[key][state.profileLoadoutMode]!=='object')
      state.savedLoadouts[key][state.profileLoadoutMode]={};
    state.savedLoadouts[key][state.profileLoadoutMode][String(index)]=equipId;
    saveLoadoutPicks();
    state.profileLoadoutPicker=null;render();notify('Loadout selection saved for this ship and mode.');return;
  }
  if (action === 'loadout-augment-inspect') {
    const augmentId=target.dataset.augment;
    const ship=SHIP_MAP.get(state.detail?.id);
    const data=detailedShipRecord(state.shipDetails.data,state.detail?.sourceId);
    const model=currentShipLoadoutModel(ship,data,state.detail?.sourceId);
    if(!augmentId||!model.slots.some(slot=>slot.kind==='augment'&&
      slot.candidates.some(item=>item.id===augmentId)))return;
    state.profileAugmentId=augmentId;state.profileGearId=null;state.profileLoadoutPicker=null;render();
    document.querySelector('.detail-panel .icon-btn')?.focus();return;
  }
  if (action === 'loadout-augment-close') {
    if(state.detail?.kind==='augment'){state.detail=null;if(location.hash.startsWith('#/augments/'))history.replaceState(null,'','#/augments');}
    else state.profileAugmentId=null;
    render();document.getElementById('augment-search')?.focus({preventScroll:true});return;
  }
  if (action === 'loadout-inspect') {
    const equipId=target.dataset.equip;
    const ship=SHIP_MAP.get(state.detail?.id);
    const data=detailedShipRecord(state.shipDetails.data,state.detail?.sourceId);
    const model=currentShipLoadoutModel(ship,data,state.detail?.sourceId);
    if(!model.slots.some(slot=>slot.candidates.some(item=>item.id===equipId)))return;
    state.profileGearId=equipId;state.profileAugmentId=null;state.profileLoadoutPicker=null;render();
    void ensureEquipmentAcquisition();
    document.querySelector('.detail-panel .icon-btn')?.focus();return;
  }
  if (action === 'profile-art-open') {
    state.artViewerOpen=true;render();
    document.querySelector('.ship-art-viewer-actions [data-action="profile-art-close"]')?.focus();
    return;
  }
  if (action === 'profile-art-close') {
    state.artViewerOpen=false;
    if(document.fullscreenElement) void document.exitFullscreen().catch(()=>{});
    render();document.querySelector('.ship-art-preview')?.focus();return;
  }
  if (action === 'profile-art-fullscreen') {
    const element=document.getElementById('ship-art-lightbox');
    if(document.fullscreenElement) {
      void document.exitFullscreen().catch(()=>notify('Unable to exit fullscreen.'));
      return;
    }
    if(!element?.requestFullscreen) return notify('Fullscreen is not available in this browser.');
    void element.requestFullscreen().catch(()=>notify('Fullscreen is not available in this browser.'));
    return;
  }
  if (action === 'profile-back') { closeShipProfile();return; }
  if (action === 'profile-level') {state.profileLevel=target.dataset.level||'level120';refreshResearchPanel();return;}
  if(action==='profile-art-variant'){
    state.artVariant=target.dataset.variant==='without-background'?'without-background':'default';
    const top=window.scrollY;render();
    document.querySelector('[data-action="profile-art-variant"][data-variant="'+state.artVariant+'"]')?.focus({preventScroll:true});
    window.scrollTo(0,top);return;
  }
  if (action === 'profile-skin') {
    const next=Number(target.dataset.index);
    if (!Number.isSafeInteger(next) || next<0 || next>100) return;
    state.profileSkin=next;state.profileSkinId=target.dataset.skinId||null;state.artVariant='default';state.artViewerOpen=false;
    const top=window.scrollY;render();
    document.querySelector('[data-action="profile-skin"][data-index="'+next+'"]')?.focus({preventScroll:true});
    window.scrollTo(0,top);return;
  }
  if (action === 'profile-jump') {
    const section=document.getElementById(target.dataset.section);
    if(section?.matches('details'))section.open=true;
    if(section){
      section.tabIndex=-1;
      section.focus({preventScroll:true});
      section.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    }
    return;
  }
  if (action === 'profile-retry') { state.shipDetails={status:'idle',data:null,error:''};void loadShipProfileData();return; }
  if (action === 'catalog-home') {
    state.inventoryFilter='all';
    state.shipResearch=false;state.shipResearchSeries='all';state.shipNation='all';state.shipCollabSeries='all';state.hull='all';state.query='';state.shipRarity='all';state.shipVisibleCount=SHIP_ROSTER_BATCH_SIZE;state.shipAdvancedOpen=false;
    render();document.querySelector('#catalog-start')?.scrollIntoView({block:'start'});return;
  }
  if (action === 'catalog-series-home') {
    state.shipNation='Collab';state.shipCollabSeries='all';state.hull='all';state.query='';state.shipRarity='all';
    state.shipVisibleCount=SHIP_ROSTER_BATCH_SIZE;state.shipAdvancedOpen=false;
    render();document.querySelector('#catalog-start')?.scrollIntoView({block:'start'});return;
  }
  if (action === 'catalog-series') {
    const series=target.dataset.series||'';
    if(state.page!=='ships'||state.shipNation!=='Collab'||!series)return;
    state.shipCollabSeries=series;state.query='';state.hull='all';state.shipRarity='all';
    state.shipVisibleCount=SHIP_ROSTER_BATCH_SIZE;
    render();document.querySelector('#catalog-start')?.scrollIntoView({block:'start'});return;
  }
  if (action === 'catalog-nation') {
    const kind=target.dataset.kind, nation=target.dataset.nation||'all';
    if (kind==='ships') {state.shipNation=nation;state.shipCollabSeries='all';state.shipVisibleCount=SHIP_ROSTER_BATCH_SIZE;}
    else if (kind==='equipment') {state.gearNation=nation;resetEquipmentBatch();}
    else return;
    render();if(kind==='ships')document.getElementById('catalog-start')?.scrollIntoView({block:'start'});return;
  }
  if (action === 'tier-board') {
    if (!TIER_BOARDS[board]) return;
    state.tierBoard=board;state.tierQuery='';state.tierFilter='all';state.tierInventory='all';render();
    document.querySelector('.tier-tab.active')?.focus({preventScroll:true});return;
  }
  if (action === 'tier-export') { exportTierBoard();return; }
  if (action === 'tier-clear') {
    if (TIER_BOARDS[state.tierBoard].readOnly) return notify('Published combat assessments cannot be cleared.');
    if (!window.confirm('Clear your personal ' + TIER_BOARDS[state.tierBoard].title + ' board? Other boards and Fleet Lab are unaffected.')) return;
    state.tierBoards[state.tierBoard]={};saveTierBoards();render();notify('Tier board cleared.');return;
  }
  if (action === 'sync-data') { if(state.sync.status!=='loading')void syncData(); return; }
  if (action === 'ship-details') { openShipProfile(ship);return; }
  if (action === 'equip-details') { state.detail={kind:'equipment',id:equip};render();document.querySelector('.detail-panel .icon-btn')?.focus();void ensureEquipmentAcquisition();return; }
  if (action === 'close-detail') {
    if(state.profileGearId){state.profileGearId=null;render();return;}
    state.detail=null;if(/^#\/(augments|equipment)\//.test(location.hash))history.replaceState(null,'','#/'+state.page);return render();
  }
  if(action==='open-technology'){
    go('account');
    const report=$('.tech-report');
    if(report)report.open=true;
    (report?.querySelector('summary')||$('#app-content')).focus();
    return;
  }
  if (action === 'navigate'){go(page);$('#app-content').focus({preventScroll:true});return;}
  if (action === 'open-mode') { selectTheater(mode); return go('fleet'); }
  if (action === 'add-ship') {
    const item = SHIP_MAP.get(ship);
    if (item?.ambiguous) return notify('Identity conflict. This ship cannot be assigned until its catalog ID is unique.');
    const location = findFirstVacancy(currentPlan(), item);
    if (!location) return notify('No compatible free slot, or ship already assigned. Open Fleet Lab to adjust.');
    return savePlan(plan=>assignShip(plan,location.fleetId,location.slotId,item.id),`${item.name} assigned in ${selectedMode().name}.`);
  }
  if (action === 'choose-slot') {
    state.picker = {fleetId:fleet,slotId:slot,limit:PICKER_BATCH};
    state.pickerQuery='';
    render();
    return $('#picker-search')?.focus();
  }
  if(action==='picker-more'&&state.picker){
    const start=state.picker.limit;
    state.picker.limit+=PICKER_BATCH;
    render();
    const added=[...document.querySelectorAll('.picker-list .picker-option')].slice(start);
    (added.find(el=>!el.disabled)??$('[data-action="picker-more"]')??$('#picker-search'))?.focus();
    added[0]?.scrollIntoView({block:'start'});
    return;
  }
  if (action === 'close-picker') return closePicker();
  if (action === 'place-ship' || action === 'clear-slot') {
    const {fleetId,slotId} = state.picker;
    const nextId=action==='place-ship'?ship:null;
    const issue=assignmentIssues(currentPlan()).find(row=>row.fleet===fleetId && row.slot===slotId);
    if (issue && !window.confirm(`${nextId?'Replace':'Remove'} ${issue.id} in ${FLEET_BLUEPRINTS[fleetId].name}? This changes the reserved slot.`)) return;
    return savePlan(plan=>assignShip(plan,fleetId,slotId,nextId),nextId?'Ship assigned.':'Assignment removed.');
  }
  if (action === 'reset-plan') {
    if (!window.confirm(`Clear all ${selectedMode().name} assignments? This only affects this browser.`)) return;
    return savePlan(()=>createWorkspace(state.modeId),'Plan cleared.');
  }
  if(action==='export-gear'||action==='export-swap'){
    if(!currentGear())return;
    const swap=action==='export-swap',data=swap?gearView.swap:gearView.report;
    if(!data)return;
    downloadPlan(data.document,'avalon-'+data.document.modeId+(swap?'-swap':'-tactician')+'.json');
    notify('Combined fleet and gear download started.');
    return;
  }
  if(action==='gear-swap'){
    if(!currentGear())return;
    let comparison='',swap;
    const message=swapReport(gearView.result,Number(target.dataset.row),(picks,limited)=>{
      swap=assessPlan(gearView.result,{...gearView.options,picks,limited});
      comparison=formationView(gearView.options.timing,gearView.result.models,picks)+planSummary(swap,true);
    },target.dataset.choice);
    if(currentGear()){
      gearView=Object.freeze({...gearView,swap});
      document.querySelectorAll('.swap-impact').forEach(el=>el.textContent='');
      target.nextElementSibling.textContent=message;
      if(comparison)target.nextElementSibling.insertAdjacentHTML('beforeend',comparison);
    }
    return;
  }
  if(action==='plan-owned'||action==='plan-free'){
    const output=document.getElementById('gear-results');
    invalidateGear('');
    const armor=document.getElementById('gear-armor').value;
    const plan=state.suggestPreview?.plan??currentPlan();
    const owned=action==='plan-owned',timing=timingInputs();
    if(timing&&!owned)timing.account=false;
    const options={owned,armor,preview:!!state.suggestPreview,timing,plan,modeId:plan.modeId,
      scenario:document.getElementById('suggest-scenario')?.value};
    let stamp,saved,snapshot;
    try{
      stamp=gearStamp();
      const [plans,preferences,picks,account]=JSON.parse(stamp);
      if(state.plans.warning||plans!==state.plans.raw)throw Error();
      snapshot=readAccount({getItem:()=>account});
      if(state.suggestPreview&&(state.suggestPreview.baseSignature!==suggestionInputs(snapshot).signature||
        state.suggestPreview.preferenceBytes!==preferences)){
        invalidateGear('Suggestion changed. Generate it again.');
        return;
      }
      saved=JSON.parse(picks??'{}');
      if(!saved||typeof saved!=='object'||Array.isArray(saved))throw Error();
      if(gearStamp()!==stamp)throw Error();
    }catch{
      invalidateGear('Check saved plans and loadouts, then reload before planning gear.');
      output.focus();return;
    }
    if(assignmentIssues(plan).some(x=>x.conflict)){
      output.textContent='Resolve formation conflicts before planning gear.';
    }else{
      const result=planGear({identities,saved,snapshot,...options});
      const report=assessPlan(result,options);
      gearView=Object.freeze({stamp,result,options,report});
      if(currentGear())output.innerHTML=gearResults(result,{...options,report});
    }
    output.focus();return;
  }
  if (action === 'export-plan') {
    downloadPlan({app:'avalon-azurlane',format:1,mode:state.modeId,exportedAt:new Date().toISOString(),plan:currentPlan()},`avalon-${state.modeId}-fleet.json`);
    notify(assignmentIssues(currentPlan()).some(row=>row.identityConflict)
      ? 'Fleet exported with an identity conflict. Saved IDs are unchanged.'
      : 'Fleet plan exported as JSON.');
  }
}

document.addEventListener('error', event => {
  const img=event.target;
  if(img?.matches?.('img[data-event-preview]')){img.remove();return;}
  if(img?.matches?.('img[data-event-art]')){if(img.dataset.fallbackSrc){const next=img.dataset.fallbackSrc;delete img.dataset.fallbackSrc;img.src=next;return;}(img.closest('.event-art')||img).remove();return;}
  if(img?.matches?.('img.ship-art-preview-image, img.ship-art-viewer-image')) {
    const fallback=img.dataset.fallbackSrc || img.dataset.lastResortSrc;
    if(fallback){
      if(img.dataset.fallbackSrc)delete img.dataset.fallbackSrc;
      else delete img.dataset.lastResortSrc;
      img.src=fallback;return;
    }
    img.remove();return;
  }
  if(img?.matches?.('img.asset-img')) {
    // A known original game-client portrait may be available even when the
    // first community thumbnail goes missing. Retry that exact ID once.
    const backup=img.dataset.fallbackSrc;
    if(backup){
      delete img.dataset.fallbackSrc;
      if(img.src!==backup){img.src=backup;return;}
    }
    img.remove();return;
  }
  if(img?.matches?.('img.ship-profile-painting')) img.remove();
}, true);
document.addEventListener('click', event => {
  const target = event.target.closest('[data-action]');
  if (!target || target.disabled) return;
  // A click within the picker should not close it unless it hits the backdrop itself.
  if (['close-picker','close-detail','loadout-augment-close','loadout-close-alternatives'].includes(target.dataset.action) && target.classList.contains('picker-backdrop') && event.target!==target) return;
  if(target.dataset.action==='profile-art-close' && target.classList.contains('ship-art-overlay') && event.target!==target) return;
  handleAction(target);
});
document.addEventListener('change', event => {
    if(event.target.id==='inventory-filter'){
      state.inventoryFilter=event.target.value;
      state.shipVisibleCount=SHIP_ROSTER_BATCH_SIZE;
      resetEquipmentBatch();
      render();
      $('#inventory-filter')?.focus({preventScroll:true});
      return;
    }
    if(event.target.id==='forge-target'){
      forgeTarget=event.target.value;
      document.getElementById('forge-recipe-result').innerHTML=renderRecipeResult(forgeTarget,accountSnapshot());
      return;
    }
    if(event.target.id==='forge-level'){
      const sourceId=event.target.dataset.equipmentId;
      const item=EQUIPMENT.find(e=>String(e.sourceId)===sourceId)||{sourceId};
      document.getElementById('forge-level-readout').innerHTML=renderGearLevel(item,Number(event.target.value));
      return;
    }
  if(event.target.id==='gear-armor'){invalidateGear('Run again for this armor.');return;}
  const eventField=event.target.dataset.eventFilter;
  if(eventField&&state.page==='events'){
    if(eventField==='occurrence'){eventState.occurrenceId=event.target.value;refreshEventView();}
    else if(eventField!=='query')updateEventFilters({[eventField]:event.target.value});
    return;
  }
  const combatField=event.target.dataset.combatField;
  if(['armor','movement','reload','stat','duration','wing'].includes(combatField)){
    combatContext[combatField]=['reload','stat','duration'].includes(combatField)?(event.target.value.trim()===''?null:Number(event.target.value)):event.target.value;
    const scroll=event.target.closest('.detail-scroll')?.scrollTop||0;
    render();
    const restored=document.querySelector('[data-combat-field="'+combatField+'"]');
    restored?.focus({preventScroll:true});
    const container=restored?.closest('.detail-scroll');if(container)container.scrollTop=scroll;
    return;
  }
  const id=event.target.id, value=event.target.value;
  if(id==='augment-type-filter'||id==='augment-rarity-filter'||id==='augment-scope-filter'){
    if(id==='augment-type-filter')state.augmentType=value;
    else if(id==='augment-scope-filter')state.augmentScope=value;
    else state.augmentRarity=value;
    state.augmentVisibleCount=AUGMENT_BATCH_SIZE;render();document.getElementById(id)?.focus({preventScroll:true});return;
  }
  if(id==='ship-sort-select') {
    if(!['rarity','name','hull'].includes(value))return;
    state.shipSort=value;state.shipDescending=value==='rarity';
    state.shipVisibleCount=SHIP_ROSTER_BATCH_SIZE;render();return;
  }
  if(id==='ship-hull-select') {
    state.hull=value||'all';state.shipVisibleCount=SHIP_ROSTER_BATCH_SIZE;render();return;
  }
  if(id==='ship-rarity-select') {
    state.shipRarity=value||'all';state.shipVisibleCount=SHIP_ROSTER_BATCH_SIZE;render();return;
  }
  if(id==='equipment-sort-select') {
    if(!['rarity','name','type'].includes(value))return;
    state.gearSort=value;state.gearDescending=value==='rarity';resetEquipmentBatch();render();return;
  }
  if(id==='equipment-group-select') {
    if(!EQUIPMENT_GROUP_MODES.some(x=>x.value===value))return;
    state.gearGroup=value;resetEquipmentBatch();render();return;
  }
  if(id==='equipment-nation-select') {
    state.gearNation=value||'all';resetEquipmentBatch();render();return;
  }
  if(id==='equipment-hull-select') {
    state.gearHull=value||'all';resetEquipmentBatch();render();return;
  }
  if(id==='equipment-rarity-select') {
    state.gearRarity=value||'all';resetEquipmentBatch();render();return;
  }
  if(id==='equipment-subtype-select') {
    state.category=value||'all';resetEquipmentBatch();render();return;
  }
  if(event.target.id==='suggest-scenario'||event.target.id==='mode-select'){
    const isMode=event.target.id==='mode-select';
    const mode=isMode?event.target.value:state.modeId;
    const id=isMode?'':event.target.value;
    if(!Object.hasOwn(SCENARIOS,mode)||(!isMode&&!SCENARIOS[mode].some(s=>s.id===id)))return;
    selectTheater(mode,id);
    saveSuggestOptions();
    history.replaceState(null,'',fleetHash());
    render();
    return;
  }
  if(event.target.id==='suggest-confirmed') {
    state.suggestConfirmed=event.target.checked;
    state.suggestPreview=null;
    render();
    return;
  }
  if(state.picker&&['picker-owned','picker-free'].includes(event.target.id)){
    const {id,checked}=event.target;
    state.picker[id==='picker-owned'?'ownedOnly':'availableOnly']=checked;
    state.picker.limit=PICKER_BATCH;
    render();
    document.getElementById(id)?.focus();
    return;
  }
  if(event.target.id==='suggest-owned-only') { state.suggestOptions.ownedOnly=event.target.checked;state.suggestPreview=null;saveSuggestOptions();render();return; }
  if(event.target.matches('[data-suggest-owned]')) {
    const id=event.target.dataset.suggestOwned;
    const set=new Set(state.suggestOptions.ownedIds);
    if(event.target.checked)set.add(id); else set.delete(id);
    setCheckedShips(set);
    document.querySelector('[data-suggest-owned="'+CSS.escape(id)+'"]')?.focus();
    return;
  }
  if (event.target.id === 'tier-filter' || event.target.id === 'tier-inventory') {
    const {id,value}=event.target;
    if(id==='tier-filter') state.tierFilter=value;
    else state.tierInventory=value;
    render();document.getElementById(id)?.focus({preventScroll:true});return;
  }
  if (event.target.matches('[data-tier-assign]')) {
    if (TIER_BOARDS[state.tierBoard].readOnly) return;
    movePersonalTier(event.target.dataset.tierAssign,event.target.value);return;
  }
  if (event.target.id === 'hull-filter') { state.hull=event.target.value;state.shipVisibleCount=SHIP_ROSTER_BATCH_SIZE;render(); }
});
document.addEventListener('input', event => {
  if(event.target.dataset.eventFilter==='query'&&state.page==='events'){updateEventFilters({query:event.target.value});return;}
  const id = event.target.id;
  if(id==='depot-choice'||id==='depot-held'||id==='depot-copies'){updateDepot(event.target.closest('#depot'),id);return;}
  if (id==='loadout-choice-search' && state.profileLoadoutPicker!==null) {
    const value=event.target.value,pos=event.target.selectionStart;
    const scroll=event.target.closest('.detail-scroll')?.scrollTop||0;
    state.profileLoadoutPickerQuery=value;state.profileLoadoutVisibleCount=50;
    render();
    const restored=document.getElementById(id);
    restored?.focus();
    try {restored?.setSelectionRange(pos,pos);} catch { /* unsupported input selection */ }
    const pane=document.querySelector('.loadout-picker-panel .detail-scroll');
    if(pane)pane.scrollTop=Math.max(0,Math.min(scroll,pane.scrollHeight-pane.clientHeight));
    return;
  }
  if(id==='augment-search'&&state.page==='augments'){
    const value=event.target.value,pos=event.target.selectionStart;
    state.augmentQuery=value;state.augmentVisibleCount=AUGMENT_BATCH_SIZE;render();
    const restored=document.getElementById(id);restored?.focus();
    try{restored?.setSelectionRange(pos,pos);}catch{/* unsupported input selection */}
    return;
  }
  if (id!=='catalog-search' && id!=='picker-search' && id!=='tier-search') return;
  const value = event.target.value;
  const pos = event.target.selectionStart;
  if (id==='catalog-search') {state.query=value;if(state.page==='ships')state.shipVisibleCount=SHIP_ROSTER_BATCH_SIZE;else if(state.page==='equipment')resetEquipmentBatch();}
  else if (id==='picker-search') {state.pickerQuery=value;state.picker.limit=PICKER_BATCH;}
  else state.tierQuery=value;
  render();
  const restored = $('#'+id);
  restored?.focus();
  try { restored?.setSelectionRange(pos,pos); } catch { /* unsupported input selection */ }
});
// A franchise logo may be rate-limited by its independent host; retain the
// original game portrait behind it rather than leaving a broken image tile.
document.addEventListener('error', event => {
  const image=event.target;
  if(image instanceof HTMLImageElement && image.matches('.collab-series-brand img'))
    image.closest('.collab-series-brand')?.remove();
},true);

document.addEventListener('dragstart', event => {
  if (state.page !== 'tiers' || TIER_BOARDS[state.tierBoard].readOnly) return;
  const item = event.target.closest('[data-tier-item]');
  if (!item || !event.dataTransfer) return;
  state.activeDragItem = item.dataset.tierItem;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', state.activeDragItem);
  item.classList.add('tier-dragging');
});
document.addEventListener('dragover', event => {
  if (state.page !== 'tiers' || TIER_BOARDS[state.tierBoard].readOnly || !state.activeDragItem) return;
  const target = event.target.closest('[data-tier-drop]');
  if (!target) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
});
document.addEventListener('drop', event => {
  if (state.page !== 'tiers' || TIER_BOARDS[state.tierBoard].readOnly || !state.activeDragItem) return;
  const target = event.target.closest('[data-tier-drop]');
  if (!target) return;
  event.preventDefault();
  const id=state.activeDragItem;
  state.activeDragItem=null;
  movePersonalTier(id,target.dataset.tierDrop);
});
document.addEventListener('dragend', () => {
  state.activeDragItem=null;
  document.querySelectorAll('.tier-dragging').forEach(item => item.classList.remove('tier-dragging'));
});
document.addEventListener('fullscreenchange', () => {
  const btn=document.querySelector('[data-action="profile-art-fullscreen"]');
  if(btn) btn.textContent=document.fullscreenElement?'⛶ Exit fullscreen':'⛶ Fullscreen';
});
document.addEventListener('keydown', event => {
  const dialog=document.getElementById('research-dialog');
  if(dialog&&event.key==='Escape'){event.preventDefault();closeResearch();return;}
  if(dialog&&event.key==='Tab'){const items=[...dialog.querySelectorAll('button,input,select,summary,a[href]')].filter(x=>!x.disabled&&x.getClientRects().length);const first=items[0],last=items.at(-1);if(event.shiftKey&&(document.activeElement===first||document.activeElement===dialog)){event.preventDefault();last?.focus();}else if(!event.shiftKey&&(document.activeElement===last||document.activeElement===dialog)){event.preventDefault();first?.focus();}}
  const detailDialog=!dialog&&document.querySelector('.detail-panel[role="dialog"], .picker-panel[aria-label="Choose ship"]');
  if(detailDialog&&event.key==='Tab'){const items=[...detailDialog.querySelectorAll('button,input,select,summary,a[href]')].filter(x=>!x.disabled&&x.getClientRects().length);const first=items[0],last=items.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}
  const artDialog=document.getElementById('ship-art-lightbox');
  if(artDialog&&event.key==='Tab'){
    const items=[...artDialog.querySelectorAll('button')].filter(x=>!x.disabled&&x.getClientRects().length);
    const first=items[0],last=items.at(-1);
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  }

  if (event.key==='Escape' && state.artViewerOpen) {
    event.preventDefault();handleAction({dataset:{action:'profile-art-close'}});
  }
  else if(event.key==='Escape' && state.profileAugmentId){state.profileAugmentId=null;render();}
  else if(event.key==='Escape' && state.detail?.kind==='augment'){state.detail=null;if(location.hash.startsWith('#/augments/'))history.replaceState(null,'','#/augments');render();document.getElementById('augment-search')?.focus({preventScroll:true});}
  else if(event.key==='Escape' && state.profileGearId){state.profileGearId=null;render();}
  else if(event.key==='Escape' && state.profileLoadoutPicker!==null){state.profileLoadoutPicker=null;render();}
  else if (event.key==='Escape' && state.detail?.kind==='ship') closeShipProfile();
  else if (event.key==='Escape' && state.picker) closePicker();
  else if (event.key==='Escape' && state.detail) {state.detail=null;render();}
});
function openLinkedContentRoute(hash){
  if(hash.startsWith('#/fleet?')){
    const selected=parseEncounterRoute(hash);
    // Following a shared link does not overwrite stored personal preferences.
    selectTheater(selected?.mode??state.modeId,selected?.id??'');
    go('fleet');
    if(!selected)notify('Unknown encounter. Choose a scenario in Fleet Lab.');
    (document.getElementById('encounter-title')||$('#app-content')).focus();
    return true;
  }
  const eventRoute=parseEventRoute(hash);
  if(eventRoute){go('events');eventState.eventId=eventRoute.eventId;eventState.occurrenceId=eventRoute.occurrenceId||null;history.replaceState(null,'',hash);render();$('#app-content').focus({preventScroll:true});return true;}
  const augment=hash.match(/^#\/augments\/(aug-(?:announced-)?\d{4,8})$/);
  if(augment){go('augments');state.detail={kind:'augment',id:augment[1]};history.replaceState(null,'',hash);render();document.querySelector('.detail-panel .icon-btn')?.focus();return true;}
  const equipment=hash.match(/^#\/equipment\/(\d{2,8})$/);
  if(equipment){go('equipment');const item=EQUIPMENT.find(e=>String(e.sourceId)===equipment[1]);state.detail={kind:'equipment',id:item?.id||'fer-'+equipment[1],sourceId:equipment[1]};history.replaceState(null,'',hash);render();void ensureEquipmentAcquisition();return true;}
  return false;
}
window.addEventListener('hashchange', () => {
  if(openLinkedContentRoute(location.hash))return;
  const route=location.hash.replace(/^#\//,'');
  const match=route.match(/^ships\/(\d{2,8})(?:\?skin=(\d{5,10}))?$/);
  if (match) {
    researchOpen=false;
    state.page='ships';state.detail={kind:'ship',id:'lyc-'+match[1],sourceId:match[1]};state.artViewerOpen=false;
    state.profileSkin=0;state.profileSkinId=match[2]||null;state.artVariant='default';state.profileLevel='level120';state.profileLoadoutMode='general';state.profileGearId=null;state.profileLoadoutPicker=null;
    state.artViewerOpen=false;state.profileAugmentId=null;render();window.scrollTo({top:0,behavior:'instant'});$('#app-content').focus({preventScroll:true});void loadShipProfileData();
    return;
  }
  if(route==='fleet'&&state.page==='fleet'&&encounter(state.suggestOptions.scenario)){
    selectTheater(state.modeId);
    go('fleet');
    $('#suggest-scenario')?.focus();
    return;
  }
  if(route==='ships' && state.page==='ships' && state.detail?.kind==='ship'){
    state.detail=null;state.artViewerOpen=false;state.profileGearId=null;state.profileLoadoutPicker=null;
    render();window.scrollTo({top:state.shipRosterScrollY,behavior:'instant'});return;
  }
  if (pages.some(p=>p.id===route) && (route!==state.page || state.detail)){go(route);$('#app-content').focus({preventScroll:true});}
});

async function syncData() {
  state.sync.status='loading'; schedulePage()?refreshEventView():render();
  try {
    const result=await loadLiveCatalogs();
    if (result.ships) {
      // Reviewed local ships share the same saved ID scheme as the optional roster feed.
      SHIPS.splice(0,SHIPS.length,...mergeShipCatalog(builtins.ships,result.ships));
      refreshShipIndex(SHIPS);
    }
    if (result.equipment) {
      EQUIPMENT.splice(0,EQUIPMENT.length,...mergeEquipmentCatalog(builtins.equipment,result.equipment));
    }
    identities=catalogIdentities(SHIPS,EQUIPMENT);
    state.sync={status:result.ships&&result.equipment?'ready':result.ships||result.equipment?'partial':'failed',
      ships:result.ships?.length||0,equipment:result.equipment?.length||0,
      shipVersion:result.shipVersion,checkedAt:result.checkedAt,errors:result.errors};
    if (result.ships) state.suggestPreview=null;
    schedulePage()?refreshEventView():render();
  } catch(error) {
    state.sync={...state.sync,status:'failed',errors:[error.message]}; schedulePage()?refreshEventView():render();
  }
}
window.addEventListener('storage',event=>{
  if(event.key===loadoutStorageKey&&state.page==='fleet'){
    invalidateGear('Saved picks changed. Run the plan again.');
  }
  if(event.key===suggestStorageKey){
    state.suggestPreview=null;
    if(state.page==='fleet'){
      render();
      invalidateGear('Suggestion settings changed in another tab. Review local settings and run again.');
    }
  }
  if(event.key!==ACCOUNT_KEY&&event.key!==null)return;
  registration.selected.clear();
  invalidateAccountPreview();
  if(['account','fleet','ships','equipment'].includes(state.page))render();
});
const sidebar=setupSidebar(document,window);
state.plans=readPlans(readPlanStorage);
loadTierBoards();
loadSuggestOptions();
const savedEncounter=encounter(state.suggestOptions.scenario);
if(savedEncounter)state.modeId=savedEncounter.mode;
loadSavedLoadouts();
const initial = location.hash.replace(/^#\//,'');
const initialShip = initial.match(/^ships\/(\d{2,8})(?:\?skin=(\d{5,10}))?$/);
if(openLinkedContentRoute(location.hash)){
  // Events and linked catalog entries are navigable on a fresh load.
}else if (initialShip) {
  go('ships');
  state.detail={kind:'ship',id:'lyc-'+initialShip[1],sourceId:initialShip[1]};
  state.profileSkinId=initialShip[2]||null;
  history.replaceState(null,'','#/'+initial);
  render();void loadShipProfileData();
} else go(pages.some(p=>p.id===initial)?initial:'overview');
void syncData();

document.addEventListener('click',event=>{if(event.target.classList?.contains('research-overlay'))closeResearch();});
document.addEventListener('change',event=>{
 const el=event.target,r=activeResearch();
 if(el.id==='ship-research-series'){state.shipResearchSeries=el.value;state.shipResearch=el.value!=='all'||state.shipResearch;state.shipVisibleCount=SHIP_ROSTER_BATCH_SIZE;render();return;}
 if(!r)return;
 if(el.id==='research-detailed'||el.id==='research-compare'){researchViews[r.id]={...researchViews[r.id],...(el.id==='research-detailed'?{detailed:el.checked}:{compare:el.value})};refreshResearchPanel();return;}
 if(el.id==='research-dev')updateResearch({dev:Number(el.value)});
 if(el.id==='research-fate')updateResearch({fate:Number(el.value)});
 if(el.dataset.researchMission){const id=Number(el.dataset.researchMission),s=researchSelection(r,researchSaved[r.id]);updateResearch({complete:el.checked?[...s.complete,id]:s.complete.filter(x=>x!==id)});}
});
setInterval(()=>{const r=activeResearch();if(!r||!document.getElementById('research-dialog'))return;const s=researchSelection(r,researchSaved[r.id]);for(const node of document.querySelectorAll('[data-research-countdown]')){const m=r.missions.find(m=>String(m.id)===node.dataset.researchCountdown);node.textContent=countdownLabel(missionCountdown(m,s.start));}},1000);

const buildLabel=document.createElement('span');
buildLabel.className='build-version';buildLabel.textContent='v'+BUILD.version+(BUILD.status==='unreleased'?' · Preview':'');
document.querySelector('.site-footer')?.append(buildLabel);
void checkDeployment({htmlVersion:document.querySelector('meta[name="avalon-version"]')?.content}).then(result=>{
 if(!['mixed','changed'].includes(result))return;
 const notice=document.createElement('aside');notice.className='deployment-notice';notice.setAttribute('role','status');
 notice.innerHTML='<span>A newer or different build is available. Reload to refresh this page; your saved fleets and loadouts stay in this browser.</span><button type="button" class="outline-btn compact" data-action="reload-build">Reload page</button>';
 document.querySelector('.topbar')?.after(notice);
});

document.addEventListener('click',handleAcademyClick);
document.addEventListener('input',event=>{
  const control=event.target;
  if(state.page==='progression'&&control.dataset?.academyStock)return editAcademyBudget(control);
  const key=control.dataset?.progress;
  if(state.page!=='progression'||!key)return;
  editPlan(key,control.value);
  if(['tab','ship','copy'].includes(key)){
    render();
    document.querySelector('[data-progress="'+key+'"]')?.focus({preventScroll:true});
  }else{
    $('#project-results').innerHTML=plans.tab==='academy'?academyResults(plans):metaResults(plans,accountSnapshot());
  }
});

document.addEventListener('input',islandInput);
document.addEventListener('click',event=>{
  if(event.target.id==='island-reset')islandInput(event);
  if(event.target.id==='island-jump')document.getElementById('island-results').focus();
});
