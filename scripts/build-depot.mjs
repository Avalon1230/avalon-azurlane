import {clientResponse} from './client-response.mjs';
// Run from repository root. Optional local cache named by keys in ascension-gear.json.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {luaRecord,luaTable} from './lua-data.mjs';

const revision='410061ec19cede65943ee5dc46422de6521c8830';
const json=path=>JSON.parse(readFileSync('docs/reconciliation/'+path+'.json'));
const data={};
for(const [key,[file,hash]] of Object.entries({...json('ascension-gear'),'equipment.json':json('sources').files['equipment.json']})){
  const url=key==='equipment.json'?file:'https://raw.githubusercontent.com/AzurLaneTools/AzurLaneLuaScripts/'+revision+'/EN/'+file;
  const bytes=process.env.ROUTE_DIR?readFileSync(join(process.env.ROUTE_DIR,key)):
    Buffer.from(await (await clientResponse(url)).arrayBuffer());
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,file);
  data[key]=bytes.toString();
}
const gear=JSON.parse(data['equipment.json']),routes={};
function entry(id){
  if(!routes[id]){
    const row=luaRecord(data.stats,'equip_data_statistics',id);
    assert.equal(row.id,id);
    assert.equal(row.name,gear[id].name);
    routes[id]={name:row.name,tier:row.tech};
  }
  return routes[id];
}
for(const m of data.compose_data_template.matchAll(/pg\.base\.compose_data_template\[(\d+)\] = /g)){
  const row=luaTable(data.compose_data_template,m.index+m[0].length).value;
  const item=entry(row.equip_id);
  assert(!item.design&&row.material_id===row.id&&row.id===Number(m[1]));
  assert([row.gold_num,row.material_num].every(n=>Number.isSafeInteger(n)&&n>0));
  item.design={id:row.id,count:row.material_num,coins:row.gold_num};
}
assert.equal(Object.keys(routes).length,316);
const gaps=new Set(json('report').equipment.gearLab.withoutEitherRoute.map(Number));
for(const m of data.ships.matchAll(/pg\.base\.ship_data_template\[(\d+1)\] = /g)){
  const r=luaTable(data.ships,m.index+m[0].length).value;
  for(const id of [r.equip_id_1,r.equip_id_2,r.equip_id_3]){
    if(!gaps.has(id))continue;
    assert.equal(r.group_type*10+1,r.id);
    const owners=entry(id).ships??={};
    owners[r.group_type]=luaRecord(data.ship,'ship_data_statistics',r.id).name;
  }
}
const currency=id=>luaRecord(data.virtual,'item_virtual_data_statistics',id).name;
const resource=id=>currency(luaRecord(data.player_resource,'player_resource',id).itemid);
for(const id of [6031,51404]){
  const r=luaRecord(data.activity_event_pt,'activity_event_pt',id);
  r.drop_client.forEach(([type,item],i)=>{
    if(type===3&&gaps.has(item)){
      entry(item).points={event:id===6031?'Beachside Brilliance':'The Transfer Student of Veritas Academy',
        count:r.target[i],currency:id===6031?resource(r.pt):currency(r.pt)};
    }
  });
}
for(const [id,event] of [[3888,'Beachside Brilliance'],[4007,'Alliance Before the Hagiobull'],[4132,'Depths of the Astrarium'],[4177,'Tales of the Paranormal'],[4403,'Tempesta and the Corridor of Fog'],[4404,'Tempesta and the Corridor of Fog']]){
  const r=luaRecord(data.activity_shop_template,'activity_shop_template',id);
  assert(r.commodity_type===3&&r.num===1&&gaps.has(r.commodity_id)&&[1,8].includes(r.resource_category));
  entry(r.commodity_id).shop={event,count:r.resource_num,currency:r.resource_category===1?resource(r.resource_type):currency(r.resource_type)};
}
for(const [id,label] of [[27024,'Defeat 3 boss fleets'],[27265,'Finish the Miracle by Midnight story'],[27365,'Finish Fateful Encounter story mode'],[27459,'Restock dorm snacks 5 times']]){
  const r=luaRecord(data.task_data_template,'task_data_template',id);
  const [type,item,count]=r.award_display[0];
  assert(type===3&&count===1&&gaps.has(item));
  entry(item).mission=label;
}
// Reviewed BaseIDs and tiers from individual Wiki revisions. See horizon-gear.md.
const northern='Northern Parliament Gear Development Pack';
for(const [id,tier,wiki,box] of [
  [6020,2,295799,'T2 Eagle or Royal Tech Box'],
  [35020,2,295797,'T1 or T2 Sakura Tech Box'],
  [85720,0,295645,northern],[85760,0,295648,northern],[85820,0,299302,northern]
]){
  assert.equal(entry(id).tier,tier);
  Object.assign(entry(id),{wiki,box});
}
assert.equal(entry(151240).name,'Bag of Sky Winds');
Object.assign(entry(151240),{wiki:304285,phaseReward:true});
const unresolved=[...gaps].filter(id=>!routes[id]);
for(const [id,tier,wiki] of [
  [2700,1,259856],[2720,2,259856],[3700,2,295804],[5420,2,267612],
  [7320,0,255766],[35300,1,273800],[35320,2,273800],[36520,2,295803],
  [95740,2,310921],[95820,2,310923]
]){
  assert.equal(entry(id).tier,tier);
  Object.assign(entry(id),{wiki,unavailable:true});
}
// Link other variants for comparison only. Never inherit a sibling's acquisition.
for(const id of [...unresolved,2720]){
  const item=gear[id],related=[];
  for(const [key,candidate] of Object.entries(gear)){
    if(gaps.has(Number(key))||candidate.name!==item.name||candidate.icon!==item.icon||
       candidate.type!==item.type||candidate.nationality!==item.nationality)continue;
    const stats=luaRecord(data.stats,'equip_data_statistics',Number(key));
    assert.equal(stats.name,item.name);
    related.push([Number(key),stats.tech]);
  }
  if(related.length)entry(id).related=related;
}
console.log('Additional routes',gaps.size-unresolved.length,'Without positive evidence',unresolved);
const content='// Generated by scripts/build-depot.mjs\nexport const revision='+JSON.stringify(revision)+';\nexport const depot={\n'+Object.entries(routes).map(([id,row])=>'  '+id+': '+JSON.stringify(row)).join(',\n')+'\n};\n';
const path='src/depot-data.js';
if(process.argv.includes('--write'))writeFileSync(path,content);
else assert.equal(readFileSync(path,'utf8'),content);
