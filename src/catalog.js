/**
 * A small, intentionally UNRANKED fallback index. Additional ship and gear
 * identities are loaded from clearly attributed third-party JSON at runtime. No game art or
 * third-party database content is bundled here. See docs/SOURCES.md.
 */
import {LIVE_SHIPS} from './live-content.js';
import {guardiansHeart} from './solstice-equipment.js';
export const MODES = [
  { id: 'campaign', name: 'Main Campaign', eyebrow: 'PVE · CHAPTERS', icon: '⚓', summary: 'Normal/Hard maps, mob and boss fleets, AA, ASW and stage-specific farming.', metrics: ['Mob + boss', 'Support air', 'Submarines'], fleetTypes: ['mob', 'boss', 'support', 'sub'] },
  { id: 'opsi', name: 'Operation Siren', eyebrow: 'PVE · ENDURANCE', icon: '◈', summary: 'Four-fleet operations, strongholds, Abyssal bosses and Arbiters.', metrics: ['4 surface fleets', 'Boss matchups', 'Sustain'], fleetTypes: ['opsi-a', 'opsi-b', 'opsi-c', 'opsi-d', 'sub'] },
  { id: 'meta', name: 'META Showdown', eyebrow: 'PVE · BOSS', icon: '◎', summary: 'Encounter mechanics, timing, damage windows and survivability.', metrics: ['Boss damage', 'Synchronization', 'Consistency'], fleetTypes: ['meta', 'sub'] },
  { id: 'exercises', name: 'Exercises', eyebrow: 'PVP · COMPETITIVE', icon: '✦', summary: 'Attack and defense lineups, counters, opening pressure and resilience.', metrics: ['Attack', 'Defense', 'Counterplay'], fleetTypes: ['attack', 'defense'] },
  { id: 'events', name: 'Events & Archives', eyebrow: 'PVE · LIMITED', icon: '◇', summary: 'Special map conditions, farming routes, EX battles and reruns.', metrics: ['Event mobs', 'Event bosses', 'Farming'], fleetTypes: ['mob', 'boss', 'sub'] },
  { id: 'challenge', name: 'Challenge Mode', eyebrow: 'PVE · SPECIAL', icon: '△', summary: 'Specialized stage mechanics and score-oriented builds.', metrics: ['Mechanics', 'Survival', 'Score'], fleetTypes: ['challenge', 'sub'] },
  { id: 'daily', name: 'Daily Raids', eyebrow: 'PVE · REPEATABLE', icon: '◉', summary: 'Reliable specialized clears and repeatable content.', metrics: ['Consistency', 'Efficiency'], fleetTypes: ['daily'] },
  { id: 'guild', name: 'Guild Operations', eyebrow: 'PVE · CO-OP', icon: '✧', summary: 'Boss encounters and guild-specific fleet requirements.', metrics: ['Boss pressure', 'Support'], fleetTypes: ['guild-a', 'guild-b'] }
];

export const FLEET_BLUEPRINTS = {
  mob: { name: 'Mob Fleet', type: 'surface', detail: 'Sustained wave clearing' },
  boss: { name: 'Boss Fleet', type: 'surface', detail: 'Reserved for the boss encounter' },
  support: { name: 'Allied Air Support', type: 'support', detail: 'Fighter interception support; campaign-specific' },
  sub: { name: 'Submarine Fleet', type: 'sub', detail: 'Submarine assistance' },
  'opsi-a': { name: 'OpSi Fleet Alpha', type: 'surface', detail: 'Set the purpose to match the operation' },
  'opsi-b': { name: 'OpSi Fleet Bravo', type: 'surface', detail: 'Set the purpose to match the operation' },
  'opsi-c': { name: 'OpSi Fleet Charlie', type: 'surface', detail: 'Set the purpose to match the operation' },
  'opsi-d': { name: 'OpSi Fleet Delta', type: 'surface', detail: 'Set the purpose to match the operation' },
  meta: { name: 'META Boss Fleet', type: 'surface', detail: 'Encounter-specific composition' },
  attack: { name: 'Exercise Attack', type: 'surface', detail: 'Opponent-dependent lineup' },
  defense: { name: 'Exercise Defense', type: 'surface', detail: 'Defensive lineup' },
  challenge: { name: 'Challenge Fleet', type: 'surface', detail: 'Stage-specific composition' },
  daily: { name: 'Daily Raid Fleet', type: 'surface', detail: 'Reliable daily clear' },
  'guild-a': { name: 'Guild Fleet Alpha', type: 'surface', detail: 'Guild boss assignment' },
  'guild-b': { name: 'Guild Fleet Bravo', type: 'surface', detail: 'Secondary guild assignment' }
};

export const SLOT_LAYOUTS = {
  surface: [
    { id: 'main-1', label: 'Flagship', kind: 'main' },
    { id: 'main-2', label: 'Main 2', kind: 'main' },
    { id: 'main-3', label: 'Main 3', kind: 'main' },
    { id: 'vanguard-1', label: 'Tank', kind: 'vanguard' },
    { id: 'vanguard-2', label: 'Vanguard 2', kind: 'vanguard' },
    { id: 'vanguard-3', label: 'Vanguard 3', kind: 'vanguard' }
  ],
  support: [
    { id: 'support-1', label: 'Carrier 1', kind: 'carrier' },
    { id: 'support-2', label: 'Carrier 2', kind: 'carrier' },
    { id: 'support-3', label: 'Carrier 3', kind: 'carrier' }
  ],
  sub: [
    { id: 'sub-1', label: 'Submarine 1', kind: 'sub' },
    { id: 'sub-2', label: 'Submarine 2', kind: 'sub' },
    { id: 'sub-3', label: 'Submarine 3', kind: 'sub' }
  ]
};

// Role hints are working labels for search, not performance scores.
// Editorial aliases are fixed by source ID. Never claim an alias from a display name.
export const SHIPS = [
  ...LIVE_SHIPS,
  { id: 'musashi', sourceId: '30510', name: 'Musashi', hull: 'BB', tags: ['Battleship', 'Barrage'] },
  { id: 'bismarck-zwei', sourceId: '40505', name: 'Bismarck Zwei', hull: 'BB', tags: ['Battleship', 'Boss utility'] },
  { id: 'new-jersey', sourceId: '10517', name: 'New Jersey', hull: 'BB', tags: ['Battleship', 'Damage'] },
  { id: 'alsace', sourceId: '80503', name: 'Alsace', hull: 'BB', tags: ['Battleship', 'Damage'] },
  { id: 'unicorn-retrofit', sourceId: '20603', name: 'Unicorn (Retrofit)', hull: 'CVL', tags: ['Healer', 'Carrier'] },
  { id: 'aquila', sourceId: '60701', name: 'Aquila', hull: 'CV', tags: ['Carrier', 'Heal / damage modes'] },
  { id: 'volga', sourceId: '70701', name: 'Volga', hull: 'CV', tags: ['Carrier', 'Healing'] },
  { id: 'independence-retrofit', sourceId: '10722', name: 'Independence (Retrofit)', hull: 'CVL', tags: ['Carrier', 'Air support'] },
  { id: 'essex', sourceId: '10709', name: 'Essex', hull: 'CV', tags: ['Carrier', 'Air support'] },
  { id: 'implacable', sourceId: '20707', name: 'Implacable', hull: 'CV', tags: ['Carrier', 'Control'] },
  { id: 'max-immelmann', sourceId: '49911', name: 'Max Immelmann', hull: 'CV', tags: ['Carrier', 'Air support'] },
  { id: 'fritz-rumey', sourceId: '40704', name: 'Fritz Rumey', hull: 'CV', tags: ['Carrier', 'Air support'] },
  { id: 'guam', sourceId: '11802', name: 'Guam', hull: 'CB', tags: ['Large cruiser', 'Anti-air'] },
  { id: 'brest', sourceId: '89903', name: 'Brest', hull: 'CB', tags: ['Large cruiser', 'Tank'] },
  { id: 'shimanto', sourceId: '39906', name: 'Shimanto', hull: 'CL', tags: ['Light cruiser', 'Anti-air'] },
  { id: 'san-diego-retrofit', sourceId: '10208', name: 'San Diego (Retrofit)', hull: 'CL', tags: ['Light cruiser', 'Anti-air'] },
  { id: 'helena-retrofit', sourceId: '10205', name: 'Helena (Retrofit)', hull: 'CL', tags: ['Light cruiser', 'Debuff'] },
  { id: 'unzen', sourceId: '30319', name: 'Unzen', hull: 'CA', tags: ['Heavy cruiser', 'Damage'] },
  { id: 'laffey-ii', sourceId: '10151', name: 'Laffey II', hull: 'DD', tags: ['Destroyer', 'Survival / ASW'] },
  { id: 'u-81', sourceId: '40801', name: 'U-81', hull: 'SS', tags: ['Submarine'] },
  { id: 'u-96', sourceId: '40809', name: 'U-96', hull: 'SS', tags: ['Submarine'] },
  { id: 'u-47', sourceId: '40802', name: 'U-47', hull: 'SS', tags: ['Submarine'] },
  { id: 'plymouth', sourceId: '29905', name: 'Plymouth', hull: 'CL', tags: ['Boss support', 'Editorial candidate'] },
  { id: 'agir', sourceId: '49905', name: 'Ägir', hull: 'CB', tags: ['Tank / boss', 'Editorial candidate'] },
  { id: 'anchorage', sourceId: '19903', name: 'Anchorage', hull: 'CA', tags: ['Defensive tank', 'Editorial candidate'] },
  { id: 'vanguard', sourceId: '20513', name: 'Vanguard', hull: 'BB', tags: ['Boss support', 'Editorial candidate'] },
  { id: 'yorktown-ii', sourceId: '10710', name: 'Yorktown II', hull: 'CV', tags: ['Boss aviation', 'Editorial candidate'] },
  { id: 'hakuryuu', sourceId: '39905', name: 'Hakuryuu', hull: 'CV', tags: ['Boss aviation', 'Editorial candidate'] },
  { id: 'cowpens', sourceId: '10725', name: 'Cowpens', hull: 'CVL', tags: ['Chapter 16 sustain', 'Editorial candidate'] },
  { id: 'mecklenburg', sourceId: '49910', name: 'Mecklenburg', hull: 'BB', tags: ['Boss damage', 'Editorial candidate'] },
  { id: 'lion', sourceId: '20516', name: 'Lion', hull: 'BB', tags: ['Boss damage', 'Editorial candidate'] },
  { id: 'admiral-nakhimov', sourceId: '79902', name: 'Admiral Nakhimov', hull: 'CV', tags: ['Boss aviation', 'Editorial candidate'] },
  { id: 'perseus', sourceId: '20606', name: 'Perseus', hull: 'CVL', tags: ['Healing', 'Editorial candidate'] },
  { id: 'cheshire', sourceId: '29903', name: 'Cheshire', hull: 'CA', tags: ['Anti-air tank', 'Editorial candidate'] },
  { id: 'raffaello', sourceId: '60508', name: 'Raffaello', hull: 'BB', tags: ['Wave damage', 'Editorial candidate'] },
  { id: 'sovetsky-soyuz', sourceId: '70502', name: 'Sovetsky Soyuz', hull: 'BB', tags: ['Boss damage', 'Editorial candidate'] },
  { id: 'shimakaze', sourceId: '30129', name: 'Shimakaze', hull: 'DD', tags: ['Vanguard damage', 'Editorial candidate'] },
  { id: 'harbin', sourceId: '59901', name: 'Harbin', hull: 'CL', tags: ['Vanguard damage', 'Editorial candidate'] },
  { id: 'noshiro', sourceId: '30221', name: 'Noshiro', hull: 'CL', tags: ['Vanguard durability', 'Editorial candidate'] }
];

// No stat lines or "best in slot" claims until the wiki/provenance pipeline is validated.
export const EQUIPMENT = [
  guardiansHeart,
  { id: 'fw190g3', sourceId: '47200', name: 'Prototype Carrier-Based FW-190 G-3/R1', category: 'Fighter', acquisition: 'Gear Lab', provenance: 'official', summary: 'Interception-oriented fighter. Confirm compatibility and enhancement before use.' },
  { id: 'flapjack', name: 'Vought XF5U Flying Flapjack', category: 'Fighter', acquisition: 'Gear Lab — verify recipe', provenance: 'guide', summary: 'Fighter frequently discussed for interception-oriented setups.' },
  { id: 'wyvern', name: 'Westland Wyvern', category: 'Torpedo Bomber', acquisition: 'Gear Lab — verify recipe', provenance: 'guide', summary: 'Torpedo bomber referenced in endgame equipment discussions.' },
  { id: 'gannet', sourceId: '4260', name: 'Fairey Gannet', category: 'Torpedo Bomber / ASW', acquisition: 'Gear Lab', provenance: 'official', summary: 'Gear Lab equipment; verify anti-submarine role and aircraft-slot compatibility.' },
  { id: 'twin410kai', name: 'Twin 410mm (3rd Year Type) Kai', category: 'Battleship Gun', acquisition: 'Gear Lab', provenance: 'guide', summary: 'Fast-reloading battleship gun discussed for barrage-oriented builds.' },
  { id: 'triple457', name: 'Prototype Triple 457mm Main Gun Mount', category: 'Battleship Gun', acquisition: 'Research / Gear Lab — verify', provenance: 'guide', summary: 'Heavy AP battleship gun; compare reload and enemy armor before crafting.' },
  { id: 'hedgehog', sourceId: '25800', name: 'Hedgehog Anti-Submarine Mortar', category: 'Anti-Submarine', acquisition: 'Check equipment sources in wiki', provenance: 'guide', summary: 'Anti-submarine equipment relevant to submarine-heavy maps.' },
  { id: 'rudder', name: 'Improved Hydraulic Rudder', category: 'Auxiliary', acquisition: 'Research blueprints', provenance: 'guide', summary: 'Defensive auxiliary commonly used on cruisers.' },
  { id: 'sextuplebofors', name: 'Sextuple 40mm Bofors', category: 'Anti-Air', acquisition: 'Check research / Gear Lab sources', provenance: 'guide', summary: 'AA option; judge alongside fleet AA requirements rather than an isolated rating.' },
  { id: 'snorkel', sourceId: '3120', name: 'Improved Snorkel', category: 'Submarine Auxiliary', acquisition: 'Check equipment sources in wiki', provenance: 'guide', summary: 'Submarine oxygen-management equipment.' },
  { id: 'bidder', sourceId: '25300', name: 'Mark 20 (Bidder) Submarine Torpedo', category: 'Submarine Torpedo', acquisition: 'Gear Lab — verify recipe', provenance: 'guide', summary: 'Submarine torpedo option to compare by target and firing behavior.' }
];

export const SOURCES = [
  { id: 'lycoris', name: 'Lycoris-AzurAPI ship index', url: 'https://github.com/iujab/Lycoris-AzurAPI', type: 'Third-party sourced ship identities', note: 'Public game-data extraction. Used for name, hull type, and rarity (not skill-performance evaluation). Read live in browser, not mirrored into repository; source licensed GPL-3.0.' },
  { id: 'fernando', name: 'Fernando2603 equipment data', url: 'https://github.com/Fernando2603/AzurLane', type: 'Third-party sourced equipment records', note: 'Public source for gear identities, categories and enhancement attributes. Licensing and correctness have not been independently audited; data is read from upstream, not bundled.' },
  { id: 'koumakan', name: 'Azur Lane Wiki (Koumakan)', url: 'https://azurlane.koumakan.jp/wiki/Azur_Lane_Wiki', type: 'Community reference', note: 'Explore ship skills, equipment and event maps. Selected ship profiles include wiki details where the ship identity matches. Confirm time-limited rewards with your server’s announcements.' },
  { id: 'official', name: 'Azur Lane EN', url: 'https://azurlane.yo-star.com/news/', type: 'Official updates', note: 'Check maintenance times, event windows and shop deadlines for EN.' },
  { id: 'official-jp', name: 'アズールレーン JP', url: 'https://www.azurlane.jp/', type: 'Official updates', note: 'Check Japanese event dates, maintenance and store notices.' },
  { id: 'official-cn', name: '碧蓝航线 CN', url: 'https://www.taptap.cn/app/31597/topic?type=official', type: 'Official updates', note: 'Check CN announcements, service reopening and hotfixes on TapTap.' },
  { id: 'fanwiki', name: 'Azur Lane Fan Wiki', url: 'https://azur-lane.wiki/index.php/Main_Page', type: 'Secondary reference', note: 'A separate fan-maintained wiki; not a mirror or substitute for permission to copy Koumakan data.' },
  { id: 'ectl', name: 'Historical ECTL', url: 'https://slaimuda.github.io/ectl/#/home', type: 'Historical analysis', note: 'Independent reference only. No affiliation or inherited tier placements.' },
  { id: 'regal', name: 'REGAL', url: 'https://azur-lane-regal.suchiguma.com/', type: 'Endgame evaluations', note: 'Community judgments, not objective game data.' },
  { id: 'chapter15', name: 'Chapter 15 Guide', url: 'https://suchiguma.github.io/guides/chapter-15/', type: 'Example scenario guide', note: 'One chapter-specific reference, not the scope of AVALON.' }
];
