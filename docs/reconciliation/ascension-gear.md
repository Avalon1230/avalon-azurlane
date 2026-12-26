# ASCENSION equipment sources

Reviewed December 26, 2026, Manila. The [original reconciliation](REPORT.md) measures the May 2 drop feed plus Gear Lab only. Of the 74 exact variant IDs outside both, 31 now have an additional route and 43 remain without evidence in this pass. Historical records identify how equipment was offered. They do not establish an active rerun or a way to obtain it today.

| Additional EN evidence | Within the 74 | Where to look |
| --- | ---: | --- |
| Depot design costs | 14 | 2720, 5680, 11280, 22300, 24420, 35040, 35280, 43120, 49080, 91400, 95320, 95340, 95420, 151280 |
| Initial ship equipment | 5 | 1000, 35000, 35100, 35120, 43100 |
| Event milestones | 3 | 151080, 151100, 151320 |
| Event exchange | 6 | 22320, 151120, 151160, 151220, 151280, 151300 |
| Event missions | 4 | 151140, 151180, 151200, 151260 |

Double-shot Cannonballs (151280) appears twice. Of the 31 unique additions, 19 have a design or initial loadout and 12 have historical evidence alone. A design recipe cannot establish where its blueprints currently drop. An initial outfit cannot establish current ship availability or what is still equipped on a particular copy.

## Verification

Run `node scripts/build-depot.mjs` to check the generated module against SHA-256 pinned files. Use `--write` only after reviewing any source changes. The optional ROUTE_DIR contains local files named by [source ledger](ascension-gear.json) keys plus equipment.json from [the existing feed ledger](sources.json). No Lua code executes. Run `node --test tests/depot.test.js` for arithmetic, wrong-identity, route and offline checks.

The [EN snapshot](https://github.com/AzurLaneTools/AzurLaneLuaScripts/tree/410061ec19cede65943ee5dc46422de6521c8830/EN) supplies:

- compose_data_template for all 316 Depot costs. Each output has its own ID and matching name in equip_data_statistics and the equipment feed. The calculator subtracts held blueprints from required blueprints. Coin cost applies to every copy crafted. Nothing is written to inventory.
- ship_data_template equip_id_1 through equip_id_3 on initial forms only. Group IDs and ship_data_statistics names support the owner links. Default ghost equipment is excluded.
- activity_event_pt, activity_shop_template, player_resource and item_virtual_data_statistics for type 3 rewards, exchange costs and currencies. task_data_template missions 27024, 27265, 27365 and 27459 supply historical objectives and type 3 reward IDs. The short labels are manually reviewed. Do not assume an objective can be completed outside its event.

The [Equipment guide, revision 310850](https://azurlane.koumakan.jp/w/index.php?oldid=310850) distinguishes Depot designs from other sources. Box images alone are insufficient to distinguish tiers. [Research Academy, revision 306417](https://azurlane.koumakan.jp/w/index.php?oldid=306417) and the [EN July 9 update](https://azurlane.yo-star.com/news/2026/07/08/maintenance-notice-7-9-12-a-m-utc-7-2/) identify six Series 9 designs. The wiki image number 51400 for the Twin 127mm Mle 1948 is an icon, while the EN design outputs 91400. No drop probability or project guarantee is asserted.

The [EN November 24 notice](https://azurlane.yo-star.com/news/2026/11/23/maintenance-notice-11-24-12-a-m-utc-7-2/) establishes Veritas Academy event point rewards. [Wiki revision 309759](https://azurlane.koumakan.jp/w/index.php?oldid=309759) corroborates the 8,000-point Grimoire milestone from EN record 51404. Wiki and publisher text and artwork are linked only. JP and CN are outside this reconciliation.
