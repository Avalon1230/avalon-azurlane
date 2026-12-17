// EN 9.4.85. Every level is checked against all three regional tables by
// verify-solstice.mjs. Only the base template is a separate inventory item.
const enhancementRows=[250,280,310,340,370,400,430,460,490,520,550,580,610,640]
  .map((durability,level)=>({level,stats:level<=10?{durability}:{durability,anti_siren:level-10}}));

export const guardiansHeart={
  id:'fer-91420',sourceId:'91420',source:'avalon-verified',verified:'sourced',
  name:"Guardian's Heart",category:'Auxiliary',typeCode:10,rarity:'Super Rare',rarityCode:5,
  nationalityCode:8,equipLimit:0,forbiddenHullIds:[],
  enhancementRows,enhancement:'+13',stats:enhancementRows.at(-1).stats,
  acquisition:'Complete Le Fantasque’s clue hunt during To You, My Hero.',
  summary:'Protector’s Heart activates only on Le Fantasque. After 15 seconds she fires a level 10 supporting barrage. She and the leading vanguard ship each gain a barrier worth 2% of their own maximum HP for up to 15 seconds. If she leads, she gets one 4% barrier instead.',
  sourceUrl:'https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/410061ec19cede65943ee5dc46422de6521c8830/EN/sharecfgdata/equip_data_statistics.lua'
};
