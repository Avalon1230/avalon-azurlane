import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {luaRecord} from './lua-data.mjs';
import {RESEARCH_MANIFEST} from '../src/research-manifest.js';

// Shipyard missions in RESEARCH_MANIFEST have their own, independent pin.
export const review=JSON.parse(readFileSync(new URL('../docs/reconciliation/muster-review.json',import.meta.url)));
const paths=[
 'EN/sharecfgdata/ship_data_statistics.lua','EN/sharecfgdata/ship_data_template.lua',
 'EN/sharecfg/ship_data_blueprint.lua','EN/sharecfg/ship_strengthen_blueprint.lua',
 'EN/sharecfg/skill_data_template.lua','EN/model/vo/ship.lua','EN/model/vo/shipblueprint.lua',
 'EN/model/const/shipmodattr.lua','EN/sharecfg/intimacy_template.lua','EN/sharecfg/gameset.lua'
];

export async function readSource(path,commit,sha256){
 let bytes;
 if(process.argv.includes('--local'))bytes=readFileSync('.audit/muster-progression/'+path);
 else{
  const response=await fetch('https://raw.githubusercontent.com/AzurLaneTools/AzurLaneLuaScripts/'+commit+'/'+path);
  assert.equal(response.status,200,path);
  bytes=Buffer.from(await response.arrayBuffer());
 }
 assert.equal(createHash('sha256').update(bytes).digest('hex'),sha256,path+' SHA256');
 const blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 return {text:bytes.toString('utf8'),source:{path,blob,sha256}};
}

export async function extractResearchClient(){
 const {client:commit,files}=review.client.en;
 const inputs=await Promise.all(paths.map(path=>readSource(path,commit,files[path])));
 const raw=Object.fromEntries(inputs.map(({source,text})=>[source.path,text]));
 const records={};
 for(const table of ['ship_data_statistics','ship_data_template']){
  const text=raw['EN/sharecfgdata/'+table+'.lua'];
  const keys=table==='ship_data_statistics'
   ?['id','attrs','attrs_growth','attrs_growth_extra','equipment_proficiency','base_list','preload_count','parallel_max','max_hp','name','rarity','type']
   :['id','buff_list','buff_list_display','equip_1','equip_2','equip_3','base','group_type','star'];
  for(const r of Object.values(RESEARCH_MANIFEST.records)){
   const record=records[r.id]||={};record[table]=[];
   for(let lb=1;lb<=4;lb++){
    const id=Number(r.id)*10+lb,source=luaRecord(text,table,id);
    assert.ok(source,'Missing '+table+' '+id);
    record[table].push(Object.fromEntries(keys.filter(k=>source[k]!==undefined).map(k=>[k,source[k]])));
   }
  }
 }
 return {commit,sources:inputs.map(input=>input.source),records,raw};
}
