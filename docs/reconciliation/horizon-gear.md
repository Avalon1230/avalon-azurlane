# HORIZON equipment evidence

Reviewed December 27, 2026 (Manila). The [ASCENSION baseline](ascension-gear.md) had 43 gaps in the original 74. Six additional records have acquisition evidence. Nine more carry explicit Wiki cautions. **28 remain unresolved**, including variants omitted from the Wiki and those with blank or unknown sources. In all, 37 of 74 have positive evidence of some kind, including historical offers and design costs alone. This is not a count of farmable items.

## Exact records

Checked each Wiki equipment tab by BaseID and Tech against the [pinned EN equipment statistics](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/410061ec19cede65943ee5dc46422de6521c8830/EN/sharecfgdata/equip_data_statistics.lua). Shared icons are insufficient. For instance, [Anti-Torpedo Bulge](https://azurlane.koumakan.jp/w/index.php?oldid=255220) lists locations for 1340 only. Neither 1300 nor 1320 inherits them.

- [6020](https://azurlane.koumakan.jp/w/index.php?oldid=295799) and [35020](https://azurlane.koumakan.jp/w/index.php?oldid=295797) have specific tech box tiers and factions.
- [85720](https://azurlane.koumakan.jp/w/index.php?oldid=295645), [85760](https://azurlane.koumakan.jp/w/index.php?oldid=295648) and [85820](https://azurlane.koumakan.jp/w/index.php?oldid=299302) appear in the Northern Parliament Gear Development Pack. The [box guide](https://azurlane.koumakan.jp/w/index.php?oldid=310850) is community sourced. Verify regional contents in game.
- [151240](https://azurlane.koumakan.jp/w/index.php?oldid=304217) was an [EN phase reward](https://azurlane.yo-star.com/news/2026/08/26/maintenance-notice-8-27-12-a-m-utc-7-2/) in The Big Shot’s Proclamation. The [event gauge table](https://azurlane.koumakan.jp/w/index.php?oldid=304285) places it at 0% remaining. The personal points track was separate.
- Wiki unavailable notices cover [2700](https://azurlane.koumakan.jp/w/index.php?oldid=259856), [3700](https://azurlane.koumakan.jp/w/index.php?oldid=295804), [5420](https://azurlane.koumakan.jp/w/index.php?oldid=267612), [7320](https://azurlane.koumakan.jp/w/index.php?oldid=255766), [35300 and 35320](https://azurlane.koumakan.jp/w/index.php?oldid=273800), [36520](https://azurlane.koumakan.jp/w/index.php?oldid=295803), [95740](https://azurlane.koumakan.jp/w/index.php?oldid=310921) and [95820](https://azurlane.koumakan.jp/w/index.php?oldid=310923). The same revision as 2700 also flags 2720. Its EN design 10013 remains in the calculator with a warning because blueprint distribution is unconfirmed.

## Maintenance and checks

Run `node scripts/build-depot.mjs` against the [ledger](ascension-gear.json), then `node --test tests/depot.test.js tests/equipment-acquisition.test.js`. Wiki revisions and publisher notices require manual review. The generator checks feed and client identities, then links variants that match name, nation, type and icon and fall outside the original 74. The links on 34 records point to separate equipment dossiers. They imply no upgrade path. Some targets require the online catalog.

Check `#/equipment/6020` without remote feeds for a read-only reference, `#/equipment/85720` for the Forge panel and pack, `#/equipment/2720` for the design conflict and `#/equipment/151240` for the historical event link. Pinned fallback records do not add equipment to inventory.
