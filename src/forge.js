import {FORGE_GEAR, FORGE_RECIPES, FORGE_REVISION} from './forge-data.js';

export const CLIENT_URL='https://github.com/AzurLaneTools/AzurLaneLuaScripts/tree/'+FORGE_REVISION+'/EN';
const byTarget=new Map(), byInput=new Map();
for(const recipe of FORGE_RECIPES){
  for(const [index,key] of [[byTarget,recipe.to],[byInput,recipe.from]]){
    if(!index.has(key))index.set(key,[]);
    index.get(key).push(recipe);
  }
}
export const recipeTargets=[...byTarget.keys()];
export const recipesFrom=id=>byInput.get(Number(id))||[];
export const recipesTo=id=>byTarget.get(Number(id))||[];
export function craftingPaths(target,visiting=new Set()){
  const id=Number(target);
  if(!Object.hasOwn(FORGE_GEAR,id))return [];
  if(visiting.has(id))throw Error('Cyclic Gear Lab recipe at '+id);
  if(!byTarget.has(id))return [[]];
  const next=new Set(visiting).add(id);
  return byTarget.get(id).flatMap(step=>craftingPaths(step.from,next).map(path=>[...path,step]));
}
export function pathCost(steps){
  let coins=0;
  const materials={};
  for(const step of steps){
    coins+=step.coins;
    for(const [id,quantity] of step.materials)materials[id]=(materials[id]||0)+quantity;
  }
  return {coins,materials};
}
export const statNames={air:'Aviation',antiaircraft:'Anti-air',antisub:'Anti-submarine',cannon:'Firepower',damage:'Listed damage',
  dodge:'Evasion',durability:'HP',hit:'Accuracy',luck:'Luck',oxy_max:'Oxygen',raid_distance:'Hunting range',
  reload:'Reload stat',speed:'Speed',torpedo:'Torpedo',anti_siren:'Operation Siren bonus (%)'};
export function reportedStats(details){
  return Object.fromEntries(Object.keys(statNames).filter(k=>Number.isFinite(details?.[k])||
    (k==='damage'&&typeof details?.damage==='string'&&details.damage.length<=45)).map(k=>[k,details[k]]));
}
