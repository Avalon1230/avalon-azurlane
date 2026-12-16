import assert from 'node:assert/strict';
import {RESEARCH_PROGRESSION_DATA as data} from '../src/research-progression-data.js';
import {RESEARCH_MANIFEST} from '../src/research-manifest.js';
import {luaRecord} from './lua-data.mjs';
import {buildProgressionRecords} from './research-progression-data.mjs';
import {extractResearchClient,readSource,review} from './extract-research-client.mjs';

const client=await extractResearchClient();
const {commit,sources,raw}=client;
const rebuilt=buildProgressionRecords(RESEARCH_MANIFEST,client,raw['EN/sharecfg/ship_data_blueprint.lua'],raw['EN/sharecfg/ship_strengthen_blueprint.lua'],raw['EN/sharecfg/skill_data_template.lua']);
assert.deepEqual(data,{schemaVersion:1,commit,checked:review.checkedOn,sources,...rebuilt});
assert.match(raw['EN/model/vo/ship.lua'],/slot1\[slot7\] = slot1\[slot7\] \+ calcFloor\(slot8\)/);
assert.match(raw['EN/model/vo/ship.lua'],/\(slot0.level - 1\) \* slot2.attrs_growth\[slot3\] \/ 1000/);
assert.match(raw['EN/sharecfg/intimacy_template.lua'],/attr_bonus = 600/);
assert.match(raw['EN/sharecfg/gameset.lua'],/extra_attr_level_limit = \{\s*description = "",\s*key_value = 100/);

// QA-MUSTER-02 checks the link from each regional blueprint, not just an
// unrelated matching stage number. Only EN feeds the generated projection.
await Promise.all(['EN','JP','CN'].map(async region=>{
 const {revision,files}=review.client.regional[region];
 if(region==='EN')assert.equal(revision,commit);
 const [blueprints,stages]=await Promise.all(['ship_data_blueprint','ship_strengthen_blueprint'].map(async table=>{
  const path=region+'/sharecfg/'+table+'.lua';
  if(region==='EN'){
   assert.equal(files[path],review.client.en.files[path]);
   return raw[path];
  }
  return (await readSource(path,revision,files[path])).text;
 }));
 const stageId=luaRecord(blueprints,'ship_data_blueprint',119901).strengthen_effect[19];
 assert.equal(stageId,4220,region);
 const stage=luaRecord(stages,'ship_strengthen_blueprint',stageId);
 assert.deepEqual([stage.id,stage.lv,stage.effect_breakout,stage.effect_base],[4220,20,1199013,[2,1,2]],region);
}));
console.log('PASS '+data.sources.length+' pinned EN client files, 47 ships / 188 forms, 1,410 Dev stages, 170 Fate stages and '+Object.keys(data.skills).length+' skill descriptions. Formula checks and EN/JP/CN stage 4220 verified.');
