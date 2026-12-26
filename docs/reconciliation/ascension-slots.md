# ASCENSION slot review

December 26, 2026 (Manila). The previous reconciliation listed 39 missing GroupIDs. All 39 now have five exact equipment positions, bringing the dated 900-ship feed to 900 matches and the reviewed catalog to 907 of 907. This is a reference for maximum limit break or Dev 30. It does not verify each player's progression, retrofits, skill triggers, weapon timing or actual damage.

## Sources and replay

The [EN 9.4.85 client](https://github.com/AzurLaneTools/AzurLaneLuaScripts/tree/410061ec19cede65943ee5dc46422de6521c8830/EN) supplies collection codes, hull restrictions, maximum-star templates, weapon efficiencies, base mounts and breakout upgrades. The [ledger](ascension-slots.json) pins SHA-256 for all four inputs, plus [Azur Lane Wiki](https://azurlane.koumakan.jp/wiki/List_of_Ships) page titles, revision IDs and timestamps. Each old revision is accessible at https://azurlane.koumakan.jp/w/index.php?oldid=REVISION. The wiki supplied independent checks, with no article text, artwork or wiki-derived data shipped.

- Run **node scripts/build-ascension-slots.mjs** to compare the generated module against EN. Add **--wiki** to independently verify all 117 primary mount counts and efficiencies in four bounded MediaWiki requests. Add **--write** only after reviewing changes. The optional ASCENSION_SLOT_DIR points to cached client basenames and wiki0.json, wiki10.json, wiki20.json and wiki30.json responses.
- Run **node scripts/build-forge.mjs --check** to replay all 900 feed templates plus Le Terrible META against the FORGE pin. The feed now has 41,818 eligible gun choices, including 1,644 across 56 ships missing from both display arrays. Shared limits and inventory constraints still apply.
- Run **node scripts/reconcile-catalog.mjs --check** for exact-ID report consistency. Regenerate with **--write** after reviewing changed inputs.

## Exceptions resolved

Client template equip_1 through equip_5 govern compatibility. A shortened wiki type or generic Sailing Frigate label cannot override the verified subclass. The two auxiliary positions carry restrictions only. Unknown auxiliary efficiency and mounts stay blank.

For Duncan, Takahashi, Max Immelmann, Orage and Valparaíso, use the [development model](../../src/research-progression.js) at Dev 30 for cumulative efficiency bonuses. The maximum form alone undercounts these bonuses. No Fate or player-specific bonuses enter the reference.

For BB main guns, the final base_list can omit mounts. Start from the first form and count explicit permanent main gun increments on each of the three linked breakouts. This gives three for Duncan, Azuchi, Götz von Berlichingen and Valparaíso, and six for Selimiye and Riyala Bey. For Duncan and Valparaíso the progression panel also follows 1 / 2 / 2 / 3 across the four forms. These figures are reference mounts, not predictions of how many shots will land. Other weapon types in the supplement use the final form base counts directly. All 39 references match their exact-GroupID wiki revisions.
