/**
 * Render the local, project-owned CHANGELOG.md with a deliberately limited
 * Markdown dialect. No external libraries and no raw HTML interpretation.
 */
export function changelogToHtml(markdown) {
  const escape = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const format = value => escape(value).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  const blocks = [];
  let list = false;
  let release = false;
  const closeList = () => { if (list) { blocks.push('</ul>'); list = false; } };
  const closeRelease = () => { if (release) { closeList(); blocks.push('</section>'); release = false; } };
  for (const raw of String(markdown || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line === '# Changelog') continue;
    if (line.startsWith('## ')) {
      closeRelease();
      blocks.push('<section class="release-card"><h2>' + format(line.slice(3)) + '</h2>');
      release = true;
    } else if (line.startsWith('### ')) {
      closeList();
      blocks.push('<h3>' + format(line.slice(4)) + '</h3>');
    } else if (line.startsWith('- ')) {
      if (!list) { blocks.push('<ul>'); list = true; }
      blocks.push('<li>' + format(line.slice(2)) + '</li>');
    } else {
      closeList();
      blocks.push('<p>' + format(line) + '</p>');
    }
  }
  closeRelease();
  return blocks.join('');
}

// Keep the public summaries independent of repository administration and network access.
export const highlights = [
  ['0.14.0','Find events and rewards faster',[
    ['events','See featured ships and gear, jump to past events or War Archives, and search with or without accents.'],
    ['sources','Explore Wiki topics by subject and check data coverage.'],
  ]],
  ['0.13.0','Catch rewards before they expire',[
    ['events','Check the next deadlines on your server. Open a deadline to see the event, including exchanges and claims after stages close.'],
  ]],
  ['0.12.0','Plan materials and collection goals',[
    ['island','Choose a product and enter stock to see which ingredients to gather and how many batches to make.'],
    ['progression','Build an Academy queue and check how much time and material each project needs.'],
    ['account','Review collection gaps and find maps that cover several missing ships.'],
    ['equipment','Compare acquisition notes for individual variants, including historical offers and unavailable gear.']
  ]],
  ['0.11.0','Plan your next upgrade',[
    ['progression','Find research projects by time and cost, or check the next META crystal and fortification requirements.'],
    ['account','See Fleet Technology milestones supported by your records and identify training targets.'],
    ['equipment','Calculate the designs and coins needed to build equipment in the Depot.'],
    ['events','Choose an EN War Archives occurrence to compare stage and boss levels.'],
    ['ships','Check verified equipment slots for all 907 ships in the reviewed roster.']
  ]],
  ['0.10.0', 'Plan with your collection', [
    ['equipment', 'Start a Gear Lab route with equipment you’ve recorded.'],
    ['augments', 'Search by ship name or narrow exclusive modules to ships in My Dock.'],
    ['fleet', 'Browse all compatible ships for a slot or show only ships in My Dock.'],
    ['tiers', 'Find reviewed choices in your collection and open their details.']
  ]],
  ['0.9.0', 'Compare a sortie', [
    ['fleet', 'Check gear demand against your stock. On EN 3-4 Normal, compare firing times when Hood’s skill activates or misses.']
  ]],
  ['0.8.21', 'Winter events', [
    ['events', 'Choose your server to check Winter Wishes, Yorktown’s diary and outfit sale deadlines.']
  ]],
  ['0.8.19', 'Keep a local collection', [
    ['account', 'Record duplicate ships and equipment totals, then download a backup for safekeeping.']
  ]]
];

export function playerUpdates(build, pages, escape) {
  const labels = new Map(pages.map(page => [page.id, page.label]));
  return '<div class="changelog-content">' + highlights.map(([version, title, entries]) => {
    const preview = version === build.version && build.status === 'unreleased';
    return '<section class="release-card"><h2>' + escape(title) + ' · v' + escape(version) +
      (preview ? ' · Preview' : '') + '</h2>' + entries.map(([page, text]) =>
        '<div class="update-entry"><button type="button" class="outline-btn compact" data-action="navigate" data-page="' +
        escape(page) + '">' + escape(labels.get(page)) + '</button><p>' + escape(text) + '</p></div>'
      ).join('') + '</section>';
  }).join('') + '</div>';
}
