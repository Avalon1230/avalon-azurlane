// Compare the curated current-ship record with all four forms at the same EN revision.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {basename} from 'node:path';
import {gameShipSlots} from '../src/game-slot-manifest.js';
import {normalizeEquipment} from '../src/remote.js';
import {loadoutDisplaySlots,candidatesForSlot} from '../src/loadout-intelligence.js';

export async function verifyForgeIntake(record,revision,tables){
  const batch=JSON.parse(await readFile(new URL('../data/live-content/forge-december-2026.json',import.meta.url)));
  const ship=batch.ships['970115'];
  for(const source of batch.clientSources){
    assert.equal(source.commit,revision);
    const text=tables[basename(source.path,'.lua')];
    assert.equal(createHash('sha256').update(text).digest('hex'),source.sha256,source.path);
  }
  // Keep the audited client decision and display code pinned. Never execute remote Lua.
  for(const [name,digest] of Object.entries({
    ship:'c1168a01a82e9607149283547aacad79716d2cbb78167b1a7a0568aacbbe0010',
    equipment:'10c97941fc268cf9bf8be79a700434ae0884e6d2c6979860c557de1bb6f3d27b'
  }))assert.equal(createHash('sha256').update(tables[name]).digest('hex'),digest,'Review EN model/vo/'+name+'.lua before changing eligibility');
  const id=Number(ship.sourceId), group=record('ship_data_group',ship.collectionId);
  assert.deepEqual([group.code,group.group_type,group.nationality],[30068,id,97]);
  const forms=[1,2,3,4].map(stage=>record('ship_data_statistics',id*10+stage));
  const base=forms[0], final=forms[3], template=record('ship_data_template',final.id);
  for(const form of forms){
    assert.deepEqual([form.name,form.type,form.rarity,form.nationality,form.skin_id],['Le Terrible META',1,5,97,9701150]);
  }
  assert.equal(template.group_type,id);
  assert.deepEqual([ship.index.id,ship.index.name,ship.index.hull,ship.index.rarity,ship.index.nation],['lyc-'+id,final.name,'DD','Super Rare','META']);
  assert.deepEqual([ship.slots.shipId,ship.slots.hullId,ship.detail.stars.value,ship.detail.armor],[group.code,template.type,final.star,'Light']);
  assert.equal(base.armor_type,1);
  const keys=['health','firepower','torpedo','antiwar','aviation','reload',null,'accuracy','evasion','speed','luck','antisub'];
  assert.deepEqual(ship.detail.stats.levelBase,Object.fromEntries(keys.flatMap((key,i)=>key?[[key,base.attrs[i]]]:[])));
  const sync=record('ship_strengthen_meta',id);
  assert.equal(sync.synchronize,5000);
  assert.deepEqual(sync.award_display[sync.target.indexOf(sync.synchronize)],[4,base.id,1]);
  assert.match(ship.detail.obtainedFrom.obtainedFrom,/5,000 synchronization points/);
  const skin=record('ship_skin_template',final.skin_id);
  const art=ship.artwork[0];
  assert.deepEqual([skin.id,skin.ship_group,skin.group_index,skin.painting],[Number(art.id),Number(art.shipId),0,art.paintingKey]);
  assert.deepEqual(ship.detail.skills.map(s=>s.id),template.buff_list_display);
  for(const skill of ship.detail.skills)assert.equal(skill.names.en,record('skill_data_template',skill.id).name);
  assert.deepEqual(forms.map(f=>f.base_list),[[1,1,1],[1,1,1],[1,2,1],[1,2,1]]);
  assert.deepEqual(forms.map(f=>f.preload_count),[[0,0,0],[0,0,0],[0,1,0],[0,1,0]]);
  assert.deepEqual(forms.map(f=>f.equipment_proficiency),[[1.4,1.2,1.15],[1.45,1.2,1.15],[1.55,1.2,1.15],[1.6,1.25,1.2]]);
  const breaks=forms.map(f=>record('ship_meta_breakout',f.id));
  assert.deepEqual(breaks.map(b=>b.breakout_id),[forms[1].id,forms[2].id,final.id,0]);
  assert.match(breaks[1].breakout_view,/Torpedo base \+1\/Torpedo preload \+1/);
  assert.equal(ship.slots.slots.length,5);
  for(const [i,slot] of ship.slots.slots.entries()){
    assert.deepEqual(slot.types,template['equip_'+(i+1)]);
    assert.equal(slot.minEfficiency,base.equipment_proficiency[i]??null);
    assert.equal(slot.maxEfficiency,final.equipment_proficiency[i]??null);
    assert.equal(slot.maxMounts,final.base_list[i]??null);
    assert.equal(slot.preload,final.preload_count[i]);
  }
  const kongou=record('ship_data_template',304014), gun=record('equip_data_template',7040);
  assert.deepEqual([kongou.group_type,kongou.type,kongou.equip_2],[30401,4,[1,2]]);
  assert(kongou.equip_2.includes(gun.type) && !gun.ship_type_forbidden.includes(kongou.type));
  assert(record('equip_data_template',11260).ship_type_forbidden.includes(template.type));
  for(const item of [760,780])assert.equal(record('equip_data_template',item).equip_limit,760);
  console.log('PASS Le Terrible META collection, four progression forms, original skin, five equipment slots and four skills');
}

// Reproduce QA's join on the pinned roster. Each candidate must agree with the
// actual ship template even if its hull is absent from both display arrays.
export async function verifyMountEligibility(record,gear){
  const inventory=JSON.parse(await readFile(new URL('../docs/reconciliation/inventory.json',import.meta.url)));
  const guns=normalizeEquipment(gear).filter(item=>gear[item.sourceId].mainMount);
  const outsideDisplayByShip={};
  let manifests=0, combinations=0, outsideDisplay=0;
  for(const id of [...inventory.roster.ids,'970115']){
    const manifest=gameShipSlots(id);
    if(!manifest)continue;
    const form=['10000','10001','10002'].includes(id)?1:4;
    const template=record('ship_data_template',Number(id)*10+form);
    assert.equal(template.star,template.star_max);
    assert.equal(String(template.group_type),id);
    assert.equal(manifest.hullId,template.type);
    assert.equal(manifest.slots.length,5);
    manifests++;
    const ship={sourceId:id,hull:String(template.type)};
    const slots=loadoutDisplaySlots({id},null,manifest,ship);
    for(const [index,slot] of manifest.slots.entries()){
      const types=template['equip_'+(index+1)];
      assert.deepEqual(slot.types,types,id+' slot '+(index+1));
      const actual=candidatesForSlot(ship,slots[index],guns).map(item=>item.sourceId);
      const expected=guns.filter(item=>{
        const gun=gear[item.sourceId];
        return types.includes(gun.type)&&!gun.forbidden.includes(template.type);
      });
      assert.deepEqual(actual.sort(),expected.map(item=>item.sourceId).sort(),id+' slot '+(index+1));
      if(id==='970115')continue;
      combinations+=expected.length;
      for(const item of expected){
        const gun=gear[item.sourceId];
        if(gun.mainMount.includes(template.type)||gun.secondaryMount.includes(template.type))continue;
        outsideDisplayByShip[id]=(outsideDisplayByShip[id]??0)+1;
        outsideDisplay++;
      }
    }
  }
  const affected=Object.keys(outsideDisplayByShip).length;
  assert.deepEqual([manifests,combinations,outsideDisplay,affected],[862,40432,1545,53]);
  const report=JSON.parse(await readFile(new URL('../docs/reconciliation/report.json',import.meta.url)));
  assert.deepEqual(report.equipment.gearLab.pinnedRosterGunChoices,{eligible:combinations,outsideDisplay,outsideDisplayByShip});
  console.log('PASS',manifests,'EN slot manifests and',combinations,'pinned-roster gun choices including',outsideDisplay,'display exceptions on',affected,'ships');
}
