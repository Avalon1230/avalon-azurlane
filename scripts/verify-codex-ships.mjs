import {clientResponse} from './client-response.mjs';
// Validate the reviewed extract against immutable EN client tables without executing Lua.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {basename,join} from 'node:path';
import {luaRecord} from './lua-data.mjs';
import {parseWikiShipFacts} from '../src/wiki-ship-facts.js';

const batch=JSON.parse(await readFile(new URL('../data/live-content/december-2026.json',import.meta.url)));
const sourceDir=process.env.CODEX_SOURCE_DIR;
const tables=new Map();
for(const source of batch.clientSources){
  assert.match(source.commit,/^[a-f0-9]{40}$/);
  const file=basename(source.path);
  let bytes;
  if(sourceDir){
    bytes=await readFile(join(sourceDir,file));
  }else{
    const url='https://raw.githubusercontent.com/'+source.repository+'/'+source.commit+'/'+source.path;
    const response=await clientResponse(url);
    assert(response.ok,'EN client source unavailable: '+response.status+' '+url);
    bytes=Buffer.from(await response.arrayBuffer());
  }
  assert.equal(createHash('sha256').update(bytes).digest('hex'),source.sha256,file);
  tables.set(file,bytes.toString('utf8'));
}
function client(table,id){
  const row=luaRecord(tables.get(table+'.lua'),table,id);
  assert(row,table+' missing ID '+id);
  return row;
}
const factions={7:'Northern Parliament',97:'META'};
const rarities={4:'Elite',5:'Super Rare'};
const hulls={1:'DD',2:'CL',5:'BB'};
for(const [id,ship] of Object.entries(batch.ships)){
  const form=id+'4';
  const group=client('ship_data_group',ship.collectionId);
  const stats=client('ship_data_statistics',form);
  const template=client('ship_data_template',form);
  assert.equal(String(group.group_type),id);
  assert.equal(String(template.group_type),id);
  assert.equal(group.nationality,stats.nationality);
  assert.equal(ship.index.nation,factions[stats.nationality]);
  assert.equal(ship.index.hull,hulls[stats.type]);
  assert.equal(ship.index.rarity,rarities[stats.rarity]);
  assert.equal(ship.index.name,stats.name);
  assert.equal(ship.index.id,'lyc-'+id);
  assert.equal(ship.slots.hullId,template.type);
  assert.equal(ship.slots.slots.length,5);
  for(const [i,slot] of ship.slots.slots.entries()){
    assert.deepEqual(slot.types,template['equip_'+(i+1)]);
    if(i>=3)continue;
    assert.equal(slot.maxEfficiency,stats.equipment_proficiency[i]);
    const base=stats.base_list[i];
    assert.equal(slot.clientBaseMounts??base,base);
    const mountIncreases=i===0 ? ship.wiki.limitBreaks.flat().reduce((n,label)=>
      n+Number(label.match(/^Main Gun Mount \+(\d+)$/i)?.[1]||0),0) : 0;
    assert.equal(slot.maxMounts,base+mountIncreases,'unconditional mounts '+id+' slot '+(i+1));
  }
  assert.equal(String(ship.artwork[0].id),String(stats.skin_id));
  for(const skin of ship.artwork){
    const skinRecord=client('ship_skin_template',skin.id);
    assert.equal(String(skinRecord.ship_group),id);
    if(skinRecord.group_index!==0)assert.equal(skin.name,skinRecord.name);
  }
  for(const skill of ship.detail.skills){
    assert(template.buff_list_display.includes(skill.id),'skill not in form '+form+': '+skill.id);
    assert.equal(client('skill_data_template',skill.id).name,skill.names.en);
  }
}
// Optional replay of the four-page, revision-pinned wiki query recorded in the ledger.
if(process.env.CODEX_WIKI_RESPONSE){
  const raw=JSON.parse(await readFile(process.env.CODEX_WIKI_RESPONSE,'utf8'));
  for(const ship of Object.values(batch.ships)){
    const page=Object.values(raw.query.pages).find(p=>p.title===ship.wiki.pageTitle);
    const rev=page?.revisions.find(r=>r.revid===ship.provenance.wikiRevision);
    assert(rev,'missing wiki revision for '+ship.index.name);
    const facts=parseWikiShipFacts(rev.slots.main.content,ship.sourceId,{revision:rev.revid,pageTitle:page.title});
    assert(facts,'wiki GroupID mismatch: '+ship.sourceId);
    assert.deepEqual(JSON.parse(JSON.stringify(facts.stats)),ship.wiki.stats);
    assert.deepEqual(facts.limitBreaks,ship.wiki.limitBreaks);
  }
  console.log('PASS revision-pinned wiki GroupIDs, stats and limit breaks');
}
console.log('PASS reviewed ship identities, five slots, skills and original skin IDs against '+tables.size+' pinned EN files');
