/** Encounter facts stay separate from the qualitative roles used by Fleet Lab. */
import {chapters,archives,sectors,reportedShips,reportedEquipment,gear,shipNames,heroClient,heroChapters} from './encounter-data.js';

const campaignNotes={
  '3-4':{boss:'Hiryuu',bossOnly:['30701','30702'],prior:'3-3',
    notes:['Akagi and Kaga are reported only at the boss node. Each requires its own drop.']},
  '12-4':{boss:'Choukai and Maya',bossOnly:['30314'],prior:'12-3',
    notes:['Two heavy cruisers share the boss encounter. Choukai is a possible boss drop.']},
  '15-4':{boss:'Zuikaku → Wakatsuki and Hatsuzuki → Zuikaku',bossOnly:['10231'],prior:'15-3',role:'ch15',
    notes:['Three boss fights are reported at Lv. 130. Defeat three escort fleets before the first boss, two more after that fight and one more after the second. The client’s single refresh field cannot describe this sequence.',
      'Light fleets can field submarines. Both special aviation fleets must fall to end the extra air support. A fleet that defeats a boss receives Data Analyzed until the other fleet defeats one.',
      'In Clearing Mode the special aviation fleets become ordinary large air formations and the Data Analyzed penalty is absent.']},
  '16-1':{boss:'Atago',bossOnly:[],prior:'15-4',role:'ch16',
    notes:['Defeating the opening enemy with the submarine support fleet reduces the reported boss requirement from six battles to five.',
      'Poor visibility conceals both sides at the start. Light fleets can contain submarines. Fog of War and land bases belong to later maps.']}
};
function reportedDrops(group,bossOnly){
  return {ships:reportedShips[group].map(id=>({id,node:bossOnly.includes(id)?'Boss only':null})),
    designs:reportedEquipment[group.replace(' Hard','')].map(id=>({id,node:group==='Virtual Tower'&&id===95640?'Boss or Siren':null})),
    awards:[],source:'wiki'};
}
function campaign(id){
  const stage=chapters['EN-'+id],hard=!!stage.normalChapter,variant=hard?'Hard':'Normal';
  const {boss,bossOnly,prior,notes,role='general'}=campaignNotes[stage.code];
  const pages=[stage.code,...(role==='general'?[]:['Chapter '+stage.map]),...(hard?['Combat']:[])];
  return {id:'en-campaign-'+id,mode:'campaign',region:'EN',variant,stage,role,boss,notes,pages,
    label:stage.code+' · '+variant+' · '+stage.name,
    unlock:hard?'Clear all stages and earn all stars in normal Chapter '+stage.normalChapter+'.':'Clear '+prior+'.',
    drops:reportedDrops(stage.code+(hard?' Hard':''),bossOnly)};
}

const tower='virtual-tower',visitors='visitors-dyed-in-red';
function archive(region,id,prior,variant){
  const key=region+'-'+id,stage=chapters[key],record=archives[key];
  const sp=record.archive===38,event=sp?tower:visitors;
  return {id:region.toLowerCase()+'-archive-'+id,region,mode:'events',role:'event',variant,stage,
    label:region+' · '+(sp?'Virtual Tower':'Visitors Dyed in Red')+' · '+stage.code+' · Archive',
    run:{event,occurrence:event+'-'+region.toLowerCase()+'-war-archives-'+(sp?'20250320':'20190926'),kind:'war-archives'},
    unlock:'Use Data Keys after clearing '+prior+'.',boss:sp?null:'Akagi and Kaga',
    pages:['War Archives',sp?'Virtual Tower':'Visitors Dyed in Red Rerun'],
    notes:sp?['The wiki’s archive index lists B3/D3 for Pompeo Magno. The regional archive table lists SP4 for both the possible ship drop and the separate clear reward. No B3/D3 route is inferred.',
      'The archive lists the stage but does not specify a drop node. The limited runs had their own shop points and daily SP rules.']:
      ['The archived map uses its own requirements. The EN rerun’s original entry values do not carry over.'],
    drops:{source:'archive',ships:record.ships.map(id=>({id})),designs:record.equipment.map(id=>({id})),awards:record.awards}};
}
function historical(rerun){
  const kind=rerun?'rerun':'original',year=rerun?2024:2022;
  return {id:'en-virtual-tower-'+year+'-sp4',region:'EN',mode:'events',role:'event',variant:rerun?'Rerun':'Original',
    label:'EN · Virtual Tower · SP4 · '+year+(rerun?' rerun':' original'),
    run:{event:tower,occurrence:tower+'-en-'+kind+'-'+(rerun?'20240314':'20220324'),kind},
    historical:true,pages:['Virtual Tower'],boss:null,
    // Virtual Tower revision 271217 describes SP4 for both limited runs. It is not a current client stage.
    stage:{name:'A Strange Place',code:'SP4',mobLevels:[76,77,78],sirenLevels:[79],bosses:[{level:80}],refresh:5,oil:[20,30,15]},
    notes:['SP4 was the fourth normal map. The daily SP challenge was a separate stage. No archive clear award applies to this limited run.'],
    shop:{id:'60107',text:rerun?'The EN exchange closed March 27, 2024 at 23:59 server time.':'Virtual Credits were redeemable in the original event shop.'},
    drops:reportedDrops('Virtual Tower',['60107'])};
}
function toYouMyHero(region,{names,...stage}){
  const server=region.toLowerCase(),event='to-you-my-hero';
  const prior=stage.previous.map(n=>heroChapters[n].code);
  const label=stage.code==='EXTRA'?stage.difficulty:stage.code;
  return {id:server+'-event-'+stage.id,region,mode:'events',role:'event',variant:stage.difficulty,
    sourceId:'solstice-'+server,revision:heroClient[region],stage:{...stage,name:names[region]},
    label:region+' · To You, My Hero · '+label,
    run:{event,occurrence:event+'-'+server+'-original-20261216',kind:'original'},
    unlock:prior.length?'Clear '+prior.join(' or ')+'.':'',pages:[]};
}
function operation(id,variant,observation={}){
  const zone=sectors[id];
  return {id:'en-opsi-'+id,mode:'opsi',region:'EN',variant,zone,pages:['Operation Siren'],
    label:zone.name+(id===11||id===14?' · Explore':id===20016?' · C6':id===30001?' · Stronghold':''),
    role:id>=20000?'bosses':'sectors',...observation};
}
const hermit={boss:'The Hermit IX',armor:'Heavy',levels:'130',tuning:[156,156,156]};
const haze='Corrosive Haze slows ships and reduces accuracy while they are inside it.';
export const ENCOUNTERS=Object.freeze([
  ...[304,10304,1204,11204,1504,1601].map(campaign),
  historical(false),historical(true),
  ...['EN','JP','CN'].map(region=>archive(region,2200134,'SP3','War Archives')),
  archive('EN',2100006,'B2','War Archives · Normal'),archive('EN',2100016,'D2','War Archives · Hard'),
  ...Object.keys(heroClient).flatMap(region=>Object.values(heroChapters).map(stage=>toYouMyHero(region,stage))),
  operation(11,'Explorable',{levels:'112–118',tuning:[99,108,99],notes:['The corrosion 6 table lists ten escort fleets and three bosses.']}),
  operation(1011,'Secured',{notes:['The client links this secured map to sector 11. First-clear rewards are outside this record.']}),
  operation(14,'Explorable',{levels:'92–98',tuning:[46,48,44],notes:['The corrosion 4 table lists eight escort fleets and two bosses.']}),
  operation(1014,'Secured',{notes:['This is the secured version of sector 14. Re-entry has a separate AP cost.']}),
  operation(20016,'Abyssal',{levels:'128 boss · 122 hidden fleets',tuning:[135,135,135],
    notes:['An R6 Siren Coordinate Logger opens this red-coordinate encounter. One Siren guards the zone. Its identity and skills vary. Fleets with low morale cannot engage it.',
      'Two hidden fleets offer a way to restore morale. Leaving ends this attempt.']}),
  operation(30001,'Stronghold',{levels:'122–128',tuning:[144,144,144],tuningScope:'Final boss only',
    notes:['After story Chapter 4, look for a red vortex. Four minibosses guard access to the final boss. A reinforcement can try to retake a captured node.',
      'Stronghold progress survives an exit for repairs. Returning to that unfinished stronghold does not repeat the entry fee.']}),
  operation(43002,'Arbiter · Normal',{...hermit,
    notes:['Complete story Chapter 5 to access the center. The Hermit is the first-month opponent. Later encounters rotate monthly.',
      'You can leave to repair without losing boss progress. Defeating Normal opens Hard for the month.',haze]}),
  operation(43012,'Arbiter · Hard',{...hermit,
    notes:['Clear Normal first. Regroup and Rest is disabled here. Leaving restores the boss to full health. Repeat attempts do not renew rewards already claimed this month.',haze]}),
  operation(43020,'Arbiter · Practice',{pages:[],notes:['The client lists a separate Hard practice map. Its opponent, reward rules and progress behavior are unverified.']})
]);
const byId=new Map(ENCOUNTERS.map(e=>[e.id,e]));
export function encounter(id,mode){
  const row=byId.get(id);
  return row&&(mode===undefined||row.mode===mode)?row:null;
}
export const scenarioOptions=mode=>ENCOUNTERS.filter(e=>e.mode===mode).map(({id,label})=>({id,label}));
export const encounterRoute=id=>encounter(id)?'#/fleet?scenario='+id:null;
export function parseEncounterRoute(hash){
  return encounter(/^#\/fleet\?scenario=([a-z0-9-]+)$/.exec(hash)?.[1]);
}
export function forOccurrence(eventId,run){
  if(!run)return [];
  return ENCOUNTERS.filter(e=>e.run&&e.run.event===eventId&&e.run.occurrence===run.id&&e.run.kind===run.kind&&e.region===run.region);
}
export function designSources(id){
  return ENCOUNTERS.filter(e=>e.drops?.designs.some(d=>String(d.id)===String(id)));
}
export function acquisitionLinks(entry){
  if(!entry?.drops)return [];
  const {ships,designs,awards}=entry.drops;
  return [
    ...ships.map(s=>({...s,kind:'ship',name:shipNames[s.id],href:'#/ships/'+s.id})),
    ...designs.map(d=>({...d,...gear[d.id],kind:'design',href:'#/equipment/'+d.id})),
    ...awards.map(w=>({...w,kind:'guaranteed',name:shipNames[w.ship],href:'#/ships/'+w.ship})),
    ...(entry.shop?[{...entry.shop,kind:'shop',name:shipNames[entry.shop.id],href:'#/ships/'+entry.shop.id}]:[])
  ].map(row=>({...row,rate:null,historical:!!entry.historical}));
}
// Selection identifies a reference only. No inferred armor, timing or stat is supplied to the solver.
export function combatReference(id,mode){
  const e=encounter(id);
  if(!e||!['general','mobbing','boss','opsi'].includes(mode))return null;
  if(mode!=='general'&&(mode==='opsi')!==(e.mode==='opsi'))return null;
  return {id:e.id,label:e.label,evidenceClass:e.historical?'wiki-observation':'verified-client',
    armor:mode==='mobbing'?null:e.armor??null,modeled:false};
}
