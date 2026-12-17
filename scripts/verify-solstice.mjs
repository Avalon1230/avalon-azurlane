// December 16 delta and gallery audit. Read literal data only, never execute Lua.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {luaRecord,luaTable} from './lua-data.mjs';
import {liveShip} from '../src/live-content.js';
import {reviewedEventArtwork} from '../src/event-artwork.js';
import {guardiansHeart as gear} from '../src/solstice-equipment.js';
import {normalizeEquipment} from '../src/remote.js';
import {verifiedEquipmentIconUrl} from '../src/equipment-assets.js';
import {SHIP_GROUPS,RETROFIT_GROUPS,EQUIPMENT_IDS} from '../src/account-identities.js';

const ledger=JSON.parse(await readFile('docs/reconciliation/solstice-sources.json'));
const compact=JSON.parse(await readFile('data/ship-artwork.json'));
const client='https://raw.githubusercontent.com/AzurLaneTools/AzurLaneLuaScripts/';
const host='https://raw.githubusercontent.com/Fernando2603/AzurLane/';
const pinned=host+ledger.artworkCommit+'/';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const ids=[80110,80205,80504,90115,90116,970511];
const sorted=values=>[...values].sort((a,b)=>a-b);
async function source(url,expected,local){
  let bytes;
  if(local)bytes=await readFile(local);
  else for(let attempt=1;attempt<=3;attempt++){
    try{
      const r=await fetch(url,{signal:AbortSignal.timeout(90000)});
      assert(r.ok,'HTTP '+r.status+' '+url);
      bytes=Buffer.from(await r.arrayBuffer());
      break;
    }catch(e){if(attempt===3)throw e;}
  }
  assert.equal(digest(bytes),expected,url);
  return bytes;
}
async function batch(tasks,visit){
  const queue=[...tasks];
  await Promise.all(Array.from({length:4},async()=>{
    while(queue.length)await visit(queue.shift());
  }));
}
function added(before,after){
  const a=new Set(before),b=new Set(after);
  assert.equal(after.length,b.size,'Duplicate client ID');
  assert.deepEqual(before.filter(id=>!b.has(id)),[],'Unexpected removal');
  return sorted(after.filter(id=>!a.has(id)));
}
assert.equal(Object.keys(ledger.files).length,63);
for(const region of ['EN','JP','CN']){
  const tables=new Map();
  const paths=Object.keys(ledger.files).filter(path=>path.startsWith(region+'/'));
  assert.equal(paths.length,21);
  await batch(paths,async path=>{
    const [,rev,dir,name]=path.split('/');
    const url=client+ledger.pins[region][rev]+'/'+region+'/'+dir+'/'+name;
    const root=process.env.SOLSTICE_CLIENT_DIR;
    tables.set(path,(await source(url,ledger.files[path],root&&join(root,path))).toString());
  });
  const text=(name,rev='current',dir='sharecfg')=>tables.get(region+'/'+rev+'/'+dir+'/'+name+'.lua');
  const data=name=>text(name,'current','sharecfgdata');
  function index(name,rev){
    const s=text(name,rev);
    if(name==='ship_data_group')return [...s.matchAll(/\bgroup_type = (\d+),/g)].map(m=>Number(m[1]));
    const prefix='pg.'+name+'.all = ';
    assert(s.includes(prefix));
    return luaTable(s,s.indexOf(prefix)+prefix.length).value;
  }
  const delta=name=>added(index(name,'previous'),index(name,'current'));
  assert.deepEqual(delta('ship_data_group'),ids);
  assert.deepEqual(delta('ship_data_trans'),[10213]);
  assert.deepEqual(delta('ship_data_statistics'),sorted([...ids.flatMap(id=>[1,2,3,4].map(n=>id*10+n)),900570,900571,900816,900817]));
  const groups=new Set(index('ship_data_group','current'));
  assert(SHIP_GROUPS.every(id=>groups.has(id)));
  assert(RETROFIT_GROUPS.includes(10213));
  for(const name of ['equip_upgrade_data','spweapon_data_statistics']){
    assert.equal(digest(text(name)),digest(text(name,'previous')));
  }
  assert.equal(digest(data('spweapon_data_statistics')),digest(text('spweapon_data_statistics','previous','sharecfgdata')));
  assert.deepEqual(delta('ship_skin_template'),ledger.skins.map(s=>s.id));
  for(const {id,group,kind,paintingKey} of ledger.skins){
    const skin=luaRecord(data('ship_skin_template'),'ship_skin_template',id);
    assert.deepEqual([skin.ship_group,skin.painting],[group,paintingKey]);
    if(!groups.has(group)){
      assert.equal(kind,'outsideCollection');
      assert(!compact.ships[group]&&!liveShip(group));
      continue;
    }
    assert.equal(kind,skin.group_index===0?'original':id===102139?'retrofit':'variant');
    const entry=(liveShip(group)?.artwork||[]).concat(reviewedEventArtwork[group]||[]).find(row=>row.id===String(id));
    assert.deepEqual([entry.shipId,entry.paintingKey],[String(group),paintingKey]);
    if(region==='EN')assert.equal(entry.name.split(' · ')[0],skin.name);
  }
  const templates=rev=>[...text('equip_data_template',rev,'sharecfgdata').matchAll(/equip_data_template\[(\d+)\] = /g)].map(m=>Number(m[1]));
  const levels=Array.from({length:14},(_,i)=>91420+i);
  assert.deepEqual(added(templates('previous'),templates('current')),levels);
  assert.deepEqual(levels.filter(id=>EQUIPMENT_IDS.includes(id)),[91420]);
  const base=luaRecord(data('equip_data_statistics'),'equip_data_statistics',91420);
  assert.deepEqual([base.type,base.rarity,base.nationality,base.attribute_1,base.skill_id,base.icon],
    [gear.typeCode,gear.rarityCode,gear.nationalityCode,'durability',[[61190,1]],'91420']);
  if(region==='EN')assert.equal(base.name,gear.name);
  for(const [i,id] of levels.entries()){
    const row=luaRecord(data('equip_data_template'),'equip_data_template',id);
    const stats=luaRecord(data('equip_data_statistics'),'equip_data_statistics',id);
    assert.deepEqual([row.prev,row.next,row.level],[i?id-1:0,i===13?0:id+1,i+1]);
    if(i)assert.deepEqual([row.base,stats.base],[91420,91420]);
    else assert.deepEqual([row.group,row.type,row.equip_limit,row.ship_type_forbidden],[91420,gear.typeCode,gear.equipLimit,gear.forbiddenHullIds]);
    const fields={durability:Number(stats.value_1)};
    if(stats.anti_siren!=null)fields.anti_siren=stats.anti_siren/100;
    assert.deepEqual(gear.enhancementRows[i],{level:i,stats:fields});
  }
  console.log('PASS '+region+' · 21 pins, 6 groups, 24 forms, 22 skin IDs, retrofit, 14 equipment levels and unchanged recipe/augment tables');
}
const skillDir=process.env.SOLSTICE_SHIP_DIR;
const skills=await source(client+ledger.pins.EN.current+'/EN/sharecfg/skill_data_template.lua',ledger.clientSkill,skillDir&&join(skillDir,'EN-skill_data_template.lua'));
const skill=luaRecord(skills.toString(),'skill_data_template',61190);
assert.equal(skill.name,"Protector's Heart");
assert.match(skill.desc,/equipped by Le Fantasque.*15s.*Lv\. 10.*2\.0%.*15s.*4\.0%/);
const artDir=process.env.SOLSTICE_ART_DIR;
async function loadJson(path){
  return JSON.parse(await source(pinned+path,ledger.artworkTables[path],artDir&&join(artDir,path)));
}
const upstream=await loadJson('ship_skin.json');
const icons=await loadJson('equipment_icon.json');
assert.equal(icons[91420],verifiedEquipmentIconUrl(91420));
const current=normalizeEquipment(await loadJson('equipment.json')).find(x=>x.sourceId==='91420');
assert.deepEqual(current.enhancementRows,gear.enhancementRows);
const expected=new Set(['images/equipment/91420.png']);
for(const {id,group,kind} of ledger.skins){
  if(kind==='outsideCollection'){assert(!upstream[group]);continue;}
  const row=upstream[group].skins[id];
  assert.deepEqual([row.id,row.gid],[id,group]);
  const local=compact.ships[group].filter(([key])=>key===id);
  assert.deepEqual(local,[[id,row.name,Number(Boolean(row.painting_n))]]);
  const ship=liveShip(group);
  const skin=[...(ship?.artwork||[]),...(reviewedEventArtwork[group]||[])].find(s=>s.id===String(id));
  const entries=[[row.painting,skin.images.painting]];
  if(row.painting_n)entries.push([row.painting_n,skin.images.paintingNoBackground]);
  if(kind==='original')entries.push([row.shipyard,ship.portrait]);
  for(const [original,url] of entries){
    assert.equal(url,original.replace(host+'main/',pinned));
    const path=url.slice(pinned.length);
    if(ids.includes(group))assert.equal(ship.provenance.assetSha256[url],ledger.assets[path]);
    expected.add(path);
  }
}
assert.deepEqual([...expected].sort(),Object.keys(ledger.assets).sort());
await batch(expected,async path=>{
  const bytes=await source(pinned+path,ledger.assets[path]);
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert(bytes.readUInt32BE(16)>0&&bytes.readUInt32BE(20)>0);
});
console.log('PASS 6 portraits, 16 paintings, 5 background-free variants and Guardian’s Heart icon · '+ledger.artworkCommit);
