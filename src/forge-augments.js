import {FORGE_AUGMENTS} from './forge-data.js';

// Koumakan page revisions identify the original game icons. Skill summaries use the paired EN client skill IDs.
export const augmentEvidence = {
  15760:{revision:309012,image:'8/81',change:'The main-gun damage buff rises from 30% to 50%. The improved barrage can trigger every 5 seconds, down from 10.'},
  15780:{revision:309013,image:'e/e7',change:'Adds firepower and accuracy at battle start. Odd-numbered salvos briefly stop enemies and make them take more shelling damage from Kaga(BB) for 8 seconds.'},
  15800:{revision:309014,image:'9/96',change:'Keeps the Vanguard firepower command and also increases the efficiency of London’s second equipment slot at battle start.'},
  15820:{revision:309015,image:'4/49',change:'Sakura Empire gear shortens Kongou’s main-gun loading time by 10%. Allied Kongou-class battleships can gain stacking shelling damage when they fire, up to three stacks.'},
  15840:{revision:309016,image:'3/3a',change:'U-522 lays mines after 3 seconds. With another Iron Blood submarine in the fleet, a triggered mine launches a barrage that can cause flooding.'}
};
export function forgeAugmentIconUrl(owner,id){
  const record=FORGE_AUGMENTS[owner];
  if(!record || String(record.id)!==String(id))return null;
  return 'https://azurlane.netojuu.com/images/'+augmentEvidence[record.id].image+'/Augment_'+record.icon+'.png';
}
export function forgeAugment(notice){
  const r=FORGE_AUGMENTS[notice.shipGroupId];
  if(!r)return null;
  const evidence=augmentEvidence[r.id];
  return {...notice,id:'aug-announced-'+notice.shipGroupId,sourceId:String(r.id),kind:'augment',source:'forge-client',
    name:notice.name,category:'Augment',typeCode:r.type,limitGroup:r.collection,rarityCode:5,rarity:'Super Rare',
    obtainable:null,craftable:r.craftable,serverEN:true,stats:r.stats.map(s=>({...s})),matchLevel:'ship-specific',
    originalSkillId:r.oldSkill,upgradedSkillId:r.newSkill,from:r.from,to:r.to,change:evidence.change,
    wikiUrl:'https://azurlane.koumakan.jp/w/index.php?oldid='+evidence.revision};
}
