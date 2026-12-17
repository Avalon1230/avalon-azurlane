// Read literal client tables only. A cached check uses REGION-table.lua files.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {luaRecord} from './lua-data.mjs';
import {extractShipFields,parseWikiShipFacts} from '../src/wiki-ship-facts.js';
import {gameShipSlots} from '../src/game-slot-manifest.js';

const batch=JSON.parse(await readFile(new URL('../data/live-content/solstice-december-2026.json',import.meta.url)));
const {ships}=batch;
const pins={
  EN:'410061ec19cede65943ee5dc46422de6521c8830',
  JP:'3e5505a273cc796f152f6f683494e2530d1822ce',
  CN:'1d065fb21438875dce4cb90b8c382f70ab6611db'
};
const hulls={1:'DD',2:'CL',5:'BB'};
const rarities={4:'Elite',5:'Super Rare',6:'Ultra Rare'};
const nations={1:'Eagle Union',8:'Iris Libre',9:'Vichya Dominion',97:'META'};
const attributes=['health','firepower','torpedo','antiwar','aviation','reload',null,'accuracy','evasion','speed','luck','antisub'];
const sourceDir=process.env.SOLSTICE_SHIP_DIR;
assert.deepEqual(Object.keys(ships).map(Number),[10213,80110,80205,80504,90115,90116,970511]);
assert.equal(batch.clientSources.length,27);

async function download(url){
  const response=await fetch(url,{signal:AbortSignal.timeout(90000)});
  assert(response.ok,'HTTP '+response.status+' for '+url);
  return Buffer.from(await response.arrayBuffer());
}

for(const [region,commit] of Object.entries(pins)){
  const tables=new Map();
  const sources=batch.clientSources.filter(source=>source.path.startsWith(region+'/'));
  for(const {path,repository,commit:revision,sha256,blob} of sources){
    assert.equal(repository,'AzurLaneTools/AzurLaneLuaScripts');
    assert.equal(revision,commit);
    const name=path.split('/').at(-1);
    const bytes=sourceDir?await readFile(join(sourceDir,region+'-'+name)):
      await download('https://raw.githubusercontent.com/'+repository+'/'+commit+'/'+path);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),sha256,path);
    assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),blob,path);
    tables.set(name.slice(0,-4),bytes.toString('utf8'));
  }
  assert.equal(tables.size,9);
  function record(name,id){
    const row=luaRecord(tables.get(name),name,id);
    assert(row,region+' '+name+' '+id);
    return row;
  }
  for(const [id,{index,detail,collectionId,wiki,provenance}] of Object.entries(ships)){
    const group=record('ship_data_group',collectionId);
    assert.deepEqual([group.group_type,group.code,group.hide],[Number(id),collectionId,0]);
    assert.equal(index.id,'lyc-'+id);
    assert.equal(provenance.clientCommit,pins.EN);
    const forms=[1,2,3,4].map(stage=>Number(id)*10+stage);
    const stats=forms.map(form=>record('ship_data_statistics',form));
    const templates=forms.map(form=>record('ship_data_template',form));
    const breaks=forms.map(form=>record(group.nationality===97?'ship_meta_breakout':'ship_data_breakout',form));
    assert.deepEqual(breaks.map(row=>row.breakout_id),[...forms.slice(1),0]);
    const skin=record('ship_skin_template',Number(id)*10);
    assert.deepEqual([skin.ship_group,skin.group_index],[Number(id),0]);
    for(const [i,form] of stats.entries()){
      const template=templates[i];
      assert.deepEqual([form.id,form.type,form.nationality,form.skin_id],[forms[i],group.type,group.nationality,skin.id]);
      assert.deepEqual([template.id,template.group_type,template.type],[form.id,Number(id),form.type]);
      assert.deepEqual([form.name,nations[form.nationality],hulls[form.type],rarities[form.rarity]],
        [detail.names[region.toLowerCase()],index.nation,index.hull,index.rarity]);
    }
    const [base,,,final]=stats,template=templates.at(-1);
    assert.equal(final.star,detail.stars.value);
    assert.equal(template.star_max,final.star);
    for(const [i,key] of attributes.entries())if(key){
      // The wiki displays integral SPD, whereas the extracted client retains fractions.
      assert.equal(wiki.stats.levelBase[key],key==='speed'?Math.floor(base.attrs[i]):base.attrs[i],region+' '+id+' '+key);
    }
    assert.deepEqual(detail.skills.map(skill=>skill.id),template.buff_list_display);
    if(index.hull==='DD'){
      const auxiliary=id==='90115';
      assert.deepEqual(template.specific_type,[auxiliary?'AUX':'GNR']);
      assert.match(wiki.limitBreaks[2].join(' '),auxiliary?/Aux Gear by 30%/:/shots required.*halved/);
    }
    for(const skill of detail.skills){
      const row=record('skill_data_template',skill.id);
      assert.equal(row.id,skill.id);
      if(region==='EN')assert.equal(row.name,skill.names.en);
      assert.equal(skill.color,{1:'red',2:'blue',3:'yellow'}[row.type]);
      if(id==='10213'){
        const maxima={10880:['60.0%','30.0%'],4091:['40.0%','20.0%'],153130:['Lv.10','6.0%','10.0%']};
        if(maxima[skill.id]){
          assert.equal(row.max_level,10);
          assert.deepEqual(row.desc_add.map(values=>values.at(-1)[0]),maxima[skill.id]);
        }
        assert.equal(Boolean(skill.retrofitOnly),skill.id===153130);
      }
    }
    const manifest=gameShipSlots(id);
    assert.deepEqual([manifest.shipId,manifest.hullId,manifest.slots.length],[collectionId,group.type,5]);
    for(const [i,slot] of manifest.slots.entries()){
      assert.deepEqual(slot.types,template['equip_'+(i+1)]);
      if(i>=3)continue;
      assert.equal(wiki.slots[i].minEfficiency,base.equipment_proficiency[i]);
      assert.equal(slot.maxEfficiency,final.equipment_proficiency[i]);
      assert.equal(wiki.slots[i].maxEfficiency,slot.maxEfficiency);
      // The two BBs' final main-gun counts are in their last breakout's weapon
      // list. Their base_list and preloaded salvos are distinct client fields.
      const mounts=group.type===5&&i===0?breaks[2].weapon_ids.length:final.base_list[i];
      assert.equal(slot.maxMounts,mounts);
      assert.equal(wiki.slots[i].maxMounts,mounts);
      if(id==='10213')continue; // Retain the original ship's slot manifest.
      assert.equal(slot.clientBaseMounts,final.base_list[i]);
      assert.equal(slot.parallel,final.parallel_max[i]);
      assert.equal(slot.preload,final.preload_count[i]);
      assert.equal(slot.minEfficiency,wiki.slots[i].minEfficiency);
    }
  }
  const retrofit=ships['10213'].detail.retrofitInfo;
  const trans=record('ship_data_trans',10213);
  assert.deepEqual([trans.group_id,trans.skin_id,trans.skill_id],[10213,102139,30512]);
  assert.equal(record('ship_skin_template',retrofit.skinId).ship_group,10213);
  assert.deepEqual(retrofit.nodes.map(n=>n.id),trans.transform_list.flat().map(pair=>pair[1]));
  for(const node of retrofit.nodes){
    const raw=record('transform_data_template',node.id);
    if(region==='EN')assert.equal(node.name,raw.name);
    assert.deepEqual([node.minLevel,node.stars,node.requires,node.effects],
      [raw.level_limit,raw.star_limit,raw.condition_id,raw.effect]);
  }
  assert.equal(record('transform_data_template',30511).skin_id,retrofit.skinId);
  assert.equal(record('transform_data_template',30512).skill_id,153130);
  console.log('PASS',region,commit,'7 groups, 28 forms, 5 equipment positions each, skills and 12 retrofit nodes');
}

// Wiki replay can run separately from the client-only CI audit.
if(process.env.SOLSTICE_SHIP_WIKI || process.argv.includes('--wiki')){
  const revids=Object.values(ships).map(ship=>ship.provenance.wikiRevision).join('|');
  const query=new URLSearchParams({action:'query',format:'json',formatversion:2,revids,
    prop:'revisions',rvslots:'main',rvprop:'ids|content|timestamp'});
  const pages=JSON.parse(process.env.SOLSTICE_SHIP_WIKI?await readFile(process.env.SOLSTICE_SHIP_WIKI):
    await download('https://azurlane.koumakan.jp/w/api.php?'+query)).query.pages;
  for(const [id,{wiki,provenance,detail}] of Object.entries(ships)){
    const page=pages.find(p=>p.title===wiki.pageTitle);
    const revision=page.revisions.find(r=>r.revid===provenance.wikiRevision);
    assert.equal(revision.timestamp,provenance.wikiRevisionDate);
    const text=revision.slots.main.content;
    const fields=extractShipFields(text);
    const facts=parseWikiShipFacts(text,id,{pageTitle:page.title,revision:revision.revid});
    assert(facts,'Wrong GroupID for '+page.title);
    assert.deepEqual([fields.Class,fields.Type,fields.Nationality],[detail.class,detail.hullType,detail.nationality]);
    facts.dropNote=null; // Availability follows regional notices.
    if(id==='10213'){
      assert.equal(fields.DLight,'1');
      assert.match(text,/\|\s*D10-3\s*=\s*1\b/);
      for(const [level,suffix] of [[100,'Kai'],[120,'Kai120'],[125,'Kai125']]){
        const row={...facts.stats['level'+level],speed:Number(fields.SpeedKai)};
        const keys={health:'Health',firepower:'Fire',antiwar:'AA',torpedo:'Torp',aviation:'Air',
          reload:'Reload',evasion:'Evade',accuracy:'Acc',antisub:'ASW'};
        for(const [stat,key] of Object.entries(keys))row[stat]=Number(fields[key+suffix]);
        facts.stats['level'+level+'Retrofit']=row;
      }
      assert.deepEqual(detail.retrofitInfo.efficiency,[1,2,3].map(n=>parseFloat(fields['Eq'+n+'EffInitKai'])/100));
    }
    assert.deepEqual(JSON.parse(JSON.stringify(facts)),wiki);
  }
  console.log('PASS 7 wiki revisions, stats through level 125, retrofit values, equipment and limit breaks');
}

// An icon may be shared between skill levels, so use the GroupID-matched
// wiki field rather than turning the displayed skill's ID into a filename.
const icons=new Map();
const assetPin=JSON.parse(await readFile(new URL('../docs/reconciliation/solstice-sources.json',import.meta.url))).artworkCommit;
for(const {detail,wiki,provenance} of Object.values(ships)){
  assert.equal(provenance.skillIconCommit,assetPin);
  for(const skill of detail.skills){
    const label=skill.wikiIconLabel||skill.names.en;
    assert([label,label+' II'].includes(skill.names.en)||
      (skill.retrofitOnly&&label==='(Retrofit) '+skill.names.en));
    const icon=wiki.skillIcons[label];
    assert(Number.isSafeInteger(icon)&&icon>0);
    const url='https://raw.githubusercontent.com/Fernando2603/AzurLane/'+provenance.skillIconCommit+'/images/skill/'+icon+'.png';
    icons.set(url,batch.skillIconHashes[icon]);
    assert.match(icons.get(url),/^[a-f0-9]{64}$/);
  }
}
assert.equal(icons.size,23);
assert.equal(Object.keys(batch.skillIconHashes).length,icons.size);
if(process.argv.includes('--icons')){
  for(const [url,sha256] of icons){
    const bytes=await download(url);
    assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[128,128]);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),sha256,url);
  }
  console.log('PASS 23 unique skill icon PNGs');
}
