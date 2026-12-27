import {escapeHtml as E} from './domain.js';
import {researchShip} from './research-ships.js';
import {TECH_SHIPS,TECH_NATIONS,TECH_HULLS,TECH_UPGRADES,TECH_PIN} from './fleet-tech-data.js';

const wiki='https://azurlane.koumakan.jp/w/index.php?oldid=305854';
const client='https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/'+TECH_PIN+'/EN/sharecfg/';
const link=(href,title)=>'<a class="text-link" target="_blank" rel="noopener noreferrer" href="'+href+'">'+title+' ↗</a>';
const number=n=>n.toLocaleString('en-US');
const formatBonus=([targets,stat,value])=>{
  const label=targets.join(',')==='1,20,21'?'DD / DDG':targets.map(t=>TECH_HULLS[t]).join(' / ');
  return label+' +'+value+' '+stat;
};

// A retired copy may have earned a milestone beyond the current Dock maximum.
// Treat each supported milestone as positive evidence only, never a negative.
export function techProgress(id,data){
  if(!Object.hasOwn(TECH_SHIPS,id))return null;
  const [nation,get,limit,level,first,last]=TECH_SHIPS[id];
  const copies=data.ships[id]?.copies||[];
  const archived=data.acquisition?.[id],owned=copies.length>0;
  const research=Boolean(researchShip(id));
  const highest=copies.reduce((best,c)=>Math.max(best,c.level??0),0);
  const acquired=owned||archived===true;
  const maxBreak=copies.some(c=>research?c.dev===30:c.breaks===3);
  const trained=highest>=120;
  return {id,nation,get,limit,level,first,last,owned,research,highest,acquired,maxBreak,trained,
    conflict:owned&&archived===false,
    points:(acquired?get:0)+(maxBreak?limit:0)+(trained?level:0)};
}

export function techSummary(data,ships){
  const rows=[],points={},bonuses={};
  let unresolved=0;
  for(const id of new Set([...Object.keys(data.ships),...Object.keys(data.acquisition||{})])){
    const row=techProgress(id,data);
    if(!row?.acquired)continue;
    const ship=ships.get(id);
    if(!ship||ship.ambiguous){unresolved++;continue;}
    rows.push({...row,name:ship.name.replace(/ \(Retrofit\)$/,'')});
    points[row.nation]=(points[row.nation]||0)+row.points;
    for(const [targets,stat,value] of row.trained?[row.first,row.last]:[row.first]){
      for(const hull of targets){
        const totals=bonuses[hull]??={};
        totals[stat]=(totals[stat]||0)+value;
      }
    }
  }
  rows.sort((a,b)=>b.highest-a.highest||a.name.localeCompare(b.name,'en'));
  return {rows,points,bonuses,unresolved};
}

export function techProfile(id,data){
  const row=techProgress(id,data);
  if(!row)return '';
  const step=(label,points,bonus,counted)=>'<li><b>'+label+'</b> · +'+points+' pts'+
    (bonus?' · '+formatBonus(bonus):'')+(counted?' · Counted':' · Unconfirmed')+'</li>';
  return '<details class="tech-profile"><summary>Fleet Technology · '+TECH_NATIONS[row.nation]+' · '+row.points+' pts recorded</summary><ul>'+
    step('Collect',row.get,row.first,row.acquired)+step(row.research?'Dev 30':'Max limit break',row.limit,null,row.maxBreak)+
    step('Lv. 120',row.level,row.last,row.trained)+'</ul><p>Once per ship group. Direct stats apply to the listed hulls at max limit break. Retired copies may have earned more.</p>'+
    (row.conflict?'<p>Collection shows ownership but Archives says unacquired. Review both records.</p>':'')+
    '<a class="text-link" href="#/account">Compare Fleet Technology →</a></details>';
}

function factionCard(id,levels,total){
  const index=levels.findIndex(([threshold])=>threshold>total);
  const goal=index<0?'All point thresholds covered':number(levels[index][0]-total)+(levels[index][0]-total===1?' pt':' pts')+' below rank '+(index+1);
  return '<details class="tech-faction"><summary>'+TECH_NATIONS[id]+' · '+number(total)+' pts<small>'+goal+'</small></summary>'+
    levels.map(([threshold,cost,time,stats],i)=>{
      const duration=[Math.floor(time/3600)?Math.floor(time/3600)+'h':'',time%3600?(time%3600)/60+'m':''].filter(Boolean).join(' ');
      return '<details><summary>Rank '+(i+1)+' · '+number(threshold)+' pts</summary><p>'+number(cost)+' coins · '+duration+'</p>'+
        '<p>'+stats.map(formatBonus).join(' · ')+'</p></details>';
    }).join('')+'</details>';
}

export function fleetTechnology(data,ships){
  const {rows,points,bonuses,unresolved}=techSummary(data,ships);
  const near=rows.filter(r=>r.owned&&r.highest&&!r.trained);
  const unknown=rows.filter(r=>r.owned&&!r.highest);
  const conflicts=rows.filter(r=>r.conflict);
  const shipLink=r=>'<a class="text-link" href="#/ships/'+r.id+'">'+E(r.name)+'</a>';
  const list=items=>items.length?'<ul>'+items.map(r=>'<li>'+shipLink(r)+' · '+(r.highest?'Lv. '+r.highest:'Level unknown')+
    ' · '+formatBonus(r.last)+' · +'+r.level+' '+TECH_NATIONS[r.nation]+' pts</li>').join('')+'</ul>':'';
  return '<details class="account-list tech-report"><summary>Fleet Technology · '+rows.length+' contributing group'+(rows.length===1?'':'s')+'</summary>'+
    '<p>EN estimate from your Collection. Each collection, max limit break (Dev 30 for research ships) and Lv. 120 milestone counts once per group. Retired ships keep their bonuses in game, so your recorded totals may be lower.</p>'+
    (unresolved?'<p role="status">'+unresolved+' excluded pending catalog identity checks.</p>':'')+
    (conflicts.length?'<p>Collection counts as collected. Check conflicting Archives records for '+conflicts.map(shipLink).join(', ')+'.</p>':'')+
    '<h3>Plan your next Lv. 120</h3><p>Highest recorded level first. Each target shows the bonus at Lv. 120. Check in game before training another copy.</p>'+
    (near.length?list(near.slice(0,5)):'<p>No eligible ships with a known level below 120. Enter levels in Collection to compare training goals.</p>')+
    (near.length>5?'<details><summary>More training goals ('+(near.length-5)+')</summary>'+list(near.slice(5))+'</details>':'')+
    (unknown.length?'<details><summary>Missing levels ('+unknown.length+')</summary>'+list(unknown)+'</details>':'')+
    '<h3>Faction thresholds</h3><p>Open a rank for its upgrade cost, time and total bonuses at that rank. Points alone do not activate upgrades. Check your current rank in game.</p>'+
    '<div class="tech-grid">'+Object.entries(TECH_UPGRADES).map(([id,levels])=>factionCard(id,levels,points[id]||0)).join('')+'</div>'+
    (Object.keys(points).some(id=>!TECH_UPGRADES[id])?'<p>'+Object.entries(points).filter(([id])=>!TECH_UPGRADES[id]).map(([id,n])=>TECH_NATIONS[id]+' · '+number(n)+' pts').join(' / ')+'</p>':'')+
    (rows.length?'<details><summary>Direct stat bonuses by hull</summary><p>For max limit break ships, before manual adjustments. Faction upgrades are excluded.</p><ul>'+
      Object.entries(bonuses).map(([h,stats])=>'<li><b>'+TECH_HULLS[h]+'</b> · '+Object.entries(stats).map(([stat,n])=>'+'+n+' '+stat).join(' · ')+'</li>').join('')+'</ul></details>':'')+
    '<p>'+link(wiki,'Wiki rules')+' · '+link(client+'fleet_tech_ship_template.lua','EN ship bonuses')+' · '+link(client+'fleet_tech_template.lua','EN ranks')+'</p></details>';
}
