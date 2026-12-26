// Integral flow on slot → ship auxiliary → item → stock. Reverse edges let
// a later slot displace an earlier choice without cloning inventory copies.
const compare=(a,b)=>a<b?-1:a>b?1:0;
const key=row=>JSON.stringify([row.fleet??'',row.slot??row.position,row.group,row.index??0]);
const quantity=(stock,item)=>stock?stock.get(item.sourceId)??0:Infinity;
const matches=(row,item)=>item!=null&&row.saved===item.id;
const conflict=(a,x,b,y)=>a.group===b.group&&(
  (x.equipLimit&&x.equipLimit===y.equipLimit)||
  (a.kind==='auxiliary'&&b.kind==='auxiliary'&&x.sourceId===y.sourceId&&
    !(matches(a,x)&&matches(b,y))));

export const MAX_SCANS=4000000;
const MAX_TREES=64;

// A limit shared by several auxiliary variants still supplies at most one
// slot per eligible ship. Ignore cross-kind contention for an upper bound.
// This avoids exponential branching when one missing copy is provably
// impossible to replace with a second variant from the same limit group.
function fillCeiling(rows,options,stock){
  const pools=new Map();
  for(const [i,row] of rows.entries()){
    if(!pools.has(row.kind))pools.set(row.kind,{slots:0,limits:new Map()});
    const pool=pools.get(row.kind);
    pool.slots++;
    for(const item of options[i]){
      const id=item.equipLimit?'limit:'+item.equipLimit:'item:'+item.sourceId;
      if(!pool.limits.has(id))pool.limits.set(id,{ids:new Set(),ships:new Set(),copies:0});
      const entry=pool.limits.get(id);
      if(item.equipLimit)entry.ships.add(row.group);
      if(!entry.ids.has(item.sourceId)){
        entry.ids.add(item.sourceId);
        entry.copies+=Math.min(rows.length,quantity(stock,item));
      }
    }
  }
  let total=0;
  for(const {slots,limits} of pools.values()){
    let available=0;
    for(const {copies,ships} of limits.values())available+=Math.min(copies,ships.size||slots);
    total+=Math.min(slots,available);
  }
  return total;
}

// One extra saved pick outweighs every fill and tie cost combined. One
// extra fill outweighs all reassignments. Only accept complete augmentations.
export function allocate(input,stock,{force,scans=MAX_SCANS}={}){
  const rows=input.slice().sort((a,b)=>compare(key(a),key(b)));
  const n=rows.length,unit=n+1,save=unit*unit;
  const fixed=force?.row,choice=force?.item;
  if(force&&(!rows.includes(fixed)||!fixed.candidates.includes(choice)||!quantity(stock,choice)))
    throw new Error('Unavailable swap');
  const options=rows.map(row=>row===fixed?[]:row.candidates.filter(item=>
    quantity(stock,item)>(choice?.sourceId===item.sourceId?1:0)&&
    (!fixed||!conflict(row,item,fixed,choice))));
  let bestScore=-1,best,trees=0,limited=false;
  const reward=(r,x)=>unit+(matches(r,x)?save:0)+(r.selected===x?1:0);
  function remember(picks){
    const legal=new Map(),remaining=new Map(stock);
    let score=0;
    const order=[...picks].sort(([a,x],[b,y])=>Number(b===fixed)-Number(a===fixed)||
      Number(matches(b,y))-Number(matches(a,x)));
    for(const [row,item] of order){
      if(stock&&!remaining.get(item.sourceId))continue;
      if([...legal].some(([r,x])=>conflict(row,item,r,x)))continue;
      legal.set(row,item);
      if(stock)remaining.set(item.sourceId,remaining.get(item.sourceId)-1);
      score+=reward(row,item);
    }
    if(score>bestScore){best=legal;bestScore=score;}
  }
  // Keep a feasible incumbent even if the edge scan budget is exhausted.
  const seed=new Map(fixed?[[fixed,choice]]:[]);
  const left=new Map(stock);
  if(stock&&fixed)left.set(choice.sourceId,left.get(choice.sourceId)-1);
  for(const savedOnly of [true,false]){
    for(const i of rows.map((_,i)=>i).sort((a,b)=>options[a].length-options[b].length)){
      const row=rows[i];
      if(seed.has(row))continue;
      const item=options[i].find(x=>(!savedOnly||matches(row,x))&&(!stock||left.get(x.sourceId))&&
        ![...seed].some(([r,y])=>conflict(row,x,r,y)));
      if(!item)continue;
      seed.set(row,item);
      if(stock)left.set(item.sourceId,left.get(item.sourceId)-1);
    }
  }
  remember(seed);
  if(!force&&rows.every(r=>(!r.saved||matches(r,best.get(r)))&&(!r.selected||r.selected===best.get(r)))&&
    (best.size===n||best.size===fillCeiling(rows,options,stock)))return {picks:best,limited:false};
  function search(blocked){
    if(limited)return;
    if(++trees>MAX_TREES){limited=true;return;}
    const graph=[[],[]],source=0,sink=1,items=new Map(),gates=new Map(),links=[];
    const node=()=>graph.push([])-1;
    function edge(u,v,cap,cost=0){
      const a={u,v,cap,cost},b={u:v,v:u,cap:0,cost:-cost};
      a.reverse=b;b.reverse=a;
      graph[u].push(a);graph[v].push(b);
      return a;
    }
    for(const [i,row] of rows.entries()){
      const slot=node();
      edge(source,slot,1);
      for(const x of options[i]){
        const id=x.sourceId,tag=i+'/'+id;
        if(blocked.has(tag))continue;
        if(!items.has(id)){
          const v=node();
          items.set(id,v);
          edge(v,sink,Math.min(n,quantity(stock,x)-(choice?.sourceId===id?1:0)));
        }
        let target=items.get(id);
        if(row.kind==='auxiliary'){
          const k=row.group+'/'+id;
          if(!gates.has(k)){
            const v=node();
            const explicit=rows.filter(r=>r.group===row.group&&r.kind==='auxiliary'&&matches(r,x)).length;
            edge(v,target,Math.max(1,explicit));
            gates.set(k,v);
          }
          target=gates.get(k);
        }
        links.push({row,x,tag,arc:edge(slot,target,1,-reward(row,x))});
      }
    }
    // Shortest residual paths, including negative reverse adjustments.
    for(let pass=0;pass<n;pass++){
      const dist=Array(graph.length).fill(Infinity),prev=[],queued=[],queue=[source];
      dist[source]=0;
      for(let h=0;h<queue.length;h++){
        const u=queue[h];queued[u]=false;
        for(const e of graph[u]){
          if(--scans<0){limited=true;break;}
          if(!e.cap||e.v===source||dist[e.v]<=dist[u]+e.cost)continue;
          dist[e.v]=dist[u]+e.cost;prev[e.v]=e;
          if(!queued[e.v]&&e.v!==sink){queue.push(e.v);queued[e.v]=true;}
        }
        if(limited)break;
      }
      if(limited||!(dist[sink]<0))break;
      for(let v=sink;v!==source;v=prev[v].u){
        prev[v].cap--;prev[v].reverse.cap++;
      }
    }
    const selected=links.filter(l=>!l.arc.cap);
    const picks=new Map(fixed?[[fixed,choice]]:[]);
    for(const l of selected)picks.set(l.row,l.x);
    const bound=[...picks].reduce((s,[r,x])=>s+reward(r,x),0);
    if(bound<=bestScore)return;
    remember(picks);
    // A shared limit may span different item IDs and different compatible
    // slots. Branch on the two actual assignments instead of mixing IDs.
    for(const [i,a] of selected.entries()){
      const b=selected.slice(i+1).find(b=>conflict(a.row,a.x,b.row,b.x));
      if(!b)continue;
      for(const link of [b,a]){
        if(limited||bestScore>=bound)return;
        search(new Set([...blocked,link.tag]));
      }
      return;
    }
  }
  search(new Set());
  return {picks:best,limited};
}

export function replacement(rows,stock,row,item){
  const {picks,limited}=allocate(rows,stock,{force:{row,item}});
  const changes=[];
  for(const other of rows){
    if(other===row||other.selected===picks.get(other))continue;
    changes.push({position:other.position,index:other.index,from:other.selected,to:picks.get(other),
      lostSaved:matches(other,other.selected)});
  }
  return {released:row.selected,changes,limited,filled:picks.size,picks};
}

export function distribute(rows,stock){
  const {picks,limited}=allocate(rows,stock);
  const uses=new Map();
  for(const row of rows){
    const item=picks.get(row);
    row.selected=item;row.limited=limited;
    row.warning=null;row.gap=null;
    if(!item)continue;
    if(!uses.has(item.sourceId))uses.set(item.sourceId,[]);
    uses.get(item.sourceId).push(row);
  }
  for(const row of rows){
    const owners=x=>uses.get(x.sourceId)??[];
    const free=x=>quantity(stock,x)>owners(x).length;
    const held=x=>owners(x).map(r=>r.position).join(', ');
    const compatible=x=>!rows.some(r=>r!==row&&r.selected&&conflict(row,x,r,r.selected));
    const saved=row.candidates.find(x=>matches(row,x));
    if(row.saved&&!matches(row,row.selected)){
      row.warning=!saved?'Saved pick unavailable or incompatible':
        stock&&!stock.has(saved.sourceId)?'Saved quantity unknown':
        !quantity(stock,saved)?'Saved quantity zero':
        !free(saved)?'Saved copy used by '+held(saved):
        !compatible(saved)?'Saved pick conflicts with another slot on this ship':'Saved pick unresolved within search limit';
    }
    const possible=row.candidates.filter(x=>x!==row.selected&&quantity(stock,x)>0);
    row.alternative=possible.find(x=>free(x)&&compatible(x))??possible[0];
    if(!row.selected){
      const used=possible.find(x=>!free(x));
      row.gap=saved&&used===saved?(saved.name??saved.id)+' unavailable':
        !row.candidates.length?'No matching pinned gear loaded':
        !possible.length?row.candidates.some(x=>!stock.has(x.sourceId))?'Record missing quantities in Account':'No copies reported':
        used?(used.name??used.id)+' used by '+held(used):
        !possible.some(compatible)?'Limit group or repeated auxiliary on this ship':'Search limit reached';
    }
  }
  return rows;
}
