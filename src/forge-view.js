import {FORGE_GEAR,FORGE_MATERIALS,FORGE_MATERIAL_SOURCES} from './forge-data.js';
import {CLIENT_URL,craftingPaths,pathCost,recipesFrom,recipesTo,recipeTargets,statNames} from './forge.js';
import {FORGE_WEAPONS} from './forge-weapon-data.js';
import {COMBAT_DATA} from './combat-data.js';
import {reloadSeconds,supportedGun} from './combat-mechanics.js';
import {EQUIPMENT_TYPE_HULL_SLOTS,possibleEquipmentHulls} from './catalog-filters.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n.toLocaleString('en-US');
const gearName=id=>FORGE_GEAR[id].name+' T'+FORGE_GEAR[id].tech;
const gearLink=id=>'<a class="text-link" href="#/equipment/'+id+'">'+esc(gearName(id))+'</a>';
const link=(url,label)=>'<a class="text-link" href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+'</a>';
const clientLink=link(CLIENT_URL,'Pinned EN client tables');
const field=(key,value)=>'<div><dt>'+esc(key)+'</dt><dd>'+esc(value)+'</dd></div>';
function costList(coins,materials){
  return '<ul class="forge-cost"><li>'+fmt(coins)+' coins</li>'+Object.entries(materials).map(([id,count])=>
    '<li>'+fmt(count)+' × '+esc(FORGE_MATERIALS[id])+'</li>').join('')+'</ul>';
}
function pathDetails(steps){
  const costs=pathCost(steps);
  return '<details><summary>From '+esc(gearName(steps[0].from))+' · '+steps.length+' crafts · '+fmt(costs.coins)+' coins</summary>'+
    '<ol>'+steps.map(step=>'<li>'+gearLink(step.from)+' → '+gearLink(step.to)+costList(step.coins,Object.fromEntries(step.materials))+'</li>').join('')+
    '</ol><strong>Total from one starting item</strong>'+costList(costs.coins,costs.materials)+'</details>';
}
function materialRoute(id){
  const route=FORGE_MATERIAL_SOURCES[id];
  if(!Object.hasOwn(FORGE_MATERIAL_SOURCES,id))return 'Acquisition route awaiting verification.';
  const parts=[];
  if(route.pack)parts.push('Choose this material from '+esc(route.pack)+'.');
  if(route.port)parts.push('Operation Siren · '+esc(route.port)+' port supply lists '+esc(route.pack||FORGE_MATERIALS[id])+'.');
  if(route.randomContainer)parts.push('Operation Siren · Liverpool port supply lists the '+esc(route.randomContainer)+' with a random reward of this tier. Its chance of yielding this specific material is unverified.');
  if(route.conversion)parts.push('Combine '+route.conversion.count+' × '+esc(FORGE_MATERIALS[route.conversion.from])+'.');
  return parts.join(' ');
}
export function renderMaterialSources(ids){
  if(!ids.length)return '';
  const rows=ids.map(id=>'<dt>'+esc(FORGE_MATERIALS[id]||'Material '+id)+'</dt><dd>'+materialRoute(id)+'</dd>').join('');
  const hasComponents=ids.some(id=>FORGE_MATERIAL_SOURCES[id]?.randomContainer);
  return '<details class="forge-material-sources"><summary>Where to get the materials</summary><dl>'+rows+'</dl>'+
    '<p>Port supplies can vary. Check the current shop before planning a purchase.</p>'+
    (hasComponents?'<p>The level 95 Fierce Assault daily raid also awards Gear Lab materials. The exact item pool for this raid awaits verification.</p>':'')+
    '<p class="equipment-acquisition-provenance">'+[clientLink,link('https://azurlane.koumakan.jp/w/index.php?oldid=309099','Operation Siren port supplies'),
      ...(hasComponents?[link('https://azurlane.koumakan.jp/w/index.php?oldid=309002','Fierce Assault rewards')]:[])].join(' · ')+'</p></details>';
}
// A recipe can start at any intermediate item. Shared upstream branches may
// yield identical suffixes, so show each distinct remaining route only once.
export function ownedRoutes(id,snapshot){
  if(snapshot?.error||!snapshot?.data?.equipment)return [];
  const routes=new Map();
  for(const path of craftingPaths(id)){
    path.forEach(({from},index)=>{
      const quantity=snapshot.data.equipment[from]?.quantity;
      if(!Number.isSafeInteger(quantity)||quantity<1)return;
      const steps=path.slice(index);
      routes.set(JSON.stringify(steps),{steps,quantity});
    });
  }
  return [...routes.values()].sort((a,b)=>a.steps.length-b.steps.length);
}
function inventoryRoutes(id,snapshot){
  const routes=ownedRoutes(id,snapshot);
  if(!routes.length)return '';
  return '<h4>Start with your gear</h4><p>Recorded totals include equipped copies. Check availability and materials before crafting.</p>'+
    routes.map(({steps,quantity})=>'<article class="forge-route"><strong>'+gearLink(steps[0].from)+' · '+fmt(quantity)+' recorded</strong>'+
      pathDetails(steps)+'</article>').join('')+'<h4>All recipes</h4>';
}
export function renderRecipe(id,snapshot){
  if(!Object.hasOwn(FORGE_GEAR,id))return '';
  const next=[...new Set(recipesFrom(id).map(step=>step.to))];
  const steps=recipesTo(id);
  const routes=steps.map((last,i)=>{
    const paths=craftingPaths(last.from).filter(p=>p.length);
    return '<article class="forge-route"><h4>'+(steps.length>1?'Option '+(i+1)+' · ':'')+'Craft from '+gearLink(last.from)+'</h4>'+
      costList(last.coins,Object.fromEntries(last.materials))+paths.map(path=>pathDetails([...path,last])).join('')+'</article>';
  }).join('');
  const materialIds=[...new Set(craftingPaths(id).flat(1).flatMap(step=>step.materials.map(([key])=>key)))];
  return '<section class="forge-panel" aria-label="Gear Lab recipe"><h3>Gear Lab</h3>'+inventoryRoutes(id,snapshot)+
    (routes||'<p>This item starts a Gear Lab branch. See its acquisition records for other sources.</p>')+
    renderMaterialSources(materialIds)+
    (next.length?'<p><strong>Builds into</strong> '+next.map(gearLink).join(' · ')+'</p>':'')+
    '<p class="equipment-acquisition-provenance">'+clientLink+'</p></section>';
}
const targets=[...recipeTargets].sort((a,b)=>gearName(a).localeCompare(gearName(b))||a-b);
export function renderRecipeResult(id,snapshot){
  return Object.hasOwn(FORGE_GEAR,id)?gearLink(id)+renderRecipe(id,snapshot):'';
}
export function renderGearLabPicker(selected='',open=false,snapshot){
  return '<details class="forge-directory" id="forge-directory"'+(open?' open':'')+'><summary>Gear Lab recipes</summary>'+
    '<div class="forge-directory-body"><label for="forge-target">Equipment to craft</label><select id="forge-target">'+
    '<option value="">Choose equipment</option>'+targets.map(id=>'<option value="'+id+'"'+(String(id)===String(selected)?' selected':'')+'>'+
    esc(gearName(id))+' · '+id+(ownedRoutes(id,snapshot).length?' · Base owned':'')+'</option>').join('')+'</select><div id="forge-recipe-result">'+renderRecipeResult(selected,snapshot)+'</div></div></details>';
}
export function renderGearLevel(item,level){
  const data=COMBAT_DATA.equipment[item.sourceId], w=data?.weapon;
  const row=item.enhancementRows?.find(r=>r.level===level);
  let out=Object.entries(row?.stats||{}).map(([k,v])=>field(statNames[k]||k,v)).join('');
  const profile=FORGE_WEAPONS[item.sourceId];
  if(profile && Number.isInteger(level) && level>=0 && level<profile.damage.length){
    const reload=reloadSeconds(profile,level,100);
    if(reload.status==='calculated')out+=field('Reload at 100 RLD',reload.value.toFixed(2)+' s');
    out+=field('Damage per projectile',profile.damage[level])+field('Damage coefficient',profile.coefficient[level]+'%');
  }else if(w && Number.isInteger(level) && level>=0 && level<=data.max){
    const reload=reloadSeconds(w,level,100);
    if(reload.status==='calculated')out+=field('Reload at 100 RLD',reload.value.toFixed(2)+' s');
    if(supportedGun(data)){
      if(Number.isFinite(w.damage?.[level]))out+=field('Damage per projectile',w.damage[level]);
      if(Number.isFinite(w.coefficient?.[level]))out+=field('Damage coefficient',Math.round(w.coefficient[level]*100)+'%');
    }
  }
  return out?'<dl class="forge-stats">'+out+'</dl>':'<p>Values for this level await verification.</p>';
}
const hullCodes=new Map(Object.values(EQUIPMENT_TYPE_HULL_SLOTS).flat().map(([id,code])=>[id,code]));
hullCodes.set(20,'DDG (vanguard)');
hullCodes.set(21,'DDG (main fleet)');
const classList=ids=>ids.map(n=>hullCodes.get(n)||'Hull '+n).join(', ')||'None listed';
export function renderForgeDossier(item,snapshot){
  if(!['fernando','forge-client','avalon-verified'].includes(item?.source) || !/^\d+$/.test(String(item.sourceId)))return '';
  const id=item.sourceId, gear=FORGE_GEAR[id], data=COMBAT_DATA.equipment[id], w=data?.weapon;
  const profile=FORGE_WEAPONS[id];
  const levels=[...new Set([...(item.enhancementRows||[]).map(r=>r.level),...(profile?.reload||w?.reload||[]).map((_,i)=>i)])].sort((a,b)=>a-b);
  let firing='';
  if(profile){
    firing=['Light armor','Medium armor','Heavy armor'].map((name,i)=>field(name,Math.round(profile.armor[i]*100)+'%')).join('')+
      field('Projectiles per volley',profile.projectiles)+field('Targeting range',profile.range.join('–')+' game units')+field('Firing arc',profile.angle+'°');
  }else if(supportedGun(data)&&Array.isArray(w.armor_mod)&&w.armor_mod.length===3){
    firing+=['Light armor','Medium armor','Heavy armor'].map((name,i)=>field(name,Math.round(w.armor_mod[i]*100)+'%')).join('');
    if(Number.isFinite(w.count))firing+=field('Projectiles per volley',w.count);
    if(Array.isArray(w.range))firing+=field('Weapon range',w.range.join('–')+' game units');
    if(Number.isFinite(w.delay))firing+=field('Volley duration',w.delay+' s');
  }
  const hulls=gear?possibleEquipmentHulls({typeCode:gear.type,forbiddenHullIds:gear.forbidden}):[];
  const currentSource=item.source==='avalon-verified'?link(item.sourceUrl,'EN client enhancement data'):
    item.enhancementRows?.length?link('https://github.com/Fernando2603/AzurLane/blob/main/equipment.json','Equipment enhancement feed'):'';
  const source=[currentSource,profile?clientLink:data?link('https://github.com/'+COMBAT_DATA.source.repository+'/tree/'+COMBAT_DATA.source.commit,'May 2 firing data'):''].filter(Boolean).join(' · ');
  return renderRecipe(id,snapshot)+(gear?'<section class="forge-panel"><h3>Equipment restrictions</h3><dl class="forge-stats">'+
    field('Typical classes by equipment type',hulls.join(', ')||'Check ship slots')+field('Forbidden hulls',classList(gear.forbidden))+
    (gear.mainMount?field('Main mount display classes',classList(gear.mainMount))+field('Secondary mount display classes',classList(gear.secondaryMount)):'')+
    field('Shared equipment limit',gear.limit?'One item from group '+gear.limit+' per ship':'None listed')+
    '</dl><p>The client checks the ship’s exact slot types, forbidden hulls and shared limit groups.'+
    (gear.mainMount?' The main and secondary classes are display labels. Individual ship slots can accept additional mounts.':'')+
    '</p><p class="equipment-acquisition-provenance">'+link(CLIENT_URL.replace('/tree/','/blob/')+'/model/vo/ship.lua','EN client equip rules')+'</p></section>':'')+
    (levels.length||firing?'<section class="forge-panel" aria-label="Equipment performance"><h3>Enhancement & firing data</h3>'+
    (levels.length?'<label for="forge-level">Enhancement level</label><select id="forge-level" data-equipment-id="'+id+'">'+
    levels.map(n=>'<option value="'+n+'">+'+n+'</option>').join('')+'</select><div id="forge-level-readout">'+renderGearLevel(item,levels[0])+'</div>':'')+
    (firing?'<h4>Firing characteristics</h4><dl class="forge-stats">'+firing+'</dl>':'')+
    '<p class="equipment-acquisition-provenance">'+source+'</p></section>':'');
}
