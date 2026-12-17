/** Read-only audit of December shop, track, frame and outfit records. Never execute extracted Lua. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {luaRecord} from './lua-data.mjs';
import {validateEventCatalog} from '../src/events.js';

const catalog=JSON.parse(await readFile(new URL('../data/events/catalog.json',import.meta.url)));
assert.deepEqual(validateEventCatalog(catalog),[]);
const event=id=>catalog.events.find(e=>e.id===id);
const hero=event('to-you-my-hero'),black=event('call-to-arms-black-sun');
const digest=(algorithm,bytes)=>createHash(algorithm).update(bytes).digest('hex');
const github='https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/';
const raw='https://raw.githubusercontent.com/AzurLaneTools/AzurLaneLuaScripts/';
async function fetchPinned(url){
  for(let attempt=1;;attempt++){
    try{
      const response=await fetch(url,{signal:AbortSignal.timeout(60000)});
      assert(response.ok,url+' returned HTTP '+response.status);
      return Buffer.from(await response.arrayBuffer());
    }catch(error){if(attempt===3)throw error;}
  }
}
async function read(region,kind,path){
  const key='solstice-'+region.toLowerCase(),source=catalog.sources[key+'-'+kind];
  const revision=catalog.sources[key].revision;
  assert.match(revision,/^[a-f0-9]{40}$/);
  assert.equal(source.revision,revision);
  const suffix=revision+'/'+region+'/'+path+'.lua';
  assert.equal(source.url,github+suffix);
  const cache='.audit/solstice/events/'+region+'-'+path.split('/').at(-1)+'.lua';
  const bytes=process.argv.includes('--local')?await readFile(cache):await fetchPinned(raw+suffix);
  assert.equal(digest('sha256',bytes),source.sha256,suffix);
  if(source.blob){
    const blob=Buffer.concat([Buffer.from('blob '+bytes.length+'\0'),bytes]);
    assert.equal(digest('sha1',blob),source.blob,suffix);
  }
  return bytes.toString('utf8');
}

for(const region of ['EN','JP','CN']){
  const [shop,track,frame,tasks,tips,skins]=await Promise.all([
    read(region,'shop','sharecfg/activity_shop_template'),
    read(region,'track','sharecfg/activity_event_pt'),
    read(region,'frame','sharecfg/activity_event_avatarframe'),
    read(region,'tasks','model/vo/task/avatarframetask'),
    read(region,'tips','sharecfgdata/gametip'),
    read(region,'skins','sharecfgdata/ship_skin_template')
  ]);
  const item=id=>hero.content.find(i=>i.id===id&&i.regions.includes(region));
  const rows=Array.from({length:6},(_,i)=>luaRecord(shop,'activity_shop_template',4501+i));
  assert.deepEqual(rows.map(r=>[r.activity,r.resource_type,r.resource_num,r.num_limit,r.commodity_type,r.commodity_id]),[
    [51216,66142,200,1,8,66143],[51216,66142,300,1,4,801101],[51216,66142,1,350,1,1],
    [51216,66141,150,500,8,66142],[51216,66141,8000,1,4,9705111],[51216,66141,2000,4,2,21069]
  ]);
  assert.deepEqual(rows.slice(0,2).map(r=>r.limit_args),[[['npc',51228,1]],[['npc',51228,0]]]);
  assert.match(item('le-fantasque').description,/200 .*300/);
  assert.match(item('vouchers').description,/500 .*150/);
  assert.equal(item('clemenceau-meta-'+region.toLowerCase()).cost,rows[4].resource_num);
  assert.equal(item('meta-crystals').cost,rows[5].resource_num);
  const points=luaRecord(track,'activity_event_pt',51217);
  assert.equal(points.pt,66141);
  assert.equal(points.target.length,points.drop_client.length);
  const rewards=points.target.filter((_,i)=>points.drop_client[i][1]===901161);
  assert.deepEqual(rewards,[10000,20000,40000,60000]);
  for(const n of rewards)assert(item('chevalier-paul').description.includes(n.toLocaleString('en-US')));

  const rules=luaRecord(frame,'activity_event_avatarframe',42);
  assert.deepEqual([rules.target,rules.icon_frame,rules.pt_id,rules.start_time[0]],[2800,345,67021,[2026,12,16]]);
  assert.match(black.content.find(i=>i.id==='training-frame').description,/2,800/);
  // Read the task template and localized strings to disambiguate obtain vs max limit break.
  for(const key of ['avatar_task_level','avatar_upgrad_3','avatar_task_ship_1','avatar_task_ship_2']){
    assert(tasks.includes('"'+key+'"')&&tips.includes('gametip.'+key+' = {'),region+' '+key);
  }
  if(region==='EN'){
    assert.match(tips,/gametip\.avatar_task_ship_1 = \{\s*tip = "Obtain /);
    assert.match(tips,/gametip\.avatar_task_ship_2 = \{\s*tip = "Fully Limit Break /);
    assert.match(tips,/gametip\.avatar_upgrad_3 = \{\s*tip = "max Limit Break /);
    assert.match(tips,/gametip\.avatar_task_level = \{\s*tip = "[^"]+must remain afloat/);
  }
  assert.equal(rules.task_level.length,5);
  assert.equal(rules.task_ship.length,5);
  const mission=(kind,group)=>black.content.find(i=>i.id===kind+'-'+group&&i.shipId===String(group)&&i.regions.includes(region));
  for(const [,group,limit,chapters,count,award] of rules.task_level){
    const task=mission('sortie',group);
    assert.deepEqual([limit,count,award],[3,10,300]);
    const stages=chapters.map(id=>hero.stages.find(s=>s.encounter.id===region.toLowerCase()+'-event-'+id).name.split(' · ')[0]);
    assert(task.name.endsWith(stages.join(' or ')));
    assert.match(task.description,/boss fleet 10 times .*maximum limit break.*must survive.*300 Training Points/);
  }
  for(const [,group,type,award] of rules.task_ship){
    const task=mission('ship',group);
    assert([1,2].includes(type));
    assert.equal(task.description,(type===1?'Obtain ':'Fully limit break ')+task.name+' for '+award+' Training Points.');
  }
  const offers=['romance-outfit-shop','romance-rental-outfits','yorktown-ii-gift-box']
    .flatMap(id=>event(id).content).filter(i=>i.skinId&&i.regions.includes(region));
  assert.equal(offers.length,region==='CN'?8:10);
  for(const offer of offers){
    const skin=luaRecord(skins,'ship_skin_template',offer.skinId);
    assert.equal(String(skin.ship_group),offer.shipId);
    if(region==='EN')assert(offer.name.endsWith(skin.name));
  }
  assert.equal(luaRecord(skins,'ship_skin_template',801101).ship_group,80110);
  assert.equal(luaRecord(skins,'ship_skin_template',801102).shop_id,71431);
  console.log('PASS '+region+' · 6 pinned sources, shop 4501–4506, track 51217, 10 frame tasks and '+offers.length+' outfit links');
}
