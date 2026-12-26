# ASCENSION · v0.11.0 review

Baseline 8103e8cf35effa068787e48055e7b2f56b44b717. [PR #49 acceptance](https://github.com/Avalon1230/avalon-azurlane/pull/49#issuecomment-8095947392) records Chrome and byte-level checks. [Main Quality](https://github.com/Avalon1230/avalon-azurlane/actions/runs/51964360348) and [Pages](https://github.com/Avalon1230/avalon-azurlane/actions/runs/51964359233) are separate jobs. No new storage keys or migrations. Keep the previous distribution available for rollback.

## Player checks and evidence

- [Slot verification](ascension-slots.md) closes all 39 missing GroupIDs in the current roster, with 117 primary slots independently checked. Maximum progression is a reference. Account values and unsupported combat effects stay separate.
- [Equipment evidence](ascension-gear.md) adds a 316-design calculator, covers 19 of 74 gaps with designs or starting equipment and another 12 with historical evidence only. 43 remain unresolved.
- [Fleet Technology](ascension-tech.md) estimates recorded contributions across copies once per GroupID. Compare the projected faction thresholds with your in-game level before committing resources.
- Progression → Research Academy. Select series 9 and search Valparaiso. D-737-MI lists 3,000 coins. 773 EN rows span nine series. Identical displayed tuples collapse. Time and upfront costs come from technology_data_template. Mission conditions come from task_data_template. Displayed blueprint items, identities and material names use item_data_statistics. The UI does not rank random rewards, predict offers or model queue timing.
- Progression → META Lab. Hiryuu META at two completed limit breaks has one 10,000-coin step left. At 4,800 sync points the next ship threshold is 200 points away. 69 identities have three breakout costs each, fortification node costs by track and 25 have ship reward thresholds. Only matching type-4 ship awards count. No other rewards, availability, skill XP or boss simulations are inferred. Choose the correct copy. Blank fortification inputs assume zero progress. Temporary values reset on page reload.
- Events → Divergent Chessboard → EN permanent occurrence → Stages. Archive 2,100,041 is A1 with a level 23 boss. An EN-only index adds 481 chapter rows for 50 of 55 archives, separate from the six event records containing embedded stage data. The client chain is re_map_template.config_data → chapter_template → boss_expedition_id → expedition_data_template. Charts summarize actual stage levels where artwork is missing. No game art was copied. Title differences on archives 5, 14 and 24 need confirmation. Archives 50 and 51 use absent chapter IDs. Virtual Tower SP4 is shown without inferring a drop node. Original and rerun rewards stay separate.

## Maintenance

The [pinned EN client](https://github.com/AzurLaneTools/AzurLaneLuaScripts/tree/410061ec19cede65943ee5dc46422de6521c8830/EN) and [ten file digests](ascension-inputs.json) reproduce the Progression and archive projections with `node scripts/build-progression.mjs --check`. Use `node scripts/ascension-smoke.mjs` with Playwright and Chrome for 320, 390 and 1280 pixel keyboard checks. Run the existing event audit, catalog reconciliation, content delta and release tests independently. Wiki revisions and client records may change separately.

December 26 Manila. Compared section coverage via MediaWiki for [Research Academy 306417](https://azurlane.koumakan.jp/w/index.php?oldid=306417), [META Lab 309449](https://azurlane.koumakan.jp/w/index.php?oldid=309449), [Showdown 310603](https://azurlane.koumakan.jp/w/index.php?oldid=310603), [War Archives 309010](https://azurlane.koumakan.jp/w/index.php?oldid=309010) and [Gear Lab 310924](https://azurlane.koumakan.jp/w/index.php?oldid=310924). Gear Lab includes quick and one-step crafting topics. Revision detection does not certify in-game mechanics. The archive revision body required registered access, so the EN mapping uses verified client records and existing regional occurrences. No article text is distributed.

[EN](https://azurlane.yo-star.com/news/) still led with December 24 maintenance, [JP](https://www.azurlane.jp/api/news/new) with 780, and [CN](https://www.taptap.cn/moment/885577969047702746) with the wallpaper post. No evidence for a schedule correction. Keep regional review independent from engineering.

## Repository and issues

At baseline, 484 tracked files totaled 35,520,789 bytes. Four large historical QA screenshots account for roughly 4.3 MB. Preserve audit evidence and put future transient capture sets in CI artifacts. Of 51 remote branch tips before ASCENSION, 46 matched merged PR heads by exact SHA. Recheck branch ownership, protection and unique changes before retiring any. No cleanup, history rewrite or deletion was performed. No remote tags were advertised. Tag the actual authorized published commit after verification, then attach a checksummed runtime ZIP. A source ZIP is also usable with the loopback reader in the README. Keep each local origin separate from public account storage.

[Issue #37](https://github.com/Avalon1230/avalon-azurlane/issues/37) is a closure candidate. [PR #38](https://github.com/Avalon1230/avalon-azurlane/pull/38) merged as e67a01667c9cff7ecb76ef4813145666b9eb1f02. The event catalog, regional boundaries, coupon precision and pinned ship and archive checks remain covered. Retain the issue as history.

[Issue #39](https://github.com/Avalon1230/avalon-azurlane/issues/39) remains open. Recovery, Bridge, initial reconciliation, FORGE, CARTOGRAPHER, MUSTER, TACTICIAN and COMPLETION shipped. This pass closes the initial slot denominator and expands progression. Remaining work includes current acquisition sources, regional maps, artwork and synopsis coverage, broader skill and encounter modeling, research queue and META skill progress, Island and collection systems. Do not treat identified source rows as full gameplay parity.

## Preparation authorization

On December 26, 2026 (Manila), the Commander assigned ASCENSION through complete release-state preparation and exact-head CI in one pass. The instruction expressly excludes merge and deployment. The independent reviewer retains publication responsibility following separate Commander authorization.
