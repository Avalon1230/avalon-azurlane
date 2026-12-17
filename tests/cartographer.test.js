import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ENCOUNTERS,encounter,encounterRoute,parseEncounterRoute,forOccurrence,acquisitionLinks,designSources,combatReference} from '../src/encounters.js';
import {client,wiki,archives,logistics,heroClient,heroChapters} from '../src/encounter-data.js';
import {renderEncounter,combatEncounterLink,eventEncounterLinks,encounterHighlights} from '../src/encounter-view.js';
import {SCENARIOS,suggestFleet,recipe,gearAdvisories} from '../src/fleet-suggest.js';
import {renderSuggestedFleet} from '../src/fleet-suggest-view.js';
import {createCombatScenario} from '../src/combat-scenario.js';
import {SHIPS,MODES} from '../src/catalog.js';
import {assignShip,createWorkspace} from '../src/domain.js';
import {validateEventCatalog,normalizeEventFilters} from '../src/events.js';
import {renderEventDetail} from '../src/events-view.js';
import {renderEquipmentAcquisition} from '../src/equipment-acquisition.js';

const json=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const catalog=json('data/events/catalog.json');
const inventory=json('docs/reconciliation/inventory.json');
const tower=catalog.events.find(e=>e.id==='virtual-tower');
const campaign=id=>encounter('en-campaign-'+id);
const zone=id=>encounter('en-opsi-'+id);
const links=id=>acquisitionLinks(encounter(id));

test('67 stable encounter URLs select exactly one mode, preserving the legacy options',()=>{
  assert.equal(new Set(ENCOUNTERS.map(e=>e.id)).size,67);
  assert.equal(ENCOUNTERS.length,67);
  for(const [mode,legacy,n] of [['campaign',['ch15','ch16','general'],6],['events',['event'],52],['opsi',['sectors','bosses'],9]]){
    const entries=ENCOUNTERS.filter(e=>e.mode===mode);
    assert.equal(entries.length,n);
    assert.deepEqual(SCENARIOS[mode].map(s=>s.id),[...legacy,...entries.map(e=>e.id)]);
    for(const e of entries){
      assert.equal(parseEncounterRoute(encounterRoute(e.id)),e);
      assert.equal(encounter(e.id,'meta'),null);
      assert.deepEqual(recipe(mode,e.id),recipe(mode,e.role));
      assert.deepEqual(gearAdvisories(mode,e.id),gearAdvisories(mode,e.role));
      assert.ok(renderEncounter(e.id,mode).includes('data-encounter="'+e.id+'"'));
    }
    for(const [,hash] of encounterHighlights(mode).matchAll(/href="([^"]+)"/g))assert.equal(parseEncounterRoute(hash).mode,mode);
  }
  assert.equal(encounterHighlights('meta'),'');
});

test('unknown, malformed and cross-mode scenarios never become encounter evidence',()=>{
  for(const id of ['unknown','toString','__proto__','en-campaign-304&x=y','en-campaign-304?','ch15','%22','"><img>']){
    assert.equal(parseEncounterRoute('#/fleet?scenario='+id),null);
    assert.equal(encounterRoute(id),null);
    assert.equal(renderEncounter(id,'campaign'),'');
    assert.equal(combatReference(id,'boss'),null);
  }
  assert.throws(()=>recipe('constructor','x'),/Unsupported/);
  assert.throws(()=>recipe('campaign','en-opsi-11'),/Unknown scenario/);
  assert.equal(renderEncounter('en-campaign-304','opsi'),'');
  assert.deepEqual(forOccurrence(undefined,{}),[]);
  assert.deepEqual(forOccurrence('virtual-tower',null),[]);
});

test('campaign 3-4 keeps normal and Hard progression, locked slots and clearing rules separate',()=>{
  const a=campaign(304),b=campaign(10304);
  assert.deepEqual([a.stage.previous,a.stage.commander,a.stage.bosses[0].level,a.stage.clearingRefresh],[[303],20,33,3]);
  assert.deepEqual([b.stage.normalChapter,b.stage.commander,b.stage.bosses[0].level,b.stage.clearingRefresh],[3,25,53,0]);
  assert.deepEqual(b.stage.requirements,{level:40,antiaircraft:250,air:300});
  assert.equal(a.stage.oil,null);
  assert.equal(b.stage.oil,null);
  const html=renderEncounter(b.id);
  assert.match(html,/Total AA &gt; 250/);
  assert.match(html,/DD or vanguard DDG/);
  assert.match(html,/all stars in normal Chapter 3/);
  assert.match(html,/Clearing Mode spawns only the boss/);
  assert.doesNotMatch(renderEncounter(a.id),/all stars|only the boss|Total AA/);
  for(const e of [a,b]){
    const ships=acquisitionLinks(e).filter(x=>x.kind==='ship');
    assert.equal(ships.length,27);
    assert.deepEqual(ships.filter(x=>x.node==='Boss only').map(x=>x.id),['30701','30702']);
    assert(!ships.some(x=>x.name==='Ayanami'));
  }
});

test('12-4 Hard retains the boss cap without labeling missing caps free',()=>{
  const normal=campaign(1204),hard=campaign(11204);
  assert.deepEqual(normal.stage.oil,[42,55,17]);
  assert.deepEqual(hard.stage.oil,[null,59,null]);
  assert.deepEqual(hard.stage.requirements,{level:110,torpedo:2400,antiaircraft:3700});
  assert.equal(hard.stage.bosses[0].level,125);
  assert.equal(normal.stage.bosses[0].level,114);
  assert.match(renderEncounter(hard.id),/— \/ 59 \/ —/);
  assert.match(renderEncounter(hard.id),/BC or BB/);
  assert.match(renderEncounter(hard.id),/Total TRP &gt; 2400/);
  assert.equal(hard.drops.ships.find(s=>s.id==='30314').node,'Boss only');
});

test('15-4 multi-boss observations and 16-1 opening support remain distinct from the raw refresh field',()=>{
  const late=campaign(1504),opening=campaign(1601);
  assert.equal(late.stage.refresh,7);
  assert.deepEqual(late.stage.bosses,[]);
  assert.match(renderEncounter(late.id),/three escort fleets.*two more.*one more/);
  assert.match(renderEncounter(late.id),/130 · Wiki/);
  assert.equal(late.drops.ships.find(s=>s.id==='10231').node,'Boss only');
  assert.deepEqual(opening.stage.previous,[1504]);
  assert.deepEqual(opening.stage.opening,{id:160022,level:129});
  assert.equal(opening.stage.refresh,6);
  assert.match(renderEncounter(opening.id),/from six battles to five/);
  assert.deepEqual(opening.stage.oil,[47,63,18]);
});

test('regional Virtual Tower archive tables identify SP4 and distinguish three acquisition records',()=>{
  for(const region of ['EN','JP','CN']){
    const run=tower.occurrences.find(o=>o.region===region&&o.kind==='war-archives');
    const [e]=forOccurrence(tower.id,run);
    assert.equal(e.id,region.toLowerCase()+'-archive-2200134');
    assert.equal(e.stage.code,'SP4');
    assert.equal(archives[region+'-2200134'].archive,38);
    assert.deepEqual(e.stage.sirenLevels,[79]);
    assert.deepEqual(e.stage.oil,[20,30,15]);
    const [ship,design,award]=links(e.id);
    assert.deepEqual([ship.kind,ship.id,ship.rate,ship.node],['ship','60107',null,undefined]);
    assert.deepEqual([design.kind,design.design,design.id,design.quantity],['design',11048,95640,15]);
    assert.deepEqual([award.kind,award.ship,award.clears],['guaranteed','60107',60]);
    assert.equal(award.href,ship.href);
    assert.match(renderEncounter(e.id),/60 clears of SP4/);
    assert.doesNotMatch(renderEncounter(e.id),/Historical shop|Boss only/);
    assert.deepEqual(forOccurrence(tower.id,{...run,region:'XX'}),[]);
    assert.deepEqual(forOccurrence(tower.id,{...run,kind:'rerun'}),[]);
    assert.deepEqual(forOccurrence('visitors-dyed-in-red',run),[]);
  }
});

test('limited SP4 runs reference only their own history and never inherit an archive award',()=>{
  for(const run of tower.occurrences.filter(o=>o.kind!=='war-archives')){
    const entries=forOccurrence(tower.id,run);
    assert.equal(entries.length,run.region==='EN'?1:0);
    if(!entries.length)continue;
    const [e]=entries,html=renderEncounter(e.id);
    assert.equal(e.id,'en-virtual-tower-'+(run.kind==='original'?2022:2024)+'-sp4');
    assert.ok(links(e.id).every(x=>x.historical&&x.kind!=='guaranteed'));
    assert.equal(links(e.id).find(x=>x.kind==='shop').id,'60107');
    assert.match(html,/Historical shop/);
    assert.equal(html.includes('March 27, 2024'),run.kind==='rerun');
    assert.doesNotMatch(html,/60 clears|regional archive table/);
    assert.equal(combatReference(e.id,'boss').evidenceClass,'wiki-observation');
  }
});

test('Visitors Dyed in Red assigns the archive award and design only to D3',()=>{
  const b=encounter('en-archive-2100006'),d=encounter('en-archive-2100016');
  assert.deepEqual([b.stage.code,d.stage.code],['B3','D3']);
  assert.deepEqual(links(b.id).map(x=>x.id),['30706']);
  assert.equal(b.stage.oil,null);
  assert.deepEqual(d.stage.oil,[35,47,16]);
  assert.deepEqual(d.stage.requirements,{level:86,cannon:1350,antiaircraft:2500});
  assert.deepEqual(d.drops.awards,[{ship:'30706',clears:60}]);
  assert.deepEqual(links(d.id).filter(x=>x.kind==='design').map(x=>[x.design,x.href]),[[11033,'#/equipment/38240']]);
  assert.deepEqual(designSources(38240).map(e=>e.id),[d.id]);
  assert.doesNotMatch(renderEncounter(b.id),/60 clears|11033/);
});

test('every regional encounter link has a matching catalog run and immutable source',()=>{
  const pins=json('docs/reconciliation/encounter-sources.json');
  assert.deepEqual(validateEventCatalog(catalog),[]);
  assert.equal(catalog.events.length,106);
  assert.equal(catalog.events.flatMap(e=>e.occurrences).length,321);
  assert.equal(Object.keys(catalog.sources).length,138);
  for(const e of ENCOUNTERS){
    const html=renderEncounter(e.id);
    const revision=e.revision||client[e.region];
    if(!e.historical)assert(html.includes(revision));
    for(const title of e.pages){
      assert.equal(wiki[title],pins.wiki[title].revision);
      assert(html.includes('oldid='+wiki[title]));
    }
    if(!e.run)continue;
    const event=catalog.events.find(x=>x.id===e.run.event),run=event.occurrences.find(x=>x.id===e.run.occurrence);
    assert(eventEncounterLinks(event.id,run).includes(encounterRoute(e.id)));
    if(!e.historical)assert(event.stages.some(s=>s.encounter?.id===e.id&&s.occurrenceIds.includes(run.id)));
    assert.equal(catalog.sources[e.sourceId||'cartographer-'+e.region.toLowerCase()].revision,revision);
  }
  assert.doesNotMatch(renderEventDetail({catalog,eventId:tower.id,occurrenceId:'invalid',filters:normalizeEventFilters()}),/fleet\?scenario=/);
});

test('To You, My Hero binds 15 chapter records on six maps independently in every region',()=>{
  const event=catalog.events.find(e=>e.id==='to-you-my-hero');
  assert.deepEqual(heroClient,json('docs/reconciliation/solstice-encounters.json').client);
  assert.deepEqual(Object.values(heroChapters).map(s=>s.code),
    ['A1','A2','A3','B1','B2','B3','C1','C2','C3','D1','D2','D3','SP','EXTRA','EXTRA']);
  assert.equal(event.stages.length,45);
  for(const region of ['EN','JP','CN']){
    const run=event.occurrences.find(o=>o.region===region);
    const entries=forOccurrence(event.id,run);
    assert.equal(entries.length,15);
    assert.deepEqual([...new Set(entries.map(e=>e.stage.map))],[2080001,2080002,2080011,2080012,2080025,2080026]);
    assert.deepEqual([...new Set(entries.map(e=>e.stage.activity))],[51211,51212]);
    assert.deepEqual(forOccurrence(event.id,{...run,kind:'war-archives'}),[]);
    assert.deepEqual(forOccurrence(event.id,{...run,region:region==='EN'?'CN':'EN'}),[]);
    const html=renderEventDetail({catalog,eventId:event.id,occurrenceId:run.id,filters:normalizeEventFilters()});
    for(const e of entries){
      const stage=event.stages.find(s=>s.encounter.id===e.id);
      assert.equal(stage.name,e.stage.code+' · '+heroChapters[e.stage.id].names[region]);
      assert.equal(stage.difficulty,e.stage.difficulty);
      assert.equal(stage.description,'Map '+e.stage.map+' · Chapter '+e.stage.id+' · Activity '+e.stage.activity);
      assert.deepEqual(stage.encounter.sourceIds,['solstice-'+region.toLowerCase()]);
      assert(html.includes(encounterRoute(e.id)));
      assert.deepEqual(acquisitionLinks(e),[]);
      assert.equal(combatReference(e.id,'boss').armor,null);
      const dossier=renderEncounter(e.id);
      assert.match(dossier,/drop locations and rates remain unverified/);
      assert(!dossier.includes(client[region]));
      assert(!dossier.includes('undefined'));
      assert.doesNotMatch(dossier,/Wiki|archive|Guaranteed|Historical|possible drops|Test AI Ship/i);
    }
  }
});

test('To You, My Hero preserves strict entry checks, daily SP and separate EXTRA expeditions',()=>{
  const stage=n=>encounter('en-event-'+n);
  const html=n=>renderEncounter(stage(n).id);
  assert.deepEqual(stage(2080001).stage.mobLevels,[21,22,23]);
  assert.deepEqual(stage(2080001).stage.eliteLevels,[24]);
  assert.match(html(2080023),/Total RLD &gt; 800/);
  assert.doesNotMatch(html(2080023),/Fleet 2 slots/);
  assert.deepEqual(stage(2080026).stage.oil,[35,47,16]);
  assert.deepEqual(stage(2080026).stage.bosses,[{id:2083213,level:105}]);
  assert.match(html(2080026),/Clear B2 or D2/);
  assert.match(html(2080026),/Total EVA &gt; 800/);
  assert.match(html(2080026),/Main CVL or CV/);
  assert.match(html(2080041),/Clear D3/);
  assert.match(html(2080041),/Daily clear limit · 1/);
  assert.match(html(2080041),/Average level &gt; 110/);
  assert.deepEqual(stage(2080041).stage.eliteLevels,[]);
  assert.doesNotMatch(html(2080041),/Fleet 1 slots|Siren 1|Elite 1/);
  for(const [id,boss,label] of [[2080051,2085001,'Unranked'],[2080052,2085002,'Hard']]){
    assert.deepEqual(stage(id).stage.bosses,[{id:boss,level:125}]);
    assert.equal(stage(id).stage.clearingRefresh,null);
    assert(stage(id).label.endsWith('EXTRA · '+label));
    assert.match(html(id),/Clear SP/);
    assert.doesNotMatch(html(id),/Daily clear|Clearing Mode spawns only the boss/);
  }
});

test('SOLSTICE stage links cannot inherit older client pins or another regional run',()=>{
  for(const change of [
    (s,c)=>{c.sources['solstice-en'].revision=client.EN;},
    s=>s.encounter.sourceIds=['cartographer-en'],
    s=>s.encounter.sourceIds=['solstice-cn'],
    s=>s.occurrenceIds=['to-you-my-hero-jp-original-20261216']
  ]){
    const copy=structuredClone(catalog);
    change(copy.events.find(e=>e.id==='to-you-my-hero').stages.find(s=>s.regions[0]==='EN'),copy);
    assert(validateEventCatalog(copy).some(error=>error.includes('exact regional stage')));
  }
});

test('catalog validation rejects swapped stages, regional sources and mismatched evidence',()=>{
  for(const change of [
    s=>s.encounter.id='en-archive-2100016',s=>s.name='D3',s=>s.regions=['JP'],
    s=>s.encounter.sourceIds=['cartographer-cn'],s=>s.encounter.evidenceClass='wiki-observation',
    s=>s.occurrenceIds=['virtual-tower-en-war-archives-20250320']
  ]){
    const copy=structuredClone(catalog);
    change(copy.events.find(e=>e.id==='visitors-dyed-in-red').stages[0]);
    assert(validateEventCatalog(copy).some(error=>error.includes('exact regional stage')));
  }
});

test('every possible drop resolves to an exact catalog target with unknown odds',()=>{
  const all=ENCOUNTERS.flatMap(acquisitionLinks);
  assert.ok(all.every(link=>link.rate===null&&link.name));
  const possible=kind=>all.filter(x=>x.kind===kind);
  assert.equal(new Set(possible('ship').map(s=>s.id)).size,70);
  assert.equal(new Set(possible('design').map(s=>s.id)).size,26);
  assert.equal(possible('guaranteed').length,4);
  for(const s of [...possible('ship'),...possible('shop'),...possible('guaranteed')]){
    assert(inventory.roster.ids.includes(s.ship||s.id));
    assert.equal(s.href,'#/ships/'+(s.ship||s.id));
  }
  for(const d of possible('design')){
    assert(inventory.equipment.ids.includes(String(d.id)));
    assert.equal(d.href,'#/equipment/'+d.id);
    assert(d.design&&d.quantity>0&&d.tech>0);
  }
  assert.equal(renderEncounter('en-archive-2100006').includes('0 designs'),false);
});

test('equipment links use target IDs and stay available when the optional drop feed fails',()=>{
  const html=source=>renderEquipmentAcquisition({source,sourceId:'95640'},{status:'error'});
  for(const source of ['forge-client','fernando']){
    assert.match(html(source),/en-virtual-tower-2022-sp4/);
    assert.match(html(source),/cn-archive-2200134/);
    assert.match(html(source),/Ended/);
  }
  assert.doesNotMatch(html('unknown'),/fleet\?scenario=/);
  assert.deepEqual(designSources(11048),[]);
  assert.deepEqual(designSources('2440').map(e=>e.id),['en-campaign-304','en-campaign-10304']);
  assert.deepEqual(designSources('2440x'),[]);
});

test('Operation Siren secured maps retain separate AP costs and no inferred enemy ranges',()=>{
  for(const [id,cost,corrosion,tuning] of [[11,80,6,[99,108,99]],[14,40,4,[46,48,44]]]){
    const open=zone(id),safe=zone(id+1000);
    assert.equal(open.zone.corrosion,corrosion);
    assert.equal(open.zone.ap,cost);
    assert.equal(safe.zone.ap,cost/2);
    assert.notEqual(open.zone.template,safe.zone.template);
    assert.deepEqual(open.tuning,tuning);
    assert.equal(safe.tuning,undefined);
    assert.equal(safe.levels,undefined);
    assert.match(renderEncounter(safe.id),/No verified values for this variant/);
    assert.deepEqual(acquisitionLinks(safe),[]);
  }
  assert.deepEqual(logistics.ports,['NY City','Liverpool','Gibraltar','St. Petersburg']);
  assert.deepEqual(logistics.example,{item:'R2 Coordinate Logger',cost:1000,currency:'Operation Supply Coins'});
  assert.match(renderEncounter(zone(11).id),/Current stock is unknown/);
  assert.match(renderEncounter(zone(14).id),/5,000 oil/);
});

test('Abyssal, stronghold, normal, hard and practice do not inherit each other’s mechanics',()=>{
  assert.equal(zone(20016).zone.ap,100);
  assert.equal(zone(30001).zone.ap,200);
  assert.deepEqual(zone(20016).tuning,[135,135,135]);
  assert.deepEqual(zone(30001).tuning,[144,144,144]);
  assert.match(renderEncounter(zone(30001).id),/Final boss only/);
  assert.match(renderEncounter(zone(43012).id),/Corrosive Haze/);
  assert.match(renderEncounter(zone(30001).id),/Four minibosses/);
  assert.match(renderEncounter(zone(43002).id),/without losing boss progress/);
  assert.match(renderEncounter(zone(43012).id),/Leaving restores/);
  assert.equal(zone(43012).zone.baseLevel,122);
  assert.equal(zone(43012).levels,'130');
  assert.deepEqual(zone(43012).tuning,[156,156,156]);
  assert.doesNotMatch(renderEncounter(zone(43020).id),/Hermit|Heavy|156|Leaving restores/);
  assert.equal(combatReference(zone(43020).id,'opsi').armor,null);
  assert.equal(combatReference(zone(43012).id,'opsi').armor,'Heavy');
});

test('combat comparisons isolate encounter context and never set assumptions from a reference',()=>{
  const session=createCombatScenario();
  const pick=(id,mode='general')=>session.select('40303',0,mode,id);
  const first=pick('en-opsi-43012');
  assert.deepEqual(first,{encounterId:'en-opsi-43012'});
  first.armor='Light';
  assert.equal(pick('en-opsi-43012'),first);
  assert.deepEqual(pick('en-opsi-43002'),{encounterId:'en-opsi-43002'});
  assert.deepEqual(pick('en-opsi-43002','boss'),{});
  assert.deepEqual(pick('en-campaign-304','opsi'),{});
  assert.deepEqual(pick('missing'),{});
  assert.equal(combatReference('en-campaign-304','mobbing').armor,null);
  assert.equal(combatReference('en-opsi-43012','general').modeled,false);
  assert.match(combatEncounterLink('en-opsi-43012','opsi'),/uses your inputs/);
  assert.equal(combatEncounterLink('en-opsi-43012','mobbing'),'');
});

test('encounter previews preserve the workspace, owned list and existing picks, and cannot cross scenarios',()=>{
  const mode=MODES.find(m=>m.id==='campaign');
  const workspace=assignShip(createWorkspace(mode.id),'mob','vanguard-1','lyc-70213');
  const before=structuredClone(workspace);
  const options={scenario:'en-campaign-1504',ownedOnly:true,ownedIds:[]};
  const preview=suggestFleet({modeId:mode.id,ships:SHIPS,workspace,...options});
  assert.deepEqual(preview.plan,before);
  assert.equal(preview.locked[0].shipId,'lyc-70213');
  assert.equal(preview.changes.length,0);
  assert.deepEqual(workspace,before);
  assert.deepEqual(options.ownedIds,[]);
  const panel=scenario=>renderSuggestedFleet({mode,workspace,ships:SHIPS,options:{...options,scenario},preview});
  assert.match(panel(options.scenario),/Review suggested fleet/);
  assert.doesNotMatch(panel('en-campaign-1601'),/Review suggested fleet/);
  assert.doesNotMatch(panel('stale'),/Review suggested fleet/);
});
