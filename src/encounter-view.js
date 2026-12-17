import {encounter,encounterRoute,acquisitionLinks,designSources,forOccurrence,combatReference} from './encounters.js';
import {client,wiki,logistics} from './encounter-data.js';
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link=(href,text)=>'<a class="text-link" href="'+E(href)+'">'+E(text)+'</a>';
const sourceLink=(href,text)=>'<a class="text-link" target="_blank" rel="noopener noreferrer" href="'+E(href)+'">'+E(text)+' ↗</a>';
const section=(label,body,cls='')=>'<details class="encounter-row '+cls+'"><summary>'+E(label)+'</summary><div>'+body+'</div></details>';
const range=n=>n.length>1?n[0]+'–'+n.at(-1):n[0];
const paragraphs=lines=>lines.map(line=>'<p>'+E(line)+'</p>').join('');
const facts=rows=>'<dl class="encounter-facts">'+rows.map(([key,value])=>
  '<div><dt>'+E(key)+'</dt><dd>'+E(value)+'</dd></div>').join('')+'</dl>';
const stat={level:'Average level',cannon:'Total FP',air:'Total AVI',antiaircraft:'Total AA',torpedo:'Total TRP',dodge:'Total EVA',reload:'Total RLD'};
const hull={2:'CL',3:'CA',4:'BC',5:'BB',6:'CVL',7:'CV',qianpaiquzhu:'DD or vanguard DDG',zhan:'BC or BB',hang:'CVL or CV'};
const restrictions=slots=>slots.filter(Boolean).map(n=>hull[n]).join(', ')||'open';
function entry(e){
  const s=e.stage;
  const levels=s.mobLevels.length?range(s.mobLevels)+(s.sirenLevels?' · Siren '+range(s.sirenLevels):'')+
    (s.eliteLevels?.length?' · Elite '+range(s.eliteLevels):''):'None listed';
  const oil=s.oil?.map(n=>n??'—').join(' / ')||'Unverified';
  const beforeBoss=s.id===1504?'3 fights · first boss':s.opening?s.refresh+' · 5 with opening win':s.refresh+' fights';
  const rows=[['Escort level',levels],['Boss level',s.bosses[0]?.level??(s.id===1504?'130 · Wiki':'Unknown')],
    ['Before boss',beforeBoss],['Oil · Escort / Boss / Sub',s.clearingRefresh===null?'No Clearing Mode record':oil]];
  const checks=Object.entries(s.requirements||{}).map(([key,value])=>stat[key]+' > '+value);
  const fleetRules=(s.slots||[]).flatMap(([main,front],index)=>main.some(Boolean)||front.some(Boolean)?
    ['Fleet '+(index+1)+' slots · Main '+restrictions(main)+' / Vanguard '+restrictions(front)]:[]);
  const conditions=[
    [s.commander?'Commander Lv. '+s.commander+' or higher.':'',e.unlock].filter(Boolean).join(' '),
    s.daily?'Daily clear limit · '+s.daily:'',
    s.clearingRefresh===0?'Clearing Mode spawns only the boss. The fight count above is for progression.':'',
    s.oil?'Caps apply in Clearing Mode. A dash means no verified cap.':'',
    checks.join(' · '),...fleetRules,
    fleetRules.length?(s.activity?'':'Each deployed fleet needs a matching main and vanguard ship. ')+
      'Stat totals span the participating fleets. Role suggestions do not certify entry.':''
  ].filter(Boolean);
  if(s.activity)return facts(rows)+paragraphs(conditions)+
    '<p>See the regional event run for availability and rewards. Specific drop locations and rates remain unverified.</p>';
  return facts(rows)+paragraphs(conditions)+
    '<div class="encounter-observation"><strong>'+(e.drops.source==='archive'?'Archive notes · Client and wiki':'Reported mechanics · Wiki')+'</strong>'+
    paragraphs(['Boss · '+(e.boss||'Identity unverified'),...e.notes])+'</div>';
}
function drops(e){
  const rows=acquisitionLinks(e);
  const choices=rows.filter(x=>x.kind==='ship'),plans=rows.filter(x=>x.kind==='design');
  const list=(label,items)=>items.length?'<h4>'+E(label)+'</h4><ul class="encounter-drops">'+items.map(x=>
    '<li>'+link(x.href,x.name+(x.tech?' T'+x.tech:''))+
    (x.node?'<small>'+E(x.node)+'</small>':'')+
    (x.design?'<small>Design #'+x.design+' · '+x.quantity+' to craft</small>':'')+'</li>').join('')+'</ul>':'';
  const awards=rows.filter(x=>x.kind==='guaranteed').map(x=>'<p class="encounter-award"><strong>Guaranteed after '+x.clears+' clears of '+E(e.stage.code)+'</strong> · '+link(x.href,x.name)+' · One claim, separate from random drops.</p>').join('');
  const shop=rows.filter(x=>x.kind==='shop').map(x=>'<p><strong>Historical shop</strong> · '+link(x.href,x.name)+' · '+E(x.text)+'</p>').join('');
  const count=(items,noun)=>items.length?' · '+items.length+' '+noun+(items.length===1?'':'s'):'';
  return awards+shop+section('Possible drops'+count(choices,'ship')+count(plans,'design'),
    '<p>'+(e.historical?'Historical run only. ':'')+
    (e.drops.source==='archive'?'Selected archive highlights from the regional client.':'Reported by the wiki for this run or difficulty.')+
    ' Drop rates are unknown.'+(plans.length?' Equipment entries are design plans.':'')+'</p>'+
    list('Ships',choices)+list('Equipment designs',plans),'encounter-loot');
}
function siren(e){
  const z=e.zone;
  return facts([['Corrosion',z.corrosion],['Base entry',z.ap+' AP'],['Enemy Lv. · Wiki',e.levels||'Unverified'],['Boss armor · Wiki',e.armor||'Unverified']])+
    '<div class="encounter-observation"><strong>'+(e.pages.length?'Reported mechanics · Wiki':'Client scope')+'</strong>'+
    paragraphs(e.notes)+'</div>'+
    section('Adaptive tuning, shops and reset',
      '<h4>Enemy tuning · '+E(logistics.tuning.join(' / '))+'</h4><p>'+
      (e.tuning?E(e.tuning.join(' / '))+' · '+(e.tuningScope?E(e.tuningScope)+' · ':'')+'Community observations.':'No verified values for this variant.')+
      ' Offense affects enemy attack, Survivability affects enemy durability and Tactics affects healing. These values do not predict your damage.</p>'+
      '<h4>Resupply</h4><p>'+E(logistics.ports.join(' · '))+'. Before the first monthly reset the wiki reports rotating stock every three days. After that reset, clearing zones unlocks more stock.</p>'+
      '<p>Example listing · '+E(logistics.example.item)+' · '+logistics.example.cost+' '+E(logistics.example.currency)+'. Current stock is unknown.</p>'+
      '<h4>Monthly reset</h4><p>After story Chapter 4, the first server reset of each month resets secured zones, AP and adaptive tuning. Some supplies convert to vouchers. The Operation Siren Data Logger costs 5,000 oil in the reset shop.</p>');
}
function sources(e){
  const base='https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/';
  const table=(path,caption,region=e.region)=>sourceLink(base+(e.revision||client[region])+'/'+region+'/'+path+'.lua',caption);
  const links=e.pages.map(title=>sourceLink('https://azurlane.koumakan.jp/w/index.php?oldid='+wiki[title],title+' · r'+wiki[title]));
  let ids=e.id;
  if(e.stage?.id){
    const s=e.stage;
    ids+=' · Stage '+s.id+' · Map '+s.map+' · Boss expedition '+(s.bosses.map(x=>x.id).join(', ')||'unverified');
    if(s.opening)ids+=' · Opening '+s.opening.id+' (Lv. '+s.opening.level+')';
    links.unshift(table('sharecfgdata/chapter_template',e.region+' stages'),table('sharecfgdata/chapter_template_loop','Clearing Mode'),table('sharecfgdata/expedition_data_template','Expeditions'));
    if(s.activity){
      ids+=' · Activity '+s.activity;
      links.push(table('sharecfg/expedition_data_by_map','Event maps'),table('model/vo/chapter','Entry and oil rules'),
        table('model/const/attributetype','Stat checks'),table('model/const/shiptype','Ship groups'));
    }else if(e.run)links.push(table('sharecfg/re_map_template',e.region+' archive'));
  }
  if(e.zone){
    ids+=' · Zone '+e.zone.id+' · Template '+e.zone.template+' · Base level '+e.zone.baseLevel+' (individual enemy levels vary)';
    links.unshift(table('sharecfg/world_chapter_random','Zones'),table('sharecfgdata/world_chapter_template','Maps'),table('sharecfg/world_item_data_template','Tuning'),table('sharecfg/world_goods_data','Shop'),table('sharecfgdata/gametip','Reset'));
    if(!e.pages.length)links.push(sourceLink('https://azurlane.koumakan.jp/w/index.php?oldid='+wiki['Operation Siren'],'Operation Siren · Logistics'));
  }
  if(e.drops?.designs.length)links.push(table('sharecfg/compose_data_template','EN design IDs','EN'));
  return section('Sources and limits','<p>'+E(ids)+'</p><p>'+
    (e.historical?'Archived wiki report. The permanent client map is separate.':e.region+' client fields supply the map values.'+(e.pages.length?' Wiki observations are labeled separately.':''))+
    ' Attack timing, full wave behavior and clear rates remain unverified.</p><div class="encounter-links">'+links.join('')+'</div>');
}
const highlights=new Map([
  ['campaign',[['en-campaign-10304','3-4 Hard'],['en-campaign-1504','15-4'],['en-campaign-1601','16-1']]],
  ['events',[['en-event-2080001','To You, My Hero · EN A1'],['en-archive-2200134','Virtual Tower · SP4'],['en-archive-2100016','Visitors Dyed in Red · D3']]],
  ['opsi',[['en-opsi-11','Caribbean Sea A'],['en-opsi-30001','Stronghold'],['en-opsi-43012','Arbiter · Hard']]]
]);
export function encounterHighlights(mode){
  const choices=highlights.get(mode);
  return choices?'<nav class="encounter-links encounter-shortcuts" aria-label="Featured encounters"><strong>Encounter intelligence</strong>'+
    choices.map(([id,title])=>link(encounterRoute(id),title)).join('')+'</nav>':'';
}
export function renderEncounter(id,mode){
  const e=encounter(id,mode);
  if(!e)return '';
  const run=e.run?link('#/events/'+e.run.event+'?occurrence='+e.run.occurrence,'View event run'):'';
  return '<section class="encounter" data-encounter="'+e.id+'" aria-labelledby="encounter-title">'+
    '<div class="encounter-head"><div><div class="eyebrow">'+E(e.region+' / '+e.variant+' / '+(e.historical?'Historical · ended':'Encounter intelligence'))+'</div>'+
    '<h3 id="encounter-title" tabindex="-1">'+E(e.zone?e.zone.name:e.stage.code+' · '+e.stage.name)+'</h3></div>'+
    '<div class="encounter-links">'+run+link(encounterRoute(e.id),'Permalink')+'</div></div>'+
    (e.zone?siren(e):entry(e)+(e.drops?drops(e):''))+sources(e)+'</section>';
}
export function eventEncounterLinks(eventId,run){
  const rows=forOccurrence(eventId,run);
  return rows.length?'<div class="encounter-links encounter-links-panel">'+rows.map(e=>link(encounterRoute(e.id),'Fleet Lab · '+e.label)).join('')+'</div>':'';
}
export function equipmentEncounterLinks(id){
  const rows=designSources(id);
  return rows.length?'<div class="encounter-links-panel"><strong>Design plans · possible drops</strong><div class="encounter-links">'+
    rows.map(e=>link(encounterRoute(e.id),e.label+(e.historical?' · Ended':''))).join('')+'</div></div>':'';
}
export function combatEncounterLink(id,mode){
  const ref=combatReference(id,mode);
  return ref?'<p class="encounter-combat">Fleet Lab · '+link(encounterRoute(id),ref.label)+
    (ref.armor?' · Wiki reports '+E(ref.armor)+' boss armor.':' · Target armor unverified.')+
    ' This comparison uses your inputs. The encounter is not simulated.</p>':'';
}
