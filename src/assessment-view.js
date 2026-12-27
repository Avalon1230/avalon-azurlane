import { AVALON_ASSESSMENTS, EVIDENCE_SOURCES, assessmentsFor, confidenceLabel } from './assessments.js';
import { MODES } from './catalog.js';
import { TIER_BOARDS } from './tiers.js';
import { imageMarkup } from './media.js';
import { ownership, resolvedId } from './account.js';

// Editorial aliases in catalog.js, plus Gouden Leeuw in research-manifest.js.
// A name alone cannot authorize a link to a player's inventory.
const shipGroups = new Map(Object.entries({
  'Unicorn (Retrofit)':'20603', Cowpens:'10725', Shimanto:'39906', Guam:'11802',
  'Laffey II':'10151', 'Gouden Leeuw':'119901', Volga:'70701', Aquila:'60701',
  'Independence (Retrofit)':'10722', Mecklenburg:'49910', 'Admiral Nakhimov':'79902',
  Plymouth:'29905', Musashi:'30510', 'Max Immelmann':'49911'
}));
const escape = v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const E = escape;
function tabs(boardId) {
  return Object.entries(TIER_BOARDS).map(([id,item])=>`<button type="button" class="tier-tab ${id===boardId?'active':''}" data-action="tier-board" data-board="${E(id)}" aria-pressed="${id===boardId}"><span>${E(item.icon)}</span>${E(item.title)}</button>`).join('');
}
export function matchAssessmentCatalogItem(item,catalog) {
  if(!Array.isArray(catalog))return null;
  if(item.board==='equipment'){
    // Never display an equipment icon from an unpinned fuzzy title match.
    if(!item.sourceId)return null;
    const expected=[item.name,item.sourceName].filter(Boolean);
    return catalog.find(x=>x.source==='fernando'&&String(x.sourceId)===String(item.sourceId)&&
      expected.includes(x.name))||null;
  }
  const group=shipGroups.get(item.name);
  return group&&catalog.find(x=>x.sourceId===group&&x.name===item.name&&!x.ambiguous)||null;
}
function assessmentRecord(item,catalog,identities,snapshot) {
  const matched=matchAssessmentCatalogItem(item,catalog);
  const id=identities&&resolvedId(identities[item.board],matched);
  if(!id||!snapshot||snapshot.error)return {item,matched,status:'unavailable',label:'Inventory unavailable'};
  const entry=snapshot.data[item.board][id];
  const status=ownership(item.board,entry);
  let label=status==='unknown'?'Unrecorded':status==='none'?'Confirmed none':'Owned · '+(entry.quantity??entry.copies.length);
  if(status==='owned'&&item.name.endsWith(' (Retrofit)')){
    const complete=entry.copies.filter(copy=>copy.retrofit===true).length;
    label+=complete?' · '+complete+' retrofitted':' · Retrofit not confirmed';
  }
  return {item,matched,id,status,label};
}
function itemCard({item,matched,id,label}) {
  const mode=MODES.find(m=>m.id===item.mode);
  const art=matched?imageMarkup(matched,item.board==='equipment'?'equipment':'ship','asset-assessment'):
    '<span class="assessment-unverified-art" aria-hidden="true">?</span>';
  const configuration=item.configurations?.length?
    '<div class="assessment-configs"><strong>Skill-dependent configurations</strong>'+
      item.configurations.map(x=>'<p><b>'+E(x.name)+':</b> '+E(x.condition)+'</p>').join('')+
    '<small>These explain which equipment types activate the skill; they are not complete gear builds.</small></div>':'';
  const identityNote=item.board==='equipment' && item.sourceId?
    '<p class="assessment-identity-source">Exact source equipment ID: '+E(item.sourceId)+
      (matched?' · verified ID and source title/alias':' · current catalog match unavailable')+'</p>':
    item.board==='equipment'?'<p class="assessment-identity-source">Exact source ID not verified · artwork withheld rather than guessed</p>':'';
  return `<article class="research-card avalon-assessment-card">
     <div class="research-card-top"><span class="research-grade grade-${E(item.grade.toLowerCase())}">${E(item.grade)}</span><span class="research-context">${E(mode?.name||item.mode)}</span></div>
     <div class="eyebrow">${E(item.role)}</div>
     <div class="assessment-identity">${art}<h3>${E(item.name)}</h3></div>
     <div class="tag-row"><span class="chip">${E(label)}</span>${id?`<a class="text-link" href="#/${item.board}/${E(id)}" aria-label="View ${E(item.name)} details">View ${item.board==='ships'?'ship':'equipment'} →</a>`:''}</div>
     ${identityNote}${configuration}
     <p class="assessment-why"><strong>Why it earns ${E(item.grade)}:</strong> ${E(item.rationale)}</p>
     <p class="research-caveat"><strong>When not to pick it:</strong> ${E(item.caveat)}</p>
     ${item.alternatives.length?`<p class="assessment-alternatives"><strong>Other options:</strong> ${E(item.alternatives.join(', '))}</p>`:''}
     <div class="assessment-metadata"><span>Confidence: ${E(confidenceLabel[item.confidence])}</span><span>Reviewed ${E(item.reviewedAt)}</span></div>
     <div class="assessment-links">${item.sources.map(id=>{const s=EVIDENCE_SOURCES[id];return `<a href="${E(s.url)}" class="text-link" target="_blank" rel="noopener noreferrer">${E(s.title)} ↗</a>`}).join('')}</div>
    </article>`;
}

export function renderAssessmentBoard({ boardId='ships', ships=[], equipment=[], query='', filter='all', sourceStatus='loading', inventory='all', identities, snapshot }={}) {
  if(!['ships','equipment'].includes(boardId)) return '';
  const config=TIER_BOARDS[boardId];
  const modes=['all',...MODES.map(x=>x.id)];
  const current=modes.includes(filter)?filter:'all';
  const choices=modes.map(id=>`<option value="${E(id)}" ${current===id?'selected':''}>${E(id==='all'?'All game modes':MODES.find(m=>m.id===id)?.name||id)}</option>`).join('');
  const catalog=boardId==='ships'?ships:equipment;
  const records=AVALON_ASSESSMENTS.filter(x=>x.board===boardId).map(item=>assessmentRecord(item,catalog,identities,snapshot));
  const byKey=new Map(records.map(record=>[record.item.key,record]));
  const reviewed=new Set(records.map(record=>record.matched).filter(Boolean));
  const unassessed=catalog.filter(x=>!reviewed.has(x));
  const options={all:'All records',owned:'Owned',none:'Confirmed none',unknown:'Unrecorded',unavailable:'Unavailable'};
  const scope=snapshot&&!snapshot.error&&Object.hasOwn(options,inventory)?inventory:'all';
  const inventoryChoices=Object.entries(options).map(([value,title])=>`<option value="${value}" ${scope===value?'selected':''}>${title}</option>`).join('');
  const entries=assessmentsFor(boardId,current,query).map(item=>byKey.get(item.key)).filter(record=>scope==='all'||record.status===scope);
  const searchTerm=String(query||'').trim().toLocaleLowerCase();
  const matchedUnassessed = searchTerm && scope==='all' && unassessed.filter(x=>x.name.toLocaleLowerCase().includes(searchTerm)).slice(0,12);
  return `<div class="page-heading"><div class="eyebrow">TIER BOARDS</div><h1>${boardId==='ships'?'Which ships should I build?':'Which equipment is worth investing in?'}</h1>
      <p>Game-mode recommendations for selected roles. Grades reflect editorial judgment within each role.</p></div>
    <nav class="tier-tabs" aria-label="Tier board categories">${tabs(boardId)}</nav>
    <section class="tier-intro"><h2>${E(config.icon)} ${E(config.title)}</h2><p>${boardId==='ships'?'Owned counts all copies in Collection. Check retrofit status before building around a skill.':'Owned includes equipped copies. Check availability and enhancement before planning a swap.'} <a class="text-link" href="#/account">Update inventory →</a></p>
    <details class="method-disclosure"><summary>How rankings work</summary><div class="tier-notice"><strong>How to read this:</strong> EX = a defining choice for the stated role, S = highly recommended, A = strong with trade-offs, B = serviceable or budget alternative. Tiers are <strong>not universal</strong>, cannot be compared across unrelated roles, and are not derived from a battle simulator. No assessment means <strong>not yet evaluated</strong>, not bad.</div></details></section>
    <div class="tier-controls"><label class="search-wrap"><span aria-hidden="true">⌕</span><input type="search" id="tier-search" value="${E(query)}" placeholder="Search ${boardId==='ships'?'ships, roles, alternatives':'gear, enemies, acquisition'}…" aria-label="Search recommendations" autocomplete="off"></label>
      <label class="select-wrap">Game mode <select id="tier-filter" aria-label="Filter by game mode">${choices}</select></label>
      <label class="select-wrap">Inventory <select id="tier-inventory" ${!snapshot||snapshot.error?'disabled':''}>${inventoryChoices}</select></label></div>
    ${snapshot?.error?`<p role="alert" class="inventory-error">${E(snapshot.error)}</p>`:''}
    <div class="result-caption" role="status">${entries.length} recommendation${entries.length===1?'':'s'} shown · ${records.length} reviewed matchups${catalog.length?' · '+unassessed.length.toLocaleString()+' catalog entries awaiting review or an exact match':''}${sourceStatus==='failed'?' · External catalog unavailable':sourceStatus==='loading'?' · Catalog loading':''}</div>
    <div class="research-grid assessment-grid">${entries.map(itemCard).join('')||'<div class="empty">No reviewed recommendations match these filters. Try all game modes or all records. Unreviewed picks have no grade.</div>'}</div>
    ${matchedUnassessed.length?`<section class="context-panel"><h3>No exact review match</h3><p>These catalog entries may be unreviewed or use a different name or variant.</p><div class="tag-row">${matchedUnassessed.map(item=>`<span class="chip">${E(item.name)}</span>`).join('')}</div></section>`:''}
    `;
}
