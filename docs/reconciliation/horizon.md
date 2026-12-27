# HORIZON · v0.12.0

## Preparation authorization

On December 27, 2026 (Manila), the Commander assigned Operation HORIZON through finalized release metadata, packaging, independent review handoff and passing CI. This record authorizes preparation only. The independent reviewer retains publication responsibility following separate Commander authorization. Do not merge or deploy on the strength of this record.

## Baseline and current content

[ASCENSION production acceptance](https://github.com/Avalon1230/avalon-azurlane/pull/50#issuecomment-8108979860) covers c360a37cc347fb1f1d5b768cfa87832de335c778. Retain that release for rollback. No account migration.

December 27 Manila review of the [wiki news index](https://azurlane.koumakan.jp/w/index.php?oldid=310912), [EN notices](https://azurlane.yo-star.com/news/), [JP feed](https://www.azurlane.jp/api/news/new) and [CN operator posts](https://www.taptap.cn/app/31597/topic?type=official) still found December 24, notice 780 and the wallpaper post respectively. Preserve [regional boundaries](tactician-content.md) including the December 30 CN sale cutoff. No inferred opening times. Repeat this review independently of code releases.

## Review paths

- [Academy](horizon-academy.md) adds a five-project plan. [Collection](horizon-collection.md) distinguishes missing, unknown and conflicting records across nine reviewed EN routes. [Equipment](horizon-gear.md) resolves six more source questions and marks nine warnings, leaving 28 unknown variants. Historical and design-only evidence does not prove current availability.
- [Island Planner revision 309129](https://azurlane.koumakan.jp/w/index.php?oldid=309129) identifies assignments, areas, seasons and research. The [EN client](https://github.com/AzurLaneTools/AzurLaneLuaScripts/tree/410061ec19cede65943ee5dc46422de6521c8830/EN/sharecfg) supplies quantities. Run `node scripts/build-island.mjs --check` to verify both SHA-256 pins and reproduce the projection. Of 360 island_formula records, 154 have one commission_product. Match item_id and island_item_data_template, then use commission_cost only. Other formulas, secondary products, manual yields and actual access are outside this model.
- Try nine Tofu with Minced Meat. Eighteen Tofu require 270 Soy Beans, two batches at 243 each, or 18 seeds. With two Tofu in stock, only nine seeds are needed. A shared input is rounded once after accumulating demand from every consumer. Reload resets the plan. No new storage keys.
- Run `node scripts/ascension-smoke.mjs` for isolated offline Chrome at 320, 390 and 1280 px, including keyboard navigation and screenshots. Run `node scripts/content-delta.mjs c360a37` for the content comparison.

## Backlog and publication

[Issue 37](https://github.com/Avalon1230/avalon-azurlane/issues/37) remains a closure candidate after merged PR 38 and the retained source audit. [Issue 39](https://github.com/Avalon1230/avalon-azurlane/issues/39) remains open. The Bridge, library, slot reconciliation, loadouts, account backup, basic META upgrades, Fleet Technology and the first combat scenario shipped. Prioritize repeatable regional source checks and regression coverage over another redesign. Extend the 50/55 EN archive mappings only with verified identities, then verify JP and CN stages separately. Historical synopsis and art need provenance and reuse review. Additional encounters, skill timing, META skill progress, Island research and unlocks, cosmetic collections and broader offline catalogs remain expansion work. Avoid promising simulation parity or blanket current availability. Revisit routine maintenance after resolving or explicitly classifying unknown sources and establishing regional refresh ownership.

Preserve [ASCENSION's repository audit](ascension.md#repository-and-issues). No remote tags were advertised at review. After authorization tag the verified production commit for each release, including v0.11.0 at c360a37. For v0.12.0 use the eventual verified main commit. From its clean checkout run `node scripts/package-reader.mjs` and verify the extracted reader and checksum before attaching both files. Git embeds the commit in the ZIP, so reissue the checksum after a merge commit. Retain v0.11.0 for rollback. Recheck branch protection, ownership and unique commits before any branch retirement. Keep screenshots in CI artifacts. No history rewrite or branch removal.
