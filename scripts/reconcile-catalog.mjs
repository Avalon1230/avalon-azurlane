/** Offline evidence comparison. Writes reports only on explicit --write. */
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {ordered,formatJson,sources} from './reconciliation-inputs.mjs';

const root=fileURLToPath(new URL('..',import.meta.url)),dir=resolve(root,'docs/reconciliation');
const readJson=async path=>JSON.parse(await readFile(path,'utf8'));
const flattenGroups=groups=>new Map(Object.entries(groups).flatMap(([value,ids])=>ids.map(id=>[id,value])));
const unique=values=>ordered(new Set(values));
const missing=(all,subset)=>all.filter(id=>!subset.has(id));
function duplicates(values){
  const seen=new Set(),dupes=new Set();
  for(const id of values){if(seen.has(id))dupes.add(id);seen.add(id);}
  return ordered(dupes);
}
export function compareFeed(rows,roster){
  assert(Array.isArray(rows)&&rows.length,'Roster source unavailable or empty');
  const invalid=rows.filter(r=>!r||typeof r.id!=='string'||!/^\d+$/.test(r.id)||typeof r.name!=='string'||!r.name.trim()||r.name.length>110).length;
  const valid=rows.filter(r=>r&&typeof r.id==='string'&&/^\d+$/.test(r.id));
  const ids=valid.map(r=>r.id),previous=new Set(roster.ids);
  const hull=flattenGroups(roster.hull),rarity=flattenGroups(roster.rarity);
  return {invalid,duplicates:duplicates(ids),added:unique(missing(ids,previous)),removed:missing(roster.ids,new Set(ids)),
    changed:unique(valid.filter(r=>previous.has(r.id)&&(r.hullType!==hull.get(r.id)||r.rarity!==rarity.get(r.id))).map(r=>r.id))};
}

/** "Missing" is relative to a complete pinned file tree. An external URL with
 * no listing or a throttled HTTP observation cannot establish a missing file. */
export function classifyAsset(url,trees){
  if(!url)return 'unmapped';
  let match=url.match(/^https:\/\/raw\.githubusercontent\.com\/iujab\/azurlane-images\/(?:main|89a2b27728e1ad3a63deb48aa7c6f3a3b5ac9aed)\/thumbnails\/(\d+)\.png$/);
  let index=trees.thumbnails,id=match?.[1];
  if(!match){
    match=url.match(/^https:\/\/raw\.githubusercontent\.com\/Fernando2603\/AzurLane\/(main|[a-f0-9]{40})\/images\/skin\/(\d+)\/(painting|painting_n|shipyard)\.png$/);
    if(!match)return 'unverified-source';
    if(match[1]!=='main'&&match[1]!==sources.paintingCommit)return 'unverified-source';
    index=trees[match[3]];id=match[2];
  }
  return index==null?'source-unavailable':index.has(id)?'listed':'broken-at-pin';
}
function makeTotals(rows){
  return Object.fromEntries(['faction','portrait','gallery','profile','slots'].map(key=>[key,rows.filter(r=>r[key]).length]));
}
export function coverageRegressions(roster,before){
  return Object.fromEntries(Object.entries(roster.unmatched).map(([field,current])=>[
    field,missing(current,new Set(before.unmatched[field]))
  ]));
}
async function runtimeModules(runtime){
  const eventArt=existsSync(resolve(runtime,'src/event-artwork.js'))?'event-artwork':'black-friday-artwork';
  const names=['live-content','catalog-filters','game-slot-manifest','media','artwork-catalog','artwork-merge',eventArt,'ship-profiles','augment-manifest','equipment-assets'];
  return Object.assign({},...await Promise.all(names.map(name=>import(pathToFileURL(resolve(runtime,'src',name+'.js')).href))));
}

export async function reconcile(input,runtime=root){
  const api=await runtimeModules(runtime),art=await readJson(resolve(runtime,'data/ship-artwork.json'));
  const events=await readJson(resolve(runtime,'data/events/catalog.json'));
  const ids=unique(input.roster.ids),idSet=new Set(ids),factions=flattenGroups(input.details.faction);
  const detailIds=new Set(input.details.ids),trees=Object.fromEntries(Object.entries(input.assets).map(([k,v])=>[k,new Set(v)]));
  const rows=[],factionConflicts=[],skinOwnerConflicts=[],missingSkinIds=[],duplicateSkinIds=[],brokenAssets=[],unverifiedAssets=[];
  const eventArtwork=api.reviewedEventArtwork??api.blackFridayArtwork;
  const owners=new Map(),registeredSkins=new Map(),sourceSkinOwners=new Map();
  for(const [owner,skins] of Object.entries(input.skinGroups))for(const id of skins)sourceSkinOwners.set(id,owner);
  function inspectLink(key,url){
    if(!url)return;
    const state=classifyAsset(url,trees);
    if(state==='broken-at-pin')brokenAssets.push(key);
    if(['source-unavailable','unverified-source'].includes(state))unverifiedAssets.push(key);
  }
  for(const id of unique([...ids,...Object.keys(art.ships),...Object.keys(eventArtwork),...api.LIVE_SHIPS.map(s=>String(s.sourceId))])){
    const live=api.liveShip(id);
    const gallery=api.mergeArtworkSkins(id,api.artworkSkinsForShip(art,id),live?.artwork,eventArtwork[id]);
    const localSkins=new Set();
    for(const skin of gallery){
      const skinId=String(skin.id);
      if(owners.has(skinId)&&owners.get(skinId)!==id)duplicateSkinIds.push(skinId);
      owners.set(skinId,id);
      if(sourceSkinOwners.has(skinId)&&sourceSkinOwners.get(skinId)!==id)skinOwnerConflicts.push(id+'/'+skinId);
      if(api.resolveSkinArtwork(skin).primary)localSkins.add(skinId);
      for(const [variant,url] of Object.entries(skin.images??{}))inspectLink(id+'/'+skinId+'/'+variant,url);
    }
    // The merge deduplicates enrichment from different collections by design.
    // Repeated entries inside one source remain audit findings.
    for(const dupe of duplicates((art.ships[id]??[]).map(s=>String(s[0]))))duplicateSkinIds.push(dupe);
    registeredSkins.set(id,localSkins);
    if(!idSet.has(id))continue;
    const nation=api.nationForShip(live?.index??{sourceId:id});
    if(nation!=='Unclassified'&&factions.has(id)&&factions.get(id)!==nation)factionConflicts.push(id);
    const portrait=api.shipImageSources({sourceId:id});
    inspectLink(id+'/portrait',portrait.primary);
    inspectLink(id+'/fallback',portrait.fallback);
    const slots=api.gameShipSlots(id);
    rows.push({id,faction:nation!=='Unclassified',portrait:!!portrait.primary,gallery:localSkins.size>0,
      profile:!!live?.detail||detailIds.has(id),slots:slots?.slots?.length===5});
  }
  for(const id of ids)for(const skin of input.skinGroups[id]??[]){
    if(!registeredSkins.get(id)?.has(skin))missingSkinIds.push(id+'/'+skin);
  }
  const augments=api.allAugmentRecords(),identified=augments.filter(a=>a.source!=='official-announcement');
  const equipment=input.equipment,unmatchedEquipmentIcons=equipment.ids.filter(id=>!api.verifiedEquipmentIconUrl(id));
  const occurrences=events.events.flatMap(e=>e.occurrences);
  const content=events.events.flatMap(e=>e.content??[]);
  const eventFields={content:e=>!!e.content?.length,stages:e=>!!e.stages?.length,artwork:e=>!!e.artwork?.url,synopsis:e=>!!e.synopsis};
  return {
    reviewedAt:sources.reviewDate,
    roster:{total:ids.length,duplicates:duplicates(input.roster.ids),matches:makeTotals(rows),
      unmatched:Object.fromEntries(Object.keys(makeTotals(rows)).map(k=>[k,rows.filter(r=>!r[k]).map(r=>r.id)])),
      factionConflicts,listDetailConflicts:input.details.conflicts,detailsOutsideRoster:missing(input.details.ids,idSet),
      detailedSourceMissingFields:input.details.missing,
      reviewedTargets:rows.filter(r=>sources.priorityGroupIds.includes(r.id))},
    gallery:{sourceSkinIds:ids.reduce((n,id)=>n+(input.skinGroups[id]?.length??0),0),linkedSkinIds:owners.size,
      missingSkinIds,duplicateSkinIds:unique(duplicateSkinIds),skinOwnerConflicts,brokenAssets,unverifiedAssets},
    equipment:{total:equipment.ids.length,missingType:equipment.missingType,missingEligibility:equipment.missingEligibility,
      missingEnhancements:equipment.missingEnhancements,unmatchedEquipmentIcons,missingDropRecord:equipment.missingDropRecord,
      missingDatedDropOrCraftLocation:equipment.missingDropOrCraftLocation,acquisitionSnapshot:'2026-05-02'},
    augments:{identified:identified.length,exclusive:identified.filter(a=>a.limitGroup>0).length,
      missingEligibility:identified.filter(a=>!api.augmentHullIds(a.typeCode).length).map(a=>a.sourceId),
      duplicateIds:duplicates(identified.map(a=>a.sourceId)),announcedOnly:augments.filter(a=>a.source==='official-announcement').map(a=>a.id)},
    events:{total:events.events.length,occurrences:occurrences.length,coverage:events.coverage,
      contentItems:content.length,contentWithThumbnails:content.filter(i=>i.artwork?.url).length,
      duplicateIds:duplicates(events.events.map(e=>e.id)),duplicateOccurrences:duplicates(occurrences.map(o=>o.id)),
      warArchives:Object.fromEntries(['EN','JP','CN'].map(region=>[region,occurrences.filter(o=>o.region===region&&o.kind==='war-archives'&&o.releaseState==='released').length])),
      missing:Object.fromEntries(Object.entries(eventFields).map(([k,present])=>[k,events.events.filter(e=>!present(e)).map(e=>e.id)])),
      withheld:events.events.filter(e=>e.id==='virtual-tower').flatMap(e=>e.missing.filter(note=>/conflict/i.test(note)))}
  };
}

function markdown(report,before){
  const {roster:r,gallery:g,equipment:e,augments:a,events:v}=report;
  const lines=[
    '# CODEX reconciliation report','',
    'The denominator is the '+r.total+' unique GroupIDs in the pinned runtime ship list. Both columns use the same source inventory. [Source ledger and reproduction instructions](README.md) · [Exact IDs and discrepancies](report.json).','',
    '| Matched by GroupID | OVERWATCH | CODEX |','| --- | ---: | ---: |',
    ...Object.entries(r.matches).map(([k,n])=>'| '+k+' | '+before.matches[k]+' | '+n+' |'),'',
    'A portrait match means the application declares an image. Gallery coverage requires at least one accepted painting. The profile count includes ID-validated optional detailed-feed records. Slot coverage requires an exact five-slot manifest. Source field presence does not establish mechanics, player ownership, or regional availability.','',
    '## Priority batch','',
    '| GroupID | Previously unmatched fields | Currently unmatched fields |','| --- | --- | --- |',
    ...r.reviewedTargets.map(row=>{
      const gaps=record=>Object.keys(r.matches).filter(k=>!record?.[k]).join(', ')||'None';
      return '| '+row.id+' | '+gaps(before.reviewedTargets.find(b=>b.id===row.id))+' | '+gaps(row)+' |';
    }),'',
    '## Open evidence','',
    '- '+r.duplicates.length+' duplicate roster IDs, '+r.factionConflicts.length+' faction disagreements and '+r.listDetailConflicts.length+' list/detail hull or rarity disagreements. See the JSON for the source-specific stats, skills, limit break, retrofit, efficiency and acquisition field gaps.',
    '- '+g.missingSkinIds.length+' of '+g.sourceSkinIds+' source-listed skin IDs on this roster lack a linked painting. '+g.brokenAssets.length+' declared image links are absent from a complete pinned tree. '+g.unverifiedAssets.length+' links require separate host evidence. File listings do not establish live HTTP availability.',
    '- '+e.total+' equipment IDs, '+e.unmatchedEquipmentIcons.length+' without a local icon mapping, '+e.missingDatedDropOrCraftLocation.length+' without a usable route in the May 2 snapshot. Current routes remain unreviewed outside separately sourced records.',
    '- '+a.identified+' identified augments ('+a.exclusive+' exclusive), plus '+a.announcedOnly.length+' publisher announcements without verified item IDs.',
    '- '+v.total+' event identities and '+v.occurrences+' regional occurrences. Confirmed War Archives: '+v.warArchives.EN+' EN, '+v.warArchives.JP+' JP, '+v.warArchives.CN+' CN. '+Object.entries(v.missing).map(([key,items])=>items.length+' without '+key).join(', ')+'. '+v.contentWithThumbnails+' of '+v.contentItems+' content entries carry their own thumbnail.',
    '- '+v.withheld.join(' '),'',
    '## Review queue','',
    '| Proposed batch | Stable IDs | Evidence needed |','| --- | --- | --- |',
    '| Loadout slots | '+r.unmatched.slots.slice(0,5).join(', ')+' | Match all five positions and mounts to the client GroupID. |',
    '| Gallery | '+(g.missingSkinIds.slice(0,5).join(', ')||'None')+' | Check each skin’s owner, original painting and variants. |',
    '| Event stages | '+v.missing.stages.slice(0,3).join(', ')+' | Verify maps for one region and run before recording drops. |',
    '| Equipment | '+e.unmatchedEquipmentIcons.join(', ')+' | Match the icon by equipment ID and confirm current regional acquisition. |',
    '', 'These queues identify evidence to collect. They do not publish changes to game data.',''
  ];
  return lines.join('\n');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const input=await readJson(resolve(dir,'inventory.json')),mode=process.argv[2];
  if(mode==='--check-current'||mode==='--check-feed'){
    let rows;
    if(mode==='--check-feed')rows=await readJson(process.argv[3]);
    else{
      const {fetchJson,REMOTE_FEEDS}=await import('../src/remote.js');
      try{rows=await fetchJson(fetch,REMOTE_FEEDS.ships);}catch(error){throw Error('Current roster source unavailable; coverage is unverified: '+error.message);}
    }
    const delta=compareFeed(rows,input.roster);
    assert.deepEqual(delta,{invalid:0,duplicates:[],added:[],removed:[],changed:[]},'Current roster differs from reviewed inventory: '+JSON.stringify(delta));
    const {SHIPS}=await import('../src/catalog.js');
    const {normalizeShips,mergeShipCatalog}=await import('../src/remote.js');
    const merged=mergeShipCatalog(SHIPS,normalizeShips(rows));
    const groups=merged.map(ship=>String(ship.sourceId??'')).filter(Boolean);
    assert.deepEqual(missing(input.roster.ids,new Set(groups)),[],'Runtime merge dropped a GroupID');
    assert.deepEqual(duplicates(groups),[],'Runtime merge duplicated a GroupID');
    assert.deepEqual(duplicates(merged.map(ship=>ship.id)),[],'Runtime merge duplicated a saved ID');
    console.log('PASS current roster matches reviewed ID, hull and rarity inventory');
  }else if(mode==='--baseline'){
    assert(process.argv[3],'Provide a checkout of the recorded production baseline');
    const runtime=resolve(process.argv[3]);
    const {execFileSync}=await import('node:child_process');
    assert.equal(execFileSync('git',['-C',runtime,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),sources.baselineCommit,'Wrong baseline commit');
    assert.equal(execFileSync('git',['-C',runtime,'status','--porcelain','--untracked-files=no'],{encoding:'utf8'}).trim(),'','Dirty baseline');
    const {roster}=await reconcile(input,runtime);
    await writeFile(resolve(dir,'baseline.json'),formatJson({commit:sources.baselineCommit,matches:roster.matches,unmatched:roster.unmatched,reviewedTargets:roster.reviewedTargets}));
  }else{
    assert(['--check','--write'].includes(mode),'Usage: --check | --write | --baseline CHECKOUT | --check-current | --check-feed FILE');
    const report=await reconcile(input),before=await readJson(resolve(dir,'baseline.json'));
    const files={'report.json':formatJson(report),'REPORT.md':markdown(report,before)};
    for(const [name,content] of Object.entries(files)){
      const file=resolve(dir,name);
      if(mode==='--write')await writeFile(file,content);
      else assert((await readFile(file,'utf8'))===content,'Stale reconciliation report: '+name);
    }
    if(mode==='--check'){
      const regression=coverageRegressions(report.roster,before);
      assert(Object.values(regression).every(ids=>!ids.length),'New exact-ID coverage gaps: '+JSON.stringify(regression));
      assert.equal(report.roster.duplicates.length,0,'Duplicate roster GroupIDs');
      assert.equal(report.roster.reviewedTargets.length,sources.priorityGroupIds.length,'Missing priority GroupID');
      for(const row of report.roster.reviewedTargets){
        assert(Object.keys(report.roster.matches).every(field=>row[field]),'Priority ship lost coverage: '+row.id);
      }
    }
    console.log('PASS reconciled '+report.roster.total+' ship GroupIDs, '+report.equipment.total+' equipment IDs and '+report.events.total+' event identities');
  }
}
