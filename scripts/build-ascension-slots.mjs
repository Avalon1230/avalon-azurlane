/** Extract a bounded, exact-ID supplement. Never execute downloaded Lua. */
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {basename,join} from 'node:path';
import assert from 'node:assert/strict';
import {luaRecord} from './lua-data.mjs';
import {researchProgression} from '../src/research-progression.js';

const ledger=JSON.parse(await readFile(new URL('../docs/reconciliation/ascension-slots.json',import.meta.url)));
const input=process.env.ASCENSION_SLOT_DIR;
async function bytes(url,file){
  if(input)return readFile(join(input,file));
  const res=await fetch(url,{headers:{'User-Agent':'AVALON (https://github.com/Avalon1230/avalon-azurlane)'},signal:AbortSignal.timeout(60000)});
  assert(res.ok,file+' unavailable '+res.status);
  return Buffer.from(await res.arrayBuffer());
}
const tables={};
for(const [path,hash] of Object.entries(ledger.hashes)){
  const file=basename(path),data=await bytes('https://raw.githubusercontent.com/AzurLaneTools/AzurLaneLuaScripts/'+ledger.revision+'/EN/'+path,file);
  assert.equal(createHash('sha256').update(data).digest('hex'),hash,file);
  tables[basename(path,'.lua')]=data.toString('utf8');
}
function row(table,id){
  const record=luaRecord(tables[table],table,id);
  assert.equal(record?.id??record?.code,Number(id),table+' '+id);
  return record;
}
const byGroup=new Map();
for(const match of tables.ship_data_group.matchAll(/pg\.base\.ship_data_group\[(\d+)\] = \{[^{}]*?group_type = (\d+),/g)){
  const id=match[2];
  if(!Object.hasOwn(ledger.wiki,id))continue;
  assert(!byGroup.has(id),'ambiguous group '+id);
  byGroup.set(id,Number(match[1]));
}
const supplement={};
for(const [id,code] of byGroup){
  const group=row('ship_data_group',code),form=Number(id+'4');
  const stats=row('ship_data_statistics',form),template=row('ship_data_template',form);
  assert.equal(template.group_type,Number(id));
  assert.equal(group.group_type,Number(id));
  assert.equal(group.nationality,stats.nationality);
  assert.equal(template.type,stats.type);
  assert.equal(template.type,group.type);
  assert.equal(template.star,template.star_max);
  const research=code>=20043&&code<=20047;
  const model=research?researchProgression(id,{dev:30,fate:0}):null;
  if(research)assert.equal(model.formId,form);
  const slots=[1,2,3,4,5].map(n=>{
    const types=template['equip_'+n];
    assert(types.length&&types.every(Number.isSafeInteger));
    if(n>3)return [types,null,null];
    const i=n-1;
    const efficiency=model?.slots[i].efficiency??stats.equipment_proficiency[i];
    if(model)assert.deepEqual(model.slots[i].types,types);
    return [types,Math.round(efficiency*10000),stats.base_list[i]];
  });
  // For BB guns, base_list can omit additional salvos. Count explicit
  // permanent main gun upgrades from the FIRST form only, never twice.
  if(slots[0][0].includes(4)){
    let mounts=row('ship_data_statistics',Number(id+'1')).base_list[0];
    if(research)assert.equal(researchProgression(id,{dev:0}).slots[0].mounts,mounts);
    for(const n of [1,2,3]){
      const stage=row('ship_data_breakout',Number(id+n));
      assert.equal(stage.breakout_id,Number(id+n)+1);
      for(const m of stage.breakout_view.matchAll(/Main gun base \+(\d+)/g))mounts+=Number(m[1]);
      if(research){
        const step=researchProgression(id,{dev:n*10});
        assert.equal(step.formId,stage.breakout_id);
        assert.equal(step.slots[0].mounts,mounts);
      }
    }
    slots[0][2]=mounts;
  }
  if(model)assert.deepEqual(slots.slice(0,3).map(slot=>slot[2]),model.slots.map(slot=>slot.mounts));
  supplement[id]=[code,template.type,slots];
}
assert.deepEqual(Object.keys(supplement),Object.keys(ledger.wiki));
// Optional independent comparison of all 117 primary positions. No wiki
// content is used as an input to the generated file.
if(process.argv.includes('--wiki')){
  const ids=Object.keys(ledger.wiki),verified=new Set();
  for(let i=0;i<ids.length;i+=10){
    const revids=ids.slice(i,i+10).map(id=>ledger.wiki[id].revision).join('|');
    const url=new URL('https://azurlane.koumakan.jp/w/api.php');
    url.search=new URLSearchParams({action:'query',format:'json',formatversion:'2',prop:'revisions',rvprop:'ids|timestamp|content',rvslots:'main',revids});
    if(i&&!input)await new Promise(done=>setTimeout(done,1200));
    const payload=JSON.parse(await bytes(url,'wiki'+i+'.json'));
    for(const page of payload.query.pages){
      const rev=page.revisions[0],text=rev.slots.main.content;
      const id=text.match(/\|\s*GroupID\s*=\s*(\d+)\s*$/m)?.[1];
      assert.deepEqual(ledger.wiki[id],{title:page.title,revision:rev.revid,timestamp:rev.timestamp});
      for(const n of [1,2,3]){
        const field=(key,suffix='')=>Number(text.match(new RegExp('\\|\\s*Eq'+n+key+'\\s*=\\s*([\\d.]+)'+suffix+'\\s*$','m'))?.[1]);
        assert.deepEqual(supplement[id][2][n-1].slice(1),[Math.round(field('EffInitMax','%')*100),field('BaseMax')],id+' slot '+n);
      }
      verified.add(id);
    }
  }
  assert.equal(verified.size,ids.length);
  console.log('PASS independent wiki checks',verified.size,'ships');
}
const target=new URL('../src/ascension-slots.js',import.meta.url);
const output='// Generated by scripts/build-ascension-slots.mjs from EN '+ledger.revision+'\nexport const ASCENSION_SLOTS={\n'+
  Object.entries(supplement).map(([id,slots])=>'  "'+id+'":'+JSON.stringify(slots)).join(',\n')+'\n};\n';
if(process.argv.includes('--write'))await writeFile(target,output);
else assert.equal(await readFile(target,'utf8'),output);
console.log('PASS',byGroup.size,'five-slot manifests');
