/** Create a factual coverage inventory, never a copy of the upstream catalog or artwork. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseEquipmentDrops} from '../src/equipment-acquisition.js';
import {luaTable,luaRecord} from './lua-data.mjs';

const folder=new URL('../docs/reconciliation/',import.meta.url);
export const sources=JSON.parse(await readFile(new URL('sources.json',folder)));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export const ordered=values=>[...values].sort((a,b)=>String(a).localeCompare(String(b),'en',{numeric:true}));
// Keep primitive ID lists compact and preserve readable object keys in git diffs.
export function formatJson(data){
  return JSON.stringify(data,null,2).replace(/\[\s*((?:(?:"(?:\\.|[^"\\])*"|\d+|null|true|false),?\s*)+)\]/g,
    (_,values)=>'['+values.trim().replace(/,\s*\n\s*/g,', ')+']')+'\n';
}
const nonempty=value=>value!=null&&Object.keys(value).length>0;
const group=(rows,key)=>Object.fromEntries(ordered(new Set(rows.map(key))).map(value=>[value,ordered(rows.filter(r=>key(r)===value).map(r=>r.id))]));
function sharingInventory(groupsText,skinText,skins){
  // The client selects the first collection entry for the recipient GroupID.
  const marker='pg.ship_data_group.get_id_list_by_group_type = ';
  const at=groupsText.indexOf(marker);
  assert(at>=0,'Missing GroupID index');
  const groups=luaTable(groupsText,at+marker.length).value;
  const shareFrom={};
  for(const [recipient,entries] of Object.entries(groups)){
    const group=luaRecord(groupsText,'ship_data_group',entries[0]);
    assert.equal(String(group?.group_type),recipient,'Collection GroupID mismatch');
    if(group.share_group_id.length)shareFrom[recipient]=ordered(group.share_group_id.map(String));
  }
  const shareableOwners=new Set(Object.values(shareFrom).flat());
  const skinClasses={};
  for(const row of skins){
    if(!shareableOwners.has(String(row.gid)))continue;
    const skin=luaRecord(skinText,'ship_skin_template',row.id);
    if(skin)skinClasses[skin.id]=[String(skin.ship_group),skin.skin_type];
  }
  return {shareFrom,skinClasses};
}
export function projectInputs({list,details,equipment,drops,skins,thumbTree,paintingFiles,groupsText,skinText}){
  assert.equal(thumbTree.truncated,false,'Incomplete thumbnail listing');
  assert.equal(thumbTree.sha,sources.thumbnailTree.split('/').pop(),'Thumbnail tree pin differs');
  const entries=thumbTree.tree.map(entry=>Buffer.concat([
    Buffer.from(entry.mode.replace(/^0+/,'')+' '+entry.path+'\0'),Buffer.from(entry.sha,'hex')
  ]));
  const tree=Buffer.concat(entries);
  assert.equal(createHash('sha1').update('tree '+tree.length+'\0').update(tree).digest('hex'),thumbTree.sha,'Thumbnail listing differs from Git tree');
  const ids=list.map(r=>r.id);
  assert(ids.every(id=>typeof id==='string'&&/^\d+$/.test(id)),'Invalid GroupID in ship list');
  const profiles=Object.values(details).filter(d=>details[d.id]===d&&d.names?.en);
  const requirements={
    stats:d=>nonempty(d.stats?.level120),skills:d=>!!d.skills?.length,limitBreaks:d=>!!d.limitBreaks?.length,
    retrofitFlag:d=>typeof d.retrofit==='boolean',slotEfficiencies:d=>d.slots?.some(s=>Number.isFinite(s.maxEfficiency)),
    acquisition:d=>nonempty(d.obtainedFrom)
  };
  const equipmentIds=ordered(Object.keys(equipment)),matches=parseEquipmentDrops(drops);
  const skinGroups={};
  for(const s of skins)(skinGroups[s.gid]??=[]).push(String(s.id));
  const variants={};
  for(const name of ['painting','painting_n','shipyard']){
    const pattern=new RegExp('^images/skin/(\\d+)/'+name+'\\.png$');
    variants[name]=ordered(paintingFiles.flatMap(path=>path.match(pattern)?.slice(1)||[]));
    assert(variants[name].length>0,'Empty painting tree');
  }
  return {
    roster:{ids:ordered(ids),hull:group(list,r=>r.hullType),rarity:group(list,r=>r.rarity)},
    details:{ids:ordered(profiles.map(d=>d.id)),faction:group(profiles,d=>d.nationality||'Unknown'),
      missing:Object.fromEntries(Object.entries(requirements).map(([k,f])=>[k,ordered(profiles.filter(d=>!f(d)).map(d=>d.id))])),
      conflicts:ordered(list.filter(r=>details[r.id]&&(details[r.id].hullType!==r.hullType||details[r.id].rarity!==r.rarity)).map(r=>r.id))},
    equipment:{ids:equipmentIds,missingType:equipmentIds.filter(id=>!Number.isInteger(equipment[id].type)),
      missingEligibility:equipmentIds.filter(id=>!Array.isArray(equipment[id].ship_type_forbidden)),
      missingEnhancements:equipmentIds.filter(id=>!nonempty(equipment[id].stats)),
      missingDropRecord:equipmentIds.filter(id=>!matches.has(id)),
      missingDropOrCraftLocation:equipmentIds.filter(id=>!matches.get(id)?.locations.length&&!matches.get(id)?.craftable)},
    skinGroups:Object.fromEntries(Object.entries(skinGroups).map(([id,values])=>[id,ordered(values)])),
    sharing:sharingInventory(groupsText,skinText,skins),
    assets:{thumbnails:ordered(thumbTree.tree.filter(t=>t.type==='blob'&&/^\d+\.png$/.test(t.path)).map(t=>t.path.split('.')[0])),...variants}
  };
}

async function collect(dir,download){
  const read=async name=>{
    const [url,hash]=sources.files[name];
    if(download){
      const response=await fetch(url,{signal:AbortSignal.timeout(60000)});
      if(!response.ok)throw Error(name+' source unavailable: HTTP '+response.status);
      const bytes=Buffer.from(await response.arrayBuffer());
      assert.equal(digest(bytes),hash,name+' pinned input checksum');
      await writeFile(resolve(dir,name),bytes);
    }
    const bytes=await readFile(resolve(dir,name));
    assert.equal(digest(bytes),hash,name+' pinned input checksum');
    return name.endsWith('.lua')?bytes.toString('utf8'):JSON.parse(bytes);
  };
  await mkdir(dir,{recursive:true});
  const gitDir=resolve(dir,'fernando-trees.git');
  if(download){
    const response=await fetch(sources.thumbnailTree,{signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw Error('Thumbnail source unavailable: HTTP '+response.status);
    await writeFile(resolve(dir,'thumb-tree.json'),await response.text());
    execFileSync('git',['init','--bare',gitDir]);
    execFileSync('git',['--git-dir',gitDir,'fetch','--no-tags','--depth=1','--filter=blob:none',sources.paintingRepository,sources.paintingCommit]);
  }
  const git=args=>execFileSync('git',['--git-dir',gitDir,...args],{encoding:'utf8',maxBuffer:8_000_000}).trim();
  assert.equal(git(['rev-parse',sources.paintingCommit+':images/skin']),sources.paintingTree,'Unexpected painting tree');
  const [list,details,equipment,drops,skins,groupsText,skinText]=await Promise.all(['ship-list.json','ships.json','equipment.json','drops.json','skin-list.json','ship_data_group.lua','ship_skin_template.lua'].map(read));
  return projectInputs({list,details,equipment,drops,skins,groupsText,skinText,thumbTree:JSON.parse(await readFile(resolve(dir,'thumb-tree.json'))),
    paintingFiles:git(['ls-tree','-r','--name-only',sources.paintingCommit,'--','images/skin']).split(/\r?\n/)});
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [dir,out,mode]=process.argv.slice(2);
  assert(dir&&out&&(!mode||mode==='--fetch'),'Usage: node scripts/reconciliation-inputs.mjs CACHE_DIR OUTPUT.json [--fetch]');
  await writeFile(resolve(out),formatJson(await collect(resolve(dir),mode==='--fetch')));
}
