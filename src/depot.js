import {depot,revision} from './depot-data.js';
import {FORGE_GEAR} from './forge-data.js';
const E=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const number=n=>n.toLocaleString('en-US');
const link=(url,title)=>'<a class="text-link" target="_blank" rel="noopener noreferrer" href="'+url+'">'+title+' ↗</a>';
const source=file=>link('https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/'+revision+'/EN/'+file+'.lua','EN client');
const research=[5680,11280,24420,35280,49080,91400];
const designs=Object.entries(depot).filter(([,row])=>row.design).sort(([,a],[,b])=>a.name.localeCompare(b.name)||a.tier-b.tier);

export function pinnedEquipment(id){
  const sourceId=String(id);
  if(!/^\d+$/.test(sourceId))return null;
  const row=FORGE_GEAR[sourceId]||depot[sourceId];
  return row?{source:'forge-client',sourceId,name:row.name}:null;
}

export function depotEvidence(item){
  const row=Object.hasOwn(depot,item.sourceId)&&depot[item.sourceId];
  if(!row||!['fernando','forge-client'].includes(item.source)||item.name!==row.name||item.ambiguous)return '';
  const {design,ships,shop,points,mission,box,phaseReward,unavailable,related,wiki}=row;
  let html='';
  const reference=wiki&&link('https://azurlane.koumakan.jp/w/index.php?oldid='+wiki,'Azur Lane Wiki');
  if(box)html+='<p><strong>Possible box reward · T'+row.tier+'</strong> — '+E(box)+'. Contents vary. Check the box preview on your server. '+reference+'</p>';
  if(phaseReward){
    const notice=link('https://azurlane.yo-star.com/news/2026/08/26/maintenance-notice-8-27-12-a-m-utc-7-2/','EN notice');
    html+='<p><strong>Historical EN event</strong> — <a class="text-link" href="#/events/joint-operation-big-shots-proclamation">The Big Shot’s Proclamation</a> · Phase reward at 0% gauge remaining. No current availability confirmed. '+notice+' · '+reference+'</p>';
  }
  if(unavailable)html+='<p><strong>Check before farming</strong> — The '+reference+' lists T'+row.tier+' as unobtainable. '+
    (design?'The EN client includes a design, but access to its blueprints is unverified.':'Confirm on your server before spending resources.')+'</p>';
  if(related){
    const links=related.map(([id,tier])=>'<a class="text-link" href="#/equipment/'+id+'">T'+tier+' · '+id+'</a>');
    html+='<p>'+(unavailable?'':'No verified route for T'+row.tier+'. ')+
      'Compare other variants with separate sources · '+links.join(' or ')+'</p>';
  }
  if(design){
    html+='<p><strong>EN Depot · Design</strong> — '+design.count+' matching blueprints and '+number(design.coins)+' coins per copy. '+source('sharecfg/compose_data_template')+'</p>';
    if(research.includes(Number(item.sourceId)))html+='<p>Look for designs in '+link('https://azurlane.koumakan.jp/w/index.php?oldid=306417','Research Academy · Series 9')+'. Individual drops vary.</p>';
  }
  if(ships){
    const names=Object.entries(ships).map(([id,name])=>'<a class="text-link" href="#/ships/'+id+'">'+E(name)+'</a>');
    html+='<p><strong>Initial equipment</strong> — Check these ships for their original loadout. '+source('sharecfgdata/ship_data_template')+'</p>'+names.slice(0,3).join(' · ')+
      (names.length>3?'<details><summary>Show '+(names.length-3)+' more ships</summary>'+names.slice(3).join(' · ')+'</details>':'');
  }
  if(shop||points||mission){
    const r=shop||points;
    const route=mission?E(mission):E(r.event)+(shop?' shop · ':' milestone · ')+number(r.count)+' × '+E(r.currency);
    const path=mission?'sharecfgdata/task_data_template':shop?'sharecfg/activity_shop_template':'sharecfg/activity_event_pt';
    const event=item.sourceId==='151320'?'transfer-student-veritas-academy':shop?.event.startsWith('Tempesta')?'tempesta-corridor-of-fog':'';
    html+='<p><strong>Historical EN '+(mission?'mission':'event')+'</strong> — '+route+'. No current availability confirmed. '+source(path)+
      (event?' · <a class="text-link" href="#/events/'+event+'">Event history</a>':'')+'</p>';
  }
  return html;
}

export function designBill(id,copies,held){
  if(!Object.hasOwn(depot,id)||!depot[id].design||!Number.isSafeInteger(copies)||copies<1||copies>999||!Number.isSafeInteger(held)||held<0||held>999999)return null;
  const {count,coins}=depot[id].design;
  return {required:count*copies,missing:Math.max(0,count*copies-held),coins:coins*copies};
}

export function renderDepot(){
  return '<details class="forge-directory" id="depot"><summary>Blueprint calculator · '+designs.length+' Depot designs</summary>'+
    '<div class="forge-directory-body"><label for="depot-choice">Equipment to craft</label><select id="depot-choice"><option value="">Choose a design</option>'+
    designs.map(([id,row])=>'<option value="'+id+'">'+E(row.name)+' T'+row.tier+' · '+id+'</option>').join('')+'</select>'+
    '<div class="depot-fields"><label>Copies to craft<input id="depot-copies" type="number" min="1" max="999" value="1"></label>'+
    '<label>Blueprints held<input id="depot-held" type="number" min="0" max="999999" value="0"></label></div>'+
    '<output for="depot-choice depot-copies depot-held">Enter designs for this exact variant. Inventory stays unchanged.</output></div></details>';
}

export function updateDepot(panel,changed){
  const id=panel.querySelector('#depot-choice').value,held=panel.querySelector('#depot-held');
  if(changed==='depot-choice')held.value='0';
  const bill=designBill(id,panel.querySelector('#depot-copies').valueAsNumber,held.valueAsNumber);
  const output=panel.querySelector('output');
  if(!bill){output.textContent=id?'Use whole numbers from 1 to 999 copies and 0 to 999,999 blueprints.':'Choose a design.';return;}
  output.innerHTML='<p>'+E(depot[id].name)+' T'+depot[id].tier+' · '+id+'</p><strong>'+number(bill.missing)+' more blueprints</strong> · '+number(bill.required)+' required in total · '+number(bill.coins)+' coins'+
    depotEvidence({source:'fernando',sourceId:id,name:depot[id].name});
}
