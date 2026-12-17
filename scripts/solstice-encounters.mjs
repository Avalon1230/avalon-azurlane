/** Produce one set of shared numeric fields only after comparing all three clients. */
import assert from 'node:assert/strict';
import {luaRecord} from './lua-data.mjs';

const titles={EN:'To You, My Hero',JP:'私の主人公へ',CN:'致我的主角'};
const unranked={EN:'Score does not count toward your ranking',JP:'ランキングに計算されない',CN:'不计入分数排行'};
const hard={EN:'Hard mode',JP:'高難易度ステージ',CN:'该模式难度较大'};
const unique=rows=>[...new Set(rows)].sort((a,b)=>a-b);

function regionalChapters(tables,region){
  const raw=name=>tables[region+'-'+name+'.lua'];
  function record(name,id){
    const row=luaRecord(raw(name),name,id);
    assert.equal(row?.id??row?.map,id,region+' '+name+' '+id);
    return row;
  }
  // Here every pre_chapter alternative is a singleton. A nested group would instead
  // require every chapter within it and must never be flattened into alternatives.
  assert.match(raw('chapter'),/IsCleanPrevChapter = [\s\S]*?"pre_chapter"[\s\S]*?if _\.all\([\s\S]*?:isClear\(\)\s+end\) then\s+return true/);
  assert.match(raw('chapter'),/if not slot0:isLoop\(\) then\s+return 9999[\s\S]*?use_oil_limit[\s\S]*?ExpeditionTypeMulBoss/);
  assert.match(raw('chapter'),/isTriesLimit\(\) then\s+return slot0:getTodayDefeatCount\(\) < slot0:getConfig\("count"\)/);
  assert.match(raw('attributetype'),/EliteConditionCompare[\s\S]+slot0 == 1 then\s+return slot2 < slot1/);
  assert.match(raw('shiptype'),/qianpaiquzhu = \{\s*slot0.QuZhu,\s*slot0.DaoQuV/);
  assert.match(raw('shiptype'),/zhan = \{\s*slot0.ZhanXun,\s*slot0.ZhanLie/);
  assert.match(raw('shiptype'),/hang = \{\s*slot0.QingHang,\s*slot0.ZhengHang/);

  const rows=raw('expedition_data_by_map').matchAll(/expedition_data_by_map\[(\d+)\] = \{\s+map = \d+,\s+name = "([^"]+)"/g);
  const maps=[...rows].filter(m=>m[2].includes(titles[region])).map(m=>record('expedition_data_by_map',+m[1]));
  assert.deepEqual(maps.map(m=>m.map),[2080001,2080002,2080011,2080012,2080025,2080026]);
  assert(maps.every(m=>m.on_activity===51211));
  const ids=unique(maps.flatMap(m=>m.chapterGroups.flat()));
  assert.equal(ids.length,15);
  const chapters={};
  for(const id of ids){
    const c=record('chapter_template',id);
    const map=maps.find(m=>m.map===c.map);
    assert(map.chapterGroups.flat().includes(id));
    assert([51211,51212].includes(c.act_id));
    assert.equal(c.pre_story,0);
    assert(c.pre_chapter.every(group=>group.length===1&&(!group[0]||ids.includes(group[0]))));
    const loop=luaRecord(raw('chapter_template_loop'),'chapter_template_loop',id);
    const extra=c.chapter_name==='EXTRA';
    assert.equal(!!loop,!extra);
    if(loop){
      for(const field of ['property_limitation','limitation','boss_refresh','boss_expedition_id',
        'expedition_id_weight_list','ai_refresh','ai_expedition_list'])assert.deepEqual(loop[field],c[field],field);
    }
    let difficulty={4:'Normal',5:'Hard',8:'SP'}[map.type];
    if(extra){
      assert([2080051,2080052].includes(id));
      assert(c.profiles.includes((id===2080051?unranked:hard)[region]));
      difficulty=id===2080051?'EXTRA · Unranked':'EXTRA · Hard';
    }
    const expedition=n=>record('expedition_data_template',n);
    const levels=list=>unique(list.map(n=>expedition(n).level));
    const bosses=c.boss_expedition_id.map(n=>{
      const boss=expedition(n);
      assert.equal(boss.type,99);
      return {id:n,level:boss.level};
    });
    assert.equal(bosses.length,1);
    const requirements=Object.fromEntries(c.property_limitation.map(([key,comparison,value])=>{
      assert.equal(comparison,1);
      return [key,value];
    }));
    // SP and EXTRA carry an inactive placeholder for test expedition 1.
    const elites=c.ai_refresh.some(Boolean)?c.ai_expedition_list:[];
    assert(elites.every(n=>expedition(n).type===95));
    chapters[id]={
      id,map:c.map,activity:c.act_id,code:c.chapter_name,name:c.name,difficulty,
      commander:c.unlocklevel||null,previous:c.pre_chapter.flat().filter(Boolean),daily:c.count||null,
      requirements,slots:c.limitation,mobLevels:levels(c.expedition_id_weight_list.map(([n])=>n)),
      eliteLevels:levels(elites),bosses,refresh:c.boss_refresh,
      clearingRefresh:loop?.boss_refresh??null,oil:c.use_oil_limit.length?c.use_oil_limit.map(n=>n||null):null
    };
  }
  return chapters;
}

export function solsticeChapters(tables){
  const records={};
  for(const region of Object.keys(titles)){
    for(const {name,...stage} of Object.values(regionalChapters(tables,region))){
      if(region==='EN')records[stage.id]={...stage,names:{EN:name}};
      else {
        const {names,...reference}=records[stage.id];
        assert.deepEqual(stage,reference,region+' chapter '+stage.id+' needs separate regional values');
        names[region]=name;
      }
    }
  }
  return records;
}
