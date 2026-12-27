import {escapeHtml as E} from './domain.js';
import {ENCOUNTERS,encounterRoute} from './encounters.js';

// The same predicates drive counts, registration filters and batch review.
export const collectionGoals={
  missing:{label:'Unacquired, no owned copy recorded',section:'archives',
    matches:(history,copies)=>history===false&&!copies?.length},
  conflict:{label:'Owned but marked unacquired',section:'archives',
    matches:(history,copies)=>history===false&&copies?.length>0},
  unlogged:{label:'Owned without history',section:'archives',
    matches:(history,copies)=>history===undefined&&copies?.length>0},
  reacquire:{label:'Acquired, no copies left',section:'dock',
    matches:(history,copies)=>history===true&&copies?.length===0},
  duplicate:{label:'Multiple copies',section:'dock',
    matches:(_,copies)=>copies?.length>1},
  levels:{label:'Missing copy levels',section:'dock',
    matches:(_,copies)=>copies?.some(copy=>copy.level===undefined)}
};
export function matchesGoal(goal,id,data){
  return Object.hasOwn(collectionGoals,goal)&&
    Boolean(collectionGoals[goal].matches(data.acquisition?.[id],data.ships[id]?.copies));
}

// Only published drop rows for permanent EN encounters. An award and a
// possible drop for the same group are one target, with two different rules.
const permanent=ENCOUNTERS.filter(e=>e.region==='EN'&&!e.historical&&e.drops&&
  (e.mode==='campaign'||e.run?.kind==='war-archives'));
export function collectionRoutes(targets){
  const covered=new Set(),routes=[];
  for(const entry of permanent){
    const matches=new Map();
    for(const {id,node} of entry.drops.ships){
      if(targets.has(id))matches.set(id,{id,node});
    }
    for(const {ship,clears} of entry.drops.awards){
      if(targets.has(ship))matches.set(ship,{...matches.get(ship),id:ship,clears});
    }
    if(!matches.size)continue;
    for(const id of matches.keys())covered.add(id);
    routes.push({entry,items:[...matches.values()]});
  }
  return {covered,routes:routes.sort((a,b)=>b.items.length-a.items.length)};
}

export function collectionPlan(data,ships,full){
  const ids=[...ships.keys()];
  const groups=Object.fromEntries(Object.keys(collectionGoals).map(goal=>
    [goal,ids.filter(id=>matchesGoal(goal,id,data))]));
  const tasks=Object.entries(collectionGoals).map(([goal,{label,section}])=>
    '<button type="button" data-collection-goal="'+goal+'" '+(groups[goal].length?'':'disabled')+'>'+
    '<strong>'+groups[goal].length+'</strong> '+label+'<small>'+(section==='archives'?'Archives':'My Dock')+' →</small></button>').join('');
  const {routes,covered}=collectionRoutes(new Set(groups.missing));
  const plans=routes.map(({entry,items})=>
    '<details class="tech-faction"><summary>'+E(entry.label)+' · '+items.length+' target'+(items.length===1?'':'s')+'</summary>'+
    '<ul>'+items.map(({id,node,clears})=>'<li><a class="text-link" href="#/ships/'+id+'">'+E(ships.get(id).name)+'</a>'+
      (node?' · '+E(node):'')+(clears?' · Separate one-time reward after '+clears+' clears, if unclaimed':'')+'</li>').join('')+'</ul>'+
    '<p><a class="text-link" href="'+encounterRoute(entry.id)+'">Check entry rules and drops in Fleet Lab →</a></p></details>').join('');
  return '<details class="account-list collection-plan"><summary>Collection planner · '+groups.missing.length+' unacquired target'+(groups.missing.length===1?'':'s')+'</summary>'+
    (full?'':'<p class="inventory-error">Partial catalog · counts and routes include resolved groups only.</p>')+
    '<p>Open a task to review matching ships. Each ship counts once per task. Unrecorded history stays unknown.</p>'+
    '<div class="tech-grid collection-tasks">'+tasks+'</div><h3>EN campaign and War Archives</h3>'+
    (groups.missing.length?'<p>Targets with reviewed routes · '+covered.size+' of '+groups.missing.length+'. Maps with more matches appear first. A ship may appear on several maps. Drop rates are unknown.</p>'+
      '<div class="collection-routes">'+plans+'</div><p>Only selected maps are covered. Check individual profiles for other sources.</p>':
      '<p>Mark ships as unacquired in Archives to find matching maps. Owned ships are excluded even if their history disagrees.</p>')+'</details>';
}
