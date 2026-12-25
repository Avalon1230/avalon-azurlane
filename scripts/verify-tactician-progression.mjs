// Replay the numerical projection against literal EN data, never execute Lua.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {basename,join} from 'node:path';
import {luaRecord} from './lua-data.mjs';
import {RESEARCH_PROGRESSION_DATA as research} from '../src/research-progression-data.js';
import {affinityPercent} from '../src/research-progression.js';
import {fleetProgression} from '../src/tactician-progression.js';
import {supportsRetrofit} from '../src/account.js';

const timing=JSON.parse(await readFile(new URL('../docs/reconciliation/timing-sources.json',import.meta.url)));
assert.equal(research.commit,'9157783ef9c9ddb502f1defe398be84377f2d641');
const hashes=Object.fromEntries(research.sources.map(s=>[s.path.slice(3),s.sha256]));
hashes['sharecfg/transform_data_template.lua']='f0c8b14a3b351b11589ef48aadafc865584ecd98742d32a5e65853426d4d3ad2';
hashes['sharecfgdata/ship_data_breakout.lua']='7115c497c1a706362ae23b9370eb0a7601cbd7b4fc8781841f15a25fce1b8b29';
const paths=['sharecfgdata/ship_data_statistics.lua','sharecfgdata/ship_data_template.lua','sharecfg/transform_data_template.lua',
  'sharecfgdata/ship_data_breakout.lua','model/vo/ship.lua','sharecfg/intimacy_template.lua','sharecfg/gameset.lua'];
for(const path of paths.slice(0,3))assert.equal(timing.files[path],hashes[path],path+' timing pin differs');
const sourceDir=process.env.TACTICIAN_PROGRESSION_DIR;
const raw={};
for(const path of paths){
  let bytes;
  if(sourceDir)bytes=await readFile(join(sourceDir,basename(path)));
  else{
    const url='https://raw.githubusercontent.com/AzurLaneTools/AzurLaneLuaScripts/'+research.commit+'/EN/'+path;
    const response=await fetch(url,{signal:AbortSignal.timeout(90000)});
    assert(response.ok,path+' HTTP '+response.status);
    bytes=Buffer.from(await response.arrayBuffer());
  }
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hashes[path],path);
  raw[basename(path,'.lua')]=bytes.toString();
}
const row=(table,id)=>luaRecord(raw[table],table,id);
const ship=raw.ship.replace(/\s+/g,' ');
for(const token of [
  'AttributeType.Durability, AttributeType.Cannon, AttributeType.Torpedo, AttributeType.AntiAircraft, AttributeType.Air, AttributeType.Reload,',
  'slot2.attrs[slot3] + (slot0.level - 1) * slot2.attrs_growth[slot3] / 1000',
  'slot2.attrs_growth_extra[slot3] / 1000',
  'math.floor(slot0:getIntimacy() / 100)',
  'slot0.INTIMACY_PROPOSE = 6',
  'if slot1 < slot0.INTIMACY_PROPOSE and slot0.propose then slot1 = slot0.INTIMACY_PROPOSE',
  'slot7.lower_bound <= slot0:getIntimacy() and slot0:getIntimacy() <= slot7.upper_bound',
  'pg.intimacy_template[slot0:getIntimacyLevel()].attr_bonus * 0.0001',
  'slot0:intimacyAdditions(slot1) for slot7, slot8 in pairs(slot0.transforms)',
  'calcFloor(calcFloor(slot8[slot18]) * slot21 * slot22)'
])assert(ship.includes(token),token);
assert.match(raw.gameset,/extra_attr_level_limit = \{\s*description = "",\s*key_value = 100/);
const tiers=Array.from({length:7},(_,i)=>row('intimacy_template',i+1));
for(const oath of [false,true]){
  for(let value=0;value<=(oath?20000:10000);value++){
    const matches=tiers.filter(t=>t.lower_bound<=value&&value<=t.upper_bound);
    assert.equal(matches.length,1);
    const tier=oath&&matches[0].id<6?tiers[5]:matches[0];
    assert.equal(affinityPercent(Math.floor(value/100),oath),100+tier.attr_bonus/100);
  }
}
function projection(group,values){
  const copy={id:'test',affinity:100,oath:false,...(supportsRetrofit(group)?{retrofit:false}:{}),...values};
  return fleetProgression(group,{data:{schemaVersion:1,revision:0,ships:{[group]:{copies:[copy]}},equipment:{}}});
}
for(const group of ['10205','20403','20503','60701']){
  let min=1;
  for(let breaks=0;breaks<=3;breaks++){
    const id=Number(group)*10+breaks+1;
    const stats=row('ship_data_statistics',id),template=row('ship_data_template',id),gate=row('ship_data_breakout',id);
    assert.deepEqual([stats.id,template.id,template.group_type,template.star_max-template.star],[id,id,Number(group),3-breaks]);
    assert.deepEqual([gate.id,gate.breakout_id,gate.pre_id,gate.use_char],[id,breaks<3?id+1:0,breaks?id-1:0,Number(group)]);
    for(let level=1;level<=125;level++){
      const p=projection(group,{level,breaks});
      if(level<min||(breaks<3&&level>template.max_level)){
        assert.equal(p.status,'unknown');
        continue;
      }
      assert.equal(p.formId,id);
      assert(template.buff_list.includes(p.skillId));
      assert.deepEqual(p.slots.map(s=>s.types),[template.equip_1,template.equip_2,template.equip_3]);
      for(const [name,index] of [['health',0],['reload',5]]){
        const growth=stats.attrs[index]*1000+(level-1)*stats.attrs_growth[index]+Math.max(level-100,0)*stats.attrs_growth_extra[index];
        assert.equal(p.stats[name],Math.floor(growth*106/100000),id+' level '+level);
      }
      assert.equal(p.timingReload,breaks===3&&group!=='10205'?p.stats.reload:undefined);
    }
    min=gate.level;
  }
}
for(const [group,node,form,skill] of [['10205',3311,102284,13400],['20503',13211,205154,16690]]){
  const transform=row('transform_data_template',node);
  const prior=Number(group)*10+4,template=row('ship_data_template',form);
  assert.deepEqual(transform.ship_id,[[prior,form]]);
  assert.deepEqual([transform.level_limit,transform.star_limit,template.group_type],[85,row('ship_data_template',prior).star,Number(group)]);
  assert(template.buff_list.includes(skill));
  const p=projection(group,{breaks:3,retrofit:true,level:85});
  if(group==='10205'){
    assert.deepEqual([p.radar,p.formId,p.skillId],[true,form,skill]);
    assert.deepEqual(p.slots.map(s=>s.types),[template.equip_1,template.equip_2,template.equip_3]);
  }else assert.equal(p.status,'unknown');
}
console.log('PASS 7 hashed EN sources, all affinity units, 16 break forms at levels 1–125 and 2 retrofit gates.');
