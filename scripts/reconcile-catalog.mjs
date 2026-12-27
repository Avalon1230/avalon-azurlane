/** Offline evidence comparison. Writes reports only on explicit --write. */
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {ordered,formatJson,sources} from './reconciliation-inputs.mjs';
import {ENCOUNTERS,acquisitionLinks} from '../src/encounters.js';
import {occurrenceStatus} from '../src/events.js';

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
// References are keyed by the GroupID of the displayed gallery. The catalog
// gives the originating GroupID. A shared skin keeps its original identity.
export function reconcileOwnership(sourceGroups,galleries,sharing){
  const sourceOwners=new Map(),displayedBy=new Map();
  for(const [group,skins] of Object.entries(sourceGroups))for(const skin of skins){
    if(!sourceOwners.has(skin))sourceOwners.set(skin,new Set());
    sourceOwners.get(skin).add(group);
  }
  const conditions={0:'common',1:'oath',4:'ownedHidden',5:'timeLimited'};
  const permittedSharing=[],unresolved=[];
  let nonOwnerLinks=0;
  for(const [group,skinIds] of galleries)for(const skin of skinIds){
    if(!displayedBy.has(skin))displayedBy.set(skin,new Set());
    displayedBy.get(skin).add(group);
    const owners=ordered(sourceOwners.get(skin)??[]);
    if(!owners.includes(group)&&owners.length)nonOwnerLinks++;
    if(owners.length===1&&owners[0]===group)continue;
    const [clientOwner,type]=sharing.skinClasses[skin]??[];
    const permitted=owners.length===1&&clientOwner===owners[0]&&sharing.shareFrom[group]?.includes(clientOwner)&&conditions[type];
    if(permitted){
      permittedSharing.push({gallery:group,skin,owner:clientOwner,condition:conditions[type]});
    }else{
      const reason=owners.length!==1?'missing or ambiguous source owner':
        !clientOwner?'no verified client skin class':clientOwner!==owners[0]?'client and catalog owners differ':
        !sharing.shareFrom[group]?.includes(clientOwner)?'group pair absent from sharing table':'skin class outside reviewed sharing rules';
      unresolved.push({gallery:group,skin,sourceOwners:owners,clientOwner:clientOwner??null,reason});
    }
  }
  return {distinctSkinIds:displayedBy.size,multipleGallerySkinIds:ordered([...displayedBy].filter(([,groups])=>groups.size>1).map(([skin])=>skin)),
    nonOwnerLinks,permittedSharing,unresolved};
}

export function repeatedSkinRows(collection,group,ids){
  const counts=new Map();
  for(const id of ids)counts.set(id,(counts.get(id)??0)+1);
  return ordered(counts.keys()).filter(skin=>counts.get(skin)>1).map(skin=>({collection,group,skin,extraRows:counts.get(skin)-1}));
}
export function confirmedArchives(occurrences,asOf,region){
  return occurrences.filter(o=>o.kind==='war-archives'&&o.region===region&&occurrenceStatus(o,asOf)==='permanent').length;
}
export function coverageRegressions(roster,before){
  return Object.fromEntries(Object.entries(roster.unmatched).map(([field,current])=>[
    field,missing(current,new Set(before.unmatched[field]))
  ]));
}
async function runtimeModules(runtime){
  const eventArt=existsSync(resolve(runtime,'src/event-artwork.js'))?'event-artwork':'black-friday-artwork';
  const names=['live-content','catalog-filters','game-slot-manifest','media','artwork-catalog','artwork-merge',eventArt,'ship-profiles','augment-manifest','equipment-assets'];
  if(existsSync(resolve(runtime,'src/forge-data.js')))names.push('forge-data','forge-weapon-data');
  return Object.assign({},...await Promise.all(names.map(name=>import(pathToFileURL(resolve(runtime,'src',name+'.js')).href))));
}

// Count the same dated roster reviewed by QA, before shared limits consume a slot.
function gunMountReview(api,feedIds){
  const guns=Object.values(api.FORGE_GEAR??{}).filter(gun=>gun.mainMount);
  const outsideDisplayByShip={};
  let eligible=0, outsideDisplay=0;
  for(const id of feedIds){
    const manifest=api.gameShipSlots(id);
    if(!manifest)continue;
    const hull=manifest.hullId;
    for(const slot of manifest.slots)for(const gun of guns){
      if(!slot.types.includes(gun.type)||gun.forbidden.includes(hull))continue;
      eligible++;
      if(gun.mainMount.includes(hull)||gun.secondaryMount.includes(hull))continue;
      outsideDisplay++;
      outsideDisplayByShip[id]=(outsideDisplayByShip[id]??0)+1;
    }
  }
  return {eligible,outsideDisplay,outsideDisplayByShip};
}

export async function reconcile(input,runtime=root){
  const api=await runtimeModules(runtime),art=await readJson(resolve(runtime,'data/ship-artwork.json'));
  const events=await readJson(resolve(runtime,'data/events/catalog.json'));
  const feedIds=new Set(input.roster.ids);
  const clientAdditions=api.LIVE_SHIPS.map(ship=>String(ship.sourceId)).filter(id=>!feedIds.has(id));
  const ids=unique([...feedIds,...clientAdditions]),idSet=new Set(ids),factions=flattenGroups(input.details.faction);
  const skinGroups={...input.skinGroups};
  const verifiedImages=new Map();
  const winter=Object.values(api.reviewedEventArtwork??{}).flat().filter(s=>s.eventId==='winter-outfits-2026');
  if(winter.length){
    const hashes=await readJson(resolve(runtime,'docs/reconciliation/odyssey-images.json'));
    for(const skin of winter){
      skinGroups[skin.shipId]=unique([...(skinGroups[skin.shipId]??[]),skin.id]);
      for(const url of Object.values(skin.images).filter(Boolean)){
        assert.match(hashes[url],/^[a-f0-9]{64}$/);
        verifiedImages.set(url,hashes[url]);
      }
    }
  }
  const supplement=art.supplement?await readJson(resolve(runtime,'docs/reconciliation/solstice-sources.json')):null;
  if(supplement){
    assert.equal(art.supplement.commit,supplement.artworkCommit);
    for(const {id,group,kind} of supplement.skins){
      if(kind==='outsideCollection'||!feedIds.has(String(group)))continue;
      skinGroups[group]=unique([...(skinGroups[group]??[]),String(id)]);
    }
    for(const [path,hash] of Object.entries(supplement.assets)){
      assert.match(hash,/^[a-f0-9]{64}$/);
      if(path.startsWith('images/skin/'))verifiedImages.set('https://raw.githubusercontent.com/Fernando2603/AzurLane/'+supplement.artworkCommit+'/'+path,hash);
    }
  }
  for(const id of clientAdditions){
    const ship=api.liveShip(id);
    skinGroups[id]=ship.artwork.filter(skin=>skin.shipId===id).map(skin=>skin.id);
    for(const [url,hash] of Object.entries(ship.provenance.assetSha256??{})){
      assert.match(hash,/^[0-9a-f]{64}$/);
      verifiedImages.set(url,hash);
    }
  }
  const detailIds=new Set(input.details.ids),trees=Object.fromEntries(Object.entries(input.assets).map(([k,v])=>[k,new Set(v)]));
  const rows=[],factionConflicts=[],missingSkinIds=[],duplicateRows=[],brokenAssets=[],unverifiedAssets=[];
  const eventArtwork=api.reviewedEventArtwork??api.blackFridayArtwork;
  const referencedSkins=new Map(),registeredSkins=new Map();
  for(const [group,ids] of Object.entries(input.skinGroups))duplicateRows.push(...repeatedSkinRows('skin-list',group,ids));
  function inspectLink(key,url){
    if(!url||verifiedImages.has(url))return;
    const state=classifyAsset(url,trees);
    if(state==='broken-at-pin')brokenAssets.push(key);
    if(['source-unavailable','unverified-source'].includes(state))unverifiedAssets.push(key);
  }
  for(const id of unique([...ids,...Object.keys(art.ships),...Object.keys(eventArtwork),...api.LIVE_SHIPS.map(s=>String(s.sourceId))])){
    const live=api.liveShip(id);
    const gallery=api.mergeArtworkSkins(id,api.artworkSkinsForShip(art,id),live?.artwork,eventArtwork[id]);
    referencedSkins.set(id,new Set(gallery.map(skin=>String(skin.id))));
    const localSkins=new Set();
    for(const skin of gallery){
      const skinId=String(skin.id);
      if(api.resolveSkinArtwork(skin).primary)localSkins.add(skinId);
      for(const [variant,url] of Object.entries(skin.images??{}))inspectLink(id+'/'+skinId+'/'+variant,url);
    }
    // The merge deduplicates enrichment from different collections by design.
    // Repeated entries inside one source remain audit findings.
    duplicateRows.push(...repeatedSkinRows('painting-index',id,(art.ships[id]??[]).map(s=>String(s[0]))),
      ...repeatedSkinRows('live-content',id,(live?.artwork??[]).map(s=>String(s.id))),
      ...repeatedSkinRows('event-artwork',id,(eventArtwork[id]??[]).map(s=>String(s.id))));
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
  for(const id of ids)for(const skin of skinGroups[id]??[]){
    if(!registeredSkins.get(id)?.has(skin))missingSkinIds.push(id+'/'+skin);
  }
  const augments=api.allAugmentRecords(),identified=augments.filter(a=>a.source!=='official-announcement');
  const equipment=input.equipment;
  const equipmentIds=supplement?unique([...equipment.ids,'91420']):equipment.ids;
  const unmatchedEquipmentIcons=equipmentIds.filter(id=>!api.verifiedEquipmentIconUrl(id));
  const recipes=api.FORGE_RECIPES||[];
  const targets=new Set(recipes.map(step=>String(step.to)));
  const previousGaps=equipment.missingDropOrCraftLocation;
  const gearLab={revision:api.FORGE_REVISION||null,recipes:recipes.length,targets:targets.size,linkedEquipment:Object.keys(api.FORGE_GEAR||{}).length,
    materials:Object.keys(api.FORGE_MATERIALS||{}).length,
    pinnedRosterGunChoices:gunMountReview(api,feedIds),
    selectablePackMaterials:Object.values(api.FORGE_MATERIAL_SOURCES||{}).filter(route=>route.pack).length,
    portSources:Object.values(api.FORGE_MATERIAL_SOURCES||{}).filter(route=>route.port).length,
    randomContainerPoolUnverified:Object.keys(api.FORGE_MATERIAL_SOURCES||{}).filter(id=>api.FORGE_MATERIAL_SOURCES[id].randomContainer),
    firingProfiles:Object.keys(api.FORGE_WEAPONS||{}).length,
    verifiedCraftsInPreviousGaps:previousGaps.filter(id=>targets.has(id)),withoutEitherRoute:previousGaps.filter(id=>!targets.has(id))};
  const occurrences=events.events.flatMap(e=>e.occurrences);
  const links=ENCOUNTERS.flatMap(acquisitionLinks);
  const encounterShips=unique(links.filter(l=>l.kind==='ship').map(l=>l.id));
  const designs=unique(links.filter(l=>l.kind==='design').map(l=>String(l.id)));
  const encounters={baseline:0,scenarios:ENCOUNTERS.map(e=>e.id),byMode:Object.fromEntries(
    ['campaign','events','opsi'].map(mode=>[mode,ENCOUNTERS.filter(e=>e.mode===mode).length])),
    ships:encounterShips,designTargets:designs,unmatchedShips:missing(encounterShips,idSet),
    unmatchedEquipment:missing(designs,new Set(equipmentIds)),guaranteed:links.filter(l=>l.kind==='guaranteed').length,
    newlyLocated:designs.filter(id=>gearLab.withoutEitherRoute.includes(id))};
  assert.deepEqual(encounters.unmatchedShips,[]);
  assert.deepEqual(encounters.unmatchedEquipment,[]);
  const content=events.events.flatMap(e=>e.content??[]);
  const eventFields={content:e=>!!e.content?.length,stages:e=>!!e.stages?.length,artwork:e=>!!e.artwork?.url,synopsis:e=>!!e.synopsis};
  return {
    reviewedAt:'2026-12-18',
    baseInventoryReviewedAt:sources.reviewDate,
    roster:{total:ids.length,pinnedFeed:feedIds.size,clientAdditions,feedMatches:makeTotals(rows.filter(row=>feedIds.has(row.id))),duplicates:duplicates(input.roster.ids),matches:makeTotals(rows),
      unmatched:Object.fromEntries(Object.keys(makeTotals(rows)).map(k=>[k,rows.filter(r=>!r[k]).map(r=>r.id)])),
      factionConflicts,listDetailConflicts:input.details.conflicts,detailsOutsideRoster:missing(input.details.ids,idSet),
      detailedSourceMissingFields:input.details.missing,
      reviewedTargets:rows.filter(r=>sources.priorityGroupIds.includes(r.id)||clientAdditions.includes(r.id))},
    gallery:{sourceSkinIds:ids.reduce((n,id)=>n+(skinGroups[id]?.length??0),0),verifiedImageHashes:Object.fromEntries(verifiedImages),
      missingSkinIds,ownership:reconcileOwnership(skinGroups,referencedSkins,input.sharing),duplicateRows,brokenAssets,unverifiedAssets},
    equipment:{total:equipmentIds.length,missingType:equipment.missingType,missingEligibility:equipment.missingEligibility,
      missingEnhancements:equipment.missingEnhancements,unmatchedEquipmentIcons,missingDropRecord:equipment.missingDropRecord,
      missingDatedDropOrCraftLocation:equipment.missingDropOrCraftLocation,acquisitionSnapshot:'2026-05-02',gearLab},
    augments:{identified:identified.length,exclusive:identified.filter(a=>a.limitGroup>0).length,
      missingEligibility:identified.filter(a=>!api.augmentHullIds(a.typeCode).length).map(a=>a.sourceId),
      duplicateIds:duplicates(identified.map(a=>a.sourceId)),announcedOnly:augments.filter(a=>a.source==='official-announcement').map(a=>a.id)},
    encounters,
    events:{total:events.events.length,occurrences:occurrences.length,coverage:events.coverage,
      contentItems:content.length,contentWithThumbnails:content.filter(i=>i.artwork?.url).length,
      duplicateIds:duplicates(events.events.map(e=>e.id)),duplicateOccurrences:duplicates(occurrences.map(o=>o.id)),
      warArchives:Object.fromEntries(['EN','JP','CN'].map(region=>[region,confirmedArchives(occurrences,Date.parse(events.updatedAt),region)])),
      missing:Object.fromEntries(Object.entries(eventFields).map(([k,present])=>[k,events.events.filter(e=>!present(e)).map(e=>e.id)])),
      withheld:events.events.filter(e=>e.id==='virtual-tower').flatMap(e=>e.missing.filter(note=>/conflict/i.test(note)))}
  };
}

export function gallerySummary(gallery){
  const o=gallery.ownership;
  const byCondition=kind=>o.permittedSharing.filter(row=>row.condition===kind).length;
  return [
    o.multipleGallerySkinIds.length+' distinct skin IDs appear in multiple application galleries. '+o.nonOwnerLinks+' gallery links reference a different catalog owner. These counts overlap.',
    o.permittedSharing.length+' links match the pinned EN client sharing groups and skin classes ('+byCondition('common')+' common, '+byCondition('oath')+' oath, '+byCondition('ownedHidden')+' ownership-gated, '+byCondition('timeLimited')+' time-limited).',
    o.unresolved.length+' ownership mappings remain unresolved. '+gallery.duplicateRows.reduce((total,row)=>total+row.extraRows,0)+' repeated GroupID/skin rows occur within individual input collections.',
    'Shared listing eligibility does not establish an individual player’s ability to equip a skin. [Ownership evidence and method](README.md#skin-ownership-and-sharing).'
  ].join(' ');
}
export function galleryQueue(gallery){
  const o=gallery.ownership,link=row=>row.gallery+'/'+row.skin;
  const rows=[
    ['Unresolved skin ownership',o.unresolved.map(link),'Verify the originating GroupID, recipient and permitted skin class.'],
    ['Duplicate skin rows',gallery.duplicateRows.map(row=>row.collection+':'+row.group+'/'+row.skin),'Check the repeated identity within this collection.'],
    ['Missing paintings',gallery.missingSkinIds,'Verify the source skin and its painting variants.'],
    ['Conditional shared outfits',o.permittedSharing.filter(row=>['ownedHidden','timeLimited'].includes(row.condition)).map(link),'Check per-player ownership or display conditions before describing equip access.'],
    ['External image checks',gallery.unverifiedAssets,'Review the actual host response or an independent file record.']
  ];
  return rows.filter(([,ids])=>ids.length).map(([label,ids,action])=>'| '+label+' | '+ids.slice(0,5).join(', ')+' | '+action+' |');
}
function markdown(report,before){
  const {roster:r,gallery:g,equipment:e,augments:a,events:v}=report;
  const guns=e.gearLab.pinnedRosterGunChoices;
  const lines=[
    '# CODEX reconciliation report','',
    'The pinned Lycoris list contains '+r.pinnedFeed+' GroupIDs. The seven client additions ('+r.clientAdditions.join(', ')+') bring the reviewed roster to '+r.total+' ships. [Source ledger and reproduction instructions](README.md) · [Exact IDs and discrepancies](report.json).','',
    '| Matched by GroupID | OVERWATCH (pinned feed) | ASCENSION (same feed) | ASCENSION (reviewed roster) |','| --- | ---: | ---: | ---: |',
    ...Object.entries(r.matches).map(([k,n])=>'| '+k+' | '+before.matches[k]+' | '+r.feedMatches[k]+' | '+n+' |'),'',
    'A portrait match means the application declares an image. Gallery coverage requires at least one accepted painting. The profile count includes ID-validated optional detailed-feed records. Slot coverage requires an exact five-slot manifest. Source field presence does not establish mechanics, player ownership, or regional availability.','',
    '## Priority batch','',
    '| GroupID | Previously unmatched fields | Currently unmatched fields |','| --- | --- | --- |',
    ...r.reviewedTargets.map(row=>{
      const gaps=record=>Object.keys(r.matches).filter(k=>!record?.[k]).join(', ')||'None';
      return '| '+row.id+' | '+(r.clientAdditions.includes(row.id)?'Outside pinned feed':gaps(before.reviewedTargets.find(b=>b.id===row.id)))+' | '+gaps(row)+' |';
    }),'',
    '## Open evidence','',
    '- '+r.duplicates.length+' duplicate roster IDs, '+r.factionConflicts.length+' faction disagreements and '+r.listDetailConflicts.length+' list/detail hull or rarity disagreements. See the JSON for the source-specific stats, skills, limit break, retrofit, efficiency and acquisition field gaps.',
    '- '+g.missingSkinIds.length+' of '+g.sourceSkinIds+' source-listed skin IDs on this roster lack a linked painting. '+g.brokenAssets.length+' declared image links are absent from a complete pinned tree. '+g.unverifiedAssets.length+' links require separate host evidence. File listings do not establish live HTTP availability.',
    '- The [SOLSTICE audit](solstice.md) verifies six shipyard portraits, 16 paintings, five background-free variants and the new equipment icon by SHA-256. The earlier [FORGE audit](forge.md) covers Le Terrible META.',
    '- '+gallerySummary(g),
    '- '+e.total+' equipment IDs, '+e.unmatchedEquipmentIcons.length+' without a local icon mapping, '+e.missingDatedDropOrCraftLocation.length+' without a usable route in the May 2 snapshot. The pinned EN client provides '+e.gearLab.recipes+' recipes for '+e.gearLab.targets+' targets across '+e.gearLab.linkedEquipment+' equipment IDs and '+e.gearLab.materials+' materials. '+e.gearLab.firingProfiles+' gun and torpedo profiles have verified firing data.',
    '- Of '+guns.eligible.toLocaleString('en-US')+' eligible gun and slot combinations on the pinned roster, '+guns.outsideDisplay.toLocaleString('en-US')+' across '+Object.keys(guns.outsideDisplayByShip).length+' ships fall outside both display lists. They pass the client slot and hull checks. Shared limits still apply to a complete loadout. [Client rules and exceptions](forge.md#equipment-eligibility).',
    '- '+e.gearLab.selectablePackMaterials+' material IDs have an exact selectable pack, and '+e.gearLab.portSources+' plan or report IDs have a port supply route. The individual random container contents for '+e.gearLab.randomContainerPoolUnverified.length+' components are unverified. Eight T2 reports combine into one T3.',
    '- The Gear Lab confirms craft paths for '+e.gearLab.verifiedCraftsInPreviousGaps.join(', ')+'. '+e.gearLab.withoutEitherRoute.length+' gaps remain across those two original sources alone. [Additional EN acquisition evidence](ascension-gear.md). [FORGE sources and scope](forge.md).',
    '- '+a.identified+' identified augments ('+a.exclusive+' exclusive), plus '+a.announcedOnly.length+' publisher announcements without verified item IDs.',
    '- '+v.total+' event identities and '+v.occurrences+' regional occurrences. Confirmed War Archives: '+v.warArchives.EN+' EN, '+v.warArchives.JP+' JP, '+v.warArchives.CN+' CN. '+Object.entries(v.missing).map(([key,items])=>items.length+' without '+key).join(', ')+'. '+v.contentWithThumbnails+' of '+v.contentItems+' content entries carry their own thumbnail.',
    '- '+v.withheld.join(' '),'',
    '## CARTOGRAPHER encounter coverage','',
    'The roster has '+report.encounters.scenarios.length+' Fleet Lab dossiers across Campaign ('+report.encounters.byMode.campaign+'), Events and War Archives ('+report.encounters.byMode.events+') and Operation Siren ('+report.encounters.byMode.opsi+'). '+report.encounters.ships.length+' ship IDs and '+report.encounters.designTargets.length+' design targets match the existing catalogs. '+(v.total-v.missing.stages.length)+' of '+v.total+' event identities have embedded stage records. The separate [EN permanent archive index](ascension.md) covers 481 chapters across 50 events. [CARTOGRAPHER sources](cartographer.md) · [SOLSTICE chapter coverage](solstice-encounters.md).','',
    '## Review queue','',
    '| Proposed batch | Stable IDs | Evidence needed |','| --- | --- | --- |',
    r.unmatched.slots.length?'| Loadout slots | '+r.unmatched.slots.slice(0,5).join(', ')+' | Match all five positions and mounts to the client GroupID. |':'| Loadout slots | All matched | [ASCENSION slot audit](ascension-slots.md). Recheck incoming ships. |',
    ...galleryQueue(g),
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
    const {LIVE_SHIPS}=await import('../src/live-content.js');
    const pinnedIds=new Set(input.roster.ids);
    const additions=new Map(LIVE_SHIPS.filter(ship=>!pinnedIds.has(ship.sourceId)).map(ship=>[ship.sourceId,ship]));
    const caughtUp=rows.filter(row=>additions.has(row?.id));
    assert.deepEqual(duplicates(caughtUp.map(row=>row.id)),[],'Duplicate client addition in feed');
    for(const row of caughtUp){
      const known=additions.get(row.id);
      assert.deepEqual([row.name,row.hullType,row.rarity],[known.name,known.sourceHull,known.rarity],'Feed conflicts with the reviewed EN client addition');
    }
    const delta=compareFeed(rows.filter(row=>!additions.has(row?.id)),input.roster);
    assert.deepEqual(delta,{invalid:0,duplicates:[],added:[],removed:[],changed:[]},'Current roster differs from reviewed inventory: '+JSON.stringify(delta));
    const {SHIPS}=await import('../src/catalog.js');
    const {normalizeShips,mergeShipCatalog}=await import('../src/remote.js');
    const merged=mergeShipCatalog(SHIPS,normalizeShips(rows));
    const groups=merged.map(ship=>String(ship.sourceId??'')).filter(Boolean);
    assert.deepEqual(missing([...pinnedIds,...additions.keys()],new Set(groups)),[],'Runtime merge dropped a GroupID');
    assert.deepEqual(duplicates(groups),[],'Runtime merge duplicated a GroupID');
    assert.deepEqual(duplicates(merged.map(ship=>ship.id)),[],'Runtime merge duplicated a saved ID');
    console.log('PASS live feed verified:',rows.length,'rows;',pinnedIds.size,'pinned IDs plus',additions.size,'reviewed client addition(s) in the catalog');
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
      assert.equal(report.roster.reviewedTargets.length,new Set([...sources.priorityGroupIds,...report.roster.clientAdditions]).size,'Missing priority GroupID');
      for(const row of report.roster.reviewedTargets){
        assert(Object.keys(report.roster.matches).every(field=>row[field]),'Priority ship lost coverage: '+row.id);
      }
    }
    console.log('PASS reconciled '+report.roster.total+' ship GroupIDs, '+report.equipment.total+' equipment IDs and '+report.events.total+' event identities');
  }
}
