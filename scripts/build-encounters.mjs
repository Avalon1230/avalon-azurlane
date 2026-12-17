/** Verify literal client records against immutable pins. Never evaluate downloaded Lua. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {luaRecord} from './lua-data.mjs';
import {solsticeChapters} from './solstice-encounters.mjs';

const documentFile=name=>new URL('../docs/reconciliation/'+name,import.meta.url);
const source=JSON.parse(await readFile(documentFile('encounter-sources.json')));
const inventory=JSON.parse(await readFile(documentFile('sources.json')));
const root='https://raw.githubusercontent.com/AzurLaneTools/AzurLaneLuaScripts/';
const local=process.env.CARTOGRAPHER_SOURCE_DIR;
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
async function download(url){
  for(let attempt=0;;attempt++){
    try{
      const r=await fetch(url,{signal:AbortSignal.timeout(90000),headers:{'User-Agent':'Avalon-EncounterReview/0.8.18 (https://github.com/Avalon1230/avalon-azurlane)'}});
      assert(r.ok,url+' HTTP '+r.status);
      return Buffer.from(await r.arrayBuffer());
    }catch(error){if(attempt>=2)throw error;}
  }
}
async function readPinned({files,client},directory,feeds=[]){
  const tables={};
  const tasks=Object.entries(files).map(([file,[path,digest]])=>
    [file,root+client[path.split('/')[0]]+'/'+path,digest]);
  for(const file of feeds)tasks.push([file,...inventory.files[file]]);
  await Promise.all(Array.from({length:4},async()=>{
    while(tasks.length){
      const [file,url,digest]=tasks.shift();
      const bytes=directory?await readFile(join(directory,file)):await download(url);
      assert.equal(sha(bytes),digest,file+' SHA256');
      tables[file]=bytes.toString('utf8');
    }
  }));
  return tables;
}
const raw=await readPinned(source,local,['ship-list.json','equipment.json']);
function record(table,id,region='EN'){
  const row=luaRecord(raw[region+'-'+table+'.lua'],table,id);
  assert(row,region+' '+table+' '+id);
  return row;
}
const unique=values=>[...new Set(values)];
const chapters={};
for(const region of ['EN','JP','CN']){
  const ids=region==='EN'?[304,10304,1204,11204,1504,1601,2100006,2100016,2200134]:[2200134];
  for(const id of ids){
    const c=record('chapter_template',id,region);
    const loop=record('chapter_template_loop',id,region);
    const expedition=id=>record('expedition_data_template',id,region);
    const levels=entries=>unique(entries.map(n=>expedition(n).level)).sort((a,b)=>a-b);
    const bosses=c.boss_expedition_id.map(n=>({id:n,level:expedition(n).level}));
    const stats=c.property_limitation.map(([key,comparison,value])=>{
      assert.equal(comparison,1);return [key,value];
    });
    assert.deepEqual(loop.property_limitation,c.property_limitation);
    assert.deepEqual(loop.limitation,c.limitation);
    const stage={
      id,map:c.map,code:c.chapter_name.replace('–','-'),name:c.name,
      commander:c.unlocklevel||null,previous:c.pre_chapter.flat().filter(Boolean),
      requirements:Object.fromEntries(stats),slots:c.limitation,
      mobLevels:levels(c.expedition_id_weight_list.map(([key])=>key)),
      bosses,refresh:c.boss_refresh,clearingRefresh:loop.boss_refresh,
      // Zero entries in Hard do not establish free battles.
      oil:c.use_oil_limit.length?c.use_oil_limit.map(cost=>cost>0?cost:null):null
    };
    if(c.map===203||c.map===212){
      const map=record('expedition_data_by_map',c.map);
      assert.equal(map.type,2);
      stage.normalChapter=map.bind_map;
    }
    if(id===1601){
      const opening=expedition(c.misc_arg.find(([key])=>key==='submarine_support')[1]);
      stage.opening={id:opening.id,level:opening.level};
    }
    if(id===2200134)stage.sirenLevels=levels(c.ai_expedition_list);
    chapters[region+'-'+id]=stage;
  }
}
assert.match(raw['EN-chapter.lua'],/isLoop\(\)[\s\S]+use_oil_limit[\s\S]+ExpeditionTypeMulBoss/);
assert.match(raw['EN-attributetype.lua'],/EliteConditionCompare[\s\S]+slot0 == 1 then\s+return slot2 < slot1/);
assert.match(raw['EN-shiptype.lua'],/qianpaiquzhu = \{\s*slot0.QuZhu,\s*slot0.DaoQuV/);
assert.match(raw['EN-shiptype.lua'],/zhan = \{\s*slot0.ZhanXun,\s*slot0.ZhanLie/);
assert.match(raw['EN-map.lua'],/isAllChaptersClear\(\) and slot1:isAllChaptersAchieve/);
assert.match(raw['EN-chapterproxy.lua'],/buildRemasterInfo[\s\S]+drop_gain[\s\S]+max = slot16/);
assert.match(raw['EN-chapterproxy.lua'],/anyRemasterAwardCanReceive[\s\S]+\.max <= \w+\.count/);
assert.match(raw['EN-gametip.lua'],/world_reset_tip[\s\S]+Operation Siren Data Logger[\s\S]+5,000 Oil/);

const archives={};
for(const [key,stage] of Object.entries(chapters)){
  if(stage.id<2000000)continue;
  const region=key.split('-')[0];
  const archive=record('re_map_template',stage.id===2200134?38:1,region);
  assert(archive.config_data.includes(stage.id));
  const applicable=list=>list.filter(([,names])=>names.split('、').includes(stage.code));
  const ship=applicable(archive.drop_display_sp);
  const designs=applicable(archive.drop_display);
  const awards=archive.drop_gain.filter(([id])=>id===stage.id);
  const group=shipId=>{
    const id=Math.floor(shipId/10);
    assert(raw['EN-ship_data_template.lua'].includes('['+id+'] = {\n\t\t'+shipId+','),'Missing GroupID '+id);
    return String(id);
  };
  archives[key]={
    archive:archive.id,
    ships:ship.map(([[type,id]])=>{assert.equal(type,4);return group(id);}),
    designs:designs.map(([[type,id]])=>{assert.equal(type,2);return id;}),
    awards:awards.map(([,type,id,count])=>{assert.equal(type,4);return {ship:group(id),clears:count};})
  };
}
const ships=Object.fromEntries(JSON.parse(raw['ship-list.json']).map(s=>[s.id,s.name]));
const shipNames={};
for(const id of unique([...Object.values(source.reportedShips).flat(),...Object.values(archives).flatMap(a=>[...a.ships,...a.awards.map(w=>w.ship)])])){
  assert(ships[id],'Unknown roster ship '+id);
  shipNames[id]=ships[id];
}
const equipment=JSON.parse(raw['equipment.json']);
const designs={};
for(const key of raw['EN-compose_data_template.lua'].matchAll(/\.compose_data_template\[(\d+)\]/g)){
  const c=record('compose_data_template',key[1]);
  designs[c.equip_id]=c;
}
const reportedEquipment={
  '3-4':[2440,17240,26340,37140,12040],
  '12-4':[31040,31020,34140,36640,38140],
  '15-4':[39140,2340,36340,39120,1340],
  '16-1':[35240,1520,36240,33040,1020],
  'Virtual Tower':[2040,2240,95940,95440,95640]
};
const gear={};
const equipmentForDesign=id=>record('compose_data_template',id).equip_id;
for(const a of Object.values(archives))a.equipment=a.designs.map(equipmentForDesign);
for(const id of unique([...Object.values(reportedEquipment).flat(),...Object.values(archives).flatMap(a=>a.equipment)])){
  const r=record('equip_data_statistics',id),c=designs[id];
  assert.equal(equipment[id].stats[1].id,id);
  const item=record('item_data_statistics',c.material_id);
  assert.equal(item.id,c.material_id);
  gear[id]={name:equipment[id].name,tech:r.tech,design:c.material_id,quantity:c.material_num};
}

const sectors={};
for(const id of [11,1011,14,1014,20016,30001,43002,43012,43020]){
  const r=record('world_chapter_random',id);
  assert.equal(r.template_id.length,1);
  const map=record('world_chapter_template',r.template_id[0][0]);
  sectors[id]={id,name:r.name,ap:r.enter_cost,corrosion:r.hazard_level,template:map.id,baseLevel:map.expedition_level};
}
for(const id of [11,14]){
  const mask=record('world_chapter_colormask',id);
  assert.deepEqual(mask.complete_chapter,[1000+id]);
  if(id===11){
    assert(mask.teasure_chapter.some(([,n])=>n===20016));
    assert(mask.sairen_chapter.includes(30001));
  }
}
const item=id=>record('world_item_data_template',id).name;
const shop=record('world_goods_data',10101);
const logistics={ports:[1,2,3,4].map(id=>record('world_port_data',id).name.trim()),
  tuning:[2000000,2000001,2000002].map(id=>item(id).replace('Adaptive Tuning - ','')),
  example:{item:item(shop.item_id),cost:shop.price_num,currency:item(shop.price_id)}};

// The wiki has no stable machine API for every event layout. Validate the small, pinned
// set on demand, separately from client CI, so temporary wiki failures never alter data.
if(process.argv.includes('--wiki')){
  for(const [title,ref] of Object.entries(source.wiki)){
    const url='https://azurlane.koumakan.jp/w/api.php?action=query&prop=revisions&rvprop=ids%7Ccontent&rvslots=main&format=json&revids='+ref.revision;
    const text=local?await readFile(join(local,title+'.txt'),'utf8'):
      JSON.parse(await download(url)).query.pages[ref.page].revisions[0].slots.main['*'];
    assert.equal(sha(text),ref.sha256,title);
    if(!reportedEquipment[title])continue;
    const body=title==='Virtual Tower'?text.split('|-|SP4={{Map')[1].split('|-|')[0]:text;
    const blocks=body.split(/\|\s*ShipDrops\s*=/);
    assert.equal(blocks.length,source.reportedShips[title+' Hard']?3:2);
    for(const [index,block] of blocks.slice(1).entries()){
      const names=[...block.split('<!--')[0].matchAll(/\{\{(?:IconHover|ShipIcon)\|([^|}]+)([^}]*)\}\}/g)]
        .filter(m=>!m[2].includes('JP')).map(m=>m[1]);
      assert.deepEqual(names,source.reportedShips[title+(index?' Hard':'')].map(id=>shipNames[id]),title);
      for(const id of reportedEquipment[title]){
        const r=record('equip_data_statistics',id);
        assert(title==='Virtual Tower'?blocks[index].includes('{{EquipIcon|'+id):
          blocks[index].split('\n').some(l=>l.includes('{{EquipmentBox|'+r.rarity+'|T'+r.tech+' ')&&l.includes('|'+r.icon+'}}')),title+' design '+id);
      }
    }
  }
  console.log('PASS pinned encounter wiki revisions and EN map drop transcriptions');
}
const solstice=JSON.parse(await readFile(documentFile('solstice-encounters.json')));
const heroChapters=solsticeChapters(await readPinned(solstice,process.env.SOLSTICE_ENCOUNTER_DIR));
const generated={client:source.client,wiki:Object.fromEntries(Object.entries(source.wiki).map(([title,v])=>[title,v.revision])),
  chapters,archives,sectors,logistics,reportedShips:source.reportedShips,reportedEquipment,shipNames,gear,
  heroClient:solstice.client,heroChapters};
const output=Object.entries(generated).map(([key,values])=>'export const '+key+' = {\n'+
  Object.entries(values).map(([name,v])=>'  '+JSON.stringify(name)+': '+JSON.stringify(v)).join(',\n')+'\n};\n').join('');
const file=new URL('../src/encounter-data.js',import.meta.url);
const final='// Generated by scripts/build-encounters.mjs. Pins in docs/reconciliation/{encounter-sources,solstice-encounters}.json.\n'+output;
if(process.argv.includes('--check'))assert.equal(await readFile(file,'utf8'),final,'Rebuild the pinned encounter data');
else await writeFile(file,final);
console.log('PASS '+Object.keys(chapters).length+' client stages, '+Object.keys(sectors).length+' OpSi variants, '+Object.keys(shipNames).length+' ship IDs and '+Object.keys(gear).length+' equipment IDs');
console.log('PASS SOLSTICE · '+Object.keys(heroChapters).length+' chapters on six maps in EN, JP and CN');
