# FORGE equipment and loadout evidence

The EN client snapshot contains 289 Gear Lab recipes, 278 distinct targets and 330 equipment IDs. All 330 IDs match the existing 937-item inventory. The resource list names 27 materials. Opening a recipe shows one prerequisite item and its immediate material and coin bill. The expandable paths sum every craft from one starting item. Alternative recipes keep their own totals. A path begins with equipment the player must already own or acquire elsewhere.

## December 11 EN revision

The [December 11 client update](https://github.com/AzurLaneTools/AzurLaneLuaScripts/commit/73f1cd5d60587359bf64c53460d425dce960c874) moves EN from 9.3.400 to 9.4.82. The [previous FORGE pin](https://github.com/AzurLaneTools/AzurLaneLuaScripts/tree/592a0a0cae0ed8e6b3fc41d2a22135086f029e4b/EN) lacked group 970115. Comparison of both revisions found identical recipe, equipment template, weapon, barrage, bullet, regular breakout and special weapon tables. Equipment and item statistics, skill templates, ship groups, ship statistics and ship templates changed. Rebuilding the reviewed subset produced identical recipes, gear eligibility, material names, firing profiles, five exclusive modules and three earlier destroyer manifests. The new ship and material source records are separate additions. CODEX retains its original source pins.

## Le Terrible META

The [EN publisher notice](https://azurlane.yo-star.com/news/2026/12/09/maintenance-notice-12-10-12-a-m-utc-7-2/) establishes the December 10 Showdown. [Collection 30068](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/73f1cd5d60587359bf64c53460d425dce960c874/EN/sharecfg/ship_data_group.lua) identifies GroupID **970115**, saved as `lyc-970115`. Regular Le Terrible remains 80107. [Ship statistics](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/73f1cd5d60587359bf64c53460d425dce960c874/EN/sharecfgdata/ship_data_statistics.lua) establish META 97, destroyer 1, rarity 5 (Super Rare) and the starting attributes. The application uses the existing bronze META frame and Super Rare background. [Ship strengthening](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/73f1cd5d60587359bf64c53460d425dce960c874/EN/sharecfg/ship_strengthen_meta.lua) awards the starting ship at 5,000 synchronization points. The [regional ledger](december-publishers.md) keeps EN, CN and JP timing separate.

[Original skin 9701150](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/73f1cd5d60587359bf64c53460d425dce960c874/EN/sharecfgdata/ship_skin_template.lua) belongs to this group with painting key `kebu_alter`. The wiki image index supplied the [shipyard portrait](https://azurlane.koumakan.jp/wiki/File:Le_Terrible_METAShipyardIcon.png) and [painting](https://azurlane.koumakan.jp/wiki/File:Le_Terrible_META.png). The [curated record](../../data/live-content/forge-december-2026.json) stores the original asset URLs, SHA-256 digests and client file identities. Browser checks verify the bytes and decode both images. The reviewed feeds lacked a corresponding detailed profile and the EN wiki ship article was unavailable at review. The profile shows verified starting values and four client skill summaries. Level 100–125 totals remain unverified.

[Ship templates](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/73f1cd5d60587359bf64c53460d425dce960c874/EN/sharecfgdata/ship_data_template.lua) and [META breakouts](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/73f1cd5d60587359bf64c53460d425dce960c874/EN/sharecfg/ship_meta_breakout.lua) establish these stages. Form 9701154 accepts `[1] [5] [6] [10,14] [10,14]`. The sixth position uses the existing augment resolver. Auxiliary mount counts and efficiencies remain unspecified.

| Form | Gun / torpedo / AA efficiencies | Mounts | Torpedo preload |
| --- | --- | --- | ---: |
| 9701151 | 140% / 120% / 115% | 1 / 1 / 1 | 0 |
| 9701152 | 145% / 120% / 115% | 1 / 1 / 1 | 0 |
| 9701153 | 155% / 120% / 115% | 1 / 2 / 1 | 1 |
| 9701154 | 160% / 125% / 120% | 1 / 2 / 1 | 1 |

## Equipment eligibility

The [client’s ship checks](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/73f1cd5d60587359bf64c53460d425dce960c874/EN/model/vo/ship.lua#L2154-L2184) require an equipment type included in the ship’s actual `equip_N` array and a hull absent from `ship_type_forbidden`. A nonzero `equip_limit` cannot be duplicated in another position. [Equipment properties](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/73f1cd5d60587359bf64c53460d425dce960c874/EN/model/vo/equipment.lua#L298-L302) expose `part_main` and `part_sub` as display classes. Neither list participates in the ship checks. The planner keeps exact alternatives when a wiki label is shorter and reserves valid saved choices before filling defaults.

The source check verifies all 862 exact manifests against their final EN forms. On the original 900-ID inventory, the picker agrees with the client type and hull checks for 40,432 gun and slot combinations before shared limits. Of these, 1,545 across 53 ships have a hull outside both display lists. The [report](report.json) records counts by GroupID. None of those 1,545 combinations requires a new rejection.

- Kongou (30401) has hull 4 and accepts types 1 and 2 in her second position. Equipment 7040 has type 2 and display lists `[2]` and `[5]`. It remains selectable and survives reload.
- Guam (11802) accepts only type 11 in the first position. Azuma (39904) accepts types 3 and 11. A broad or incomplete label cannot override either array.
- Equipment 11260 forbids destroyers. Equipment 760 and 780 share limit 760. Browser tests check both restrictions and the saved Kaga(BB) alias `aug-announced-30507` alongside the numeric route.

## Material acquisition

The recipe directory includes the materials in direct and upstream bills. [EN item records](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/73f1cd5d60587359bf64c53460d425dce960c874/EN/sharecfgdata/item_data_statistics.lua) specify pack selection and report conversion. [World goods](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/73f1cd5d60587359bf64c53460d425dce960c874/EN/sharecfg/world_goods_data.lua) and [world items](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/73f1cd5d60587359bf64c53460d425dce960c874/EN/sharecfg/world_item_data_template.lua) identify the distinct supply entries. Port examples come from [Operation Siren revision 309099](https://azurlane.koumakan.jp/w/index.php?oldid=309099). They do not guarantee stock or prices.

| Material IDs | Confirmed route | Limits |
| --- | --- | --- |
| 18101–18116 | Custom Gear Lab Material Packs 30911–30913 offer one choice from 4, 6 or 6 IDs respectively. | Liverpool lists random tier containers 2101–2103. Their precise pools and odds are unverified. Ownership of a selectable pack is a prerequisite for that choice. |
| 18117–18124 | Gibraltar lists SR and UR Gear Design Plans 30914 and 30915, each offering four choices. | Choose the matching plan tier and category. |
| 18125–18127 | NY City lists T1 and T3 reports, Liverpool lists T2. Eight T2 reports combine into a T3. | The T1 world item has inconsistent generic description text. The item name and port listing agree. |

The 24 selectable IDs and 11 plan or report IDs with port routes overlap on the eight plans. [Fierce Assault revision 309002](https://azurlane.koumakan.jp/w/index.php?oldid=309002) confirms Gear Lab materials at level 95 on Wednesday, Saturday and Sunday. No individual raid drop, rate or reset is inferred. Where to obtain lists client recipes separately from May 2 drop evidence, even if the optional feed fails.

## Evidence

| Domain | Source | What AVALON verified |
| --- | --- | --- |
| Recipes, equipment and materials | [Pinned EN client](https://github.com/AzurLaneTools/AzurLaneLuaScripts/tree/73f1cd5d60587359bf64c53460d425dce960c874/EN), [Gear Lab wiki revision 301597](https://azurlane.koumakan.jp/w/index.php?oldid=301597) | Recipe ID, prerequisite ID, target ID, coin cost and each material quantity. Item tiers come from the client. A recipe's alternate ID can differ from its target equipment ID. |
| Enhancement values | [Fernando equipment feed](https://github.com/Fernando2603/AzurLane/blob/ba85e32a34c4f90d977c3443eb0d4018b3662b0a/equipment.json), [EN equipment and weapon tables](https://github.com/AzurLaneTools/AzurLaneLuaScripts/tree/73f1cd5d60587359bf64c53460d425dce960c874/EN/sharecfgdata) | The reviewed feed has 937 IDs, Git blob `6bb2e0fc877608e4262ba5df6c9c90e3ebdfcb3e`. The application reads each reported enhancement label and its available attributes. Firing values use the matching level of the client weapon. |
| Firing and restrictions | Same EN client revision | 176 single-pattern gun and torpedo profiles match a weapon, bullet and barrage through every enhancement. Profiles show direct projectile damage, coefficient, armor modifiers, volley count, targeting range, arc and reload at 100 RLD. Complex patterns and unverified variants are omitted. Four previously audited aircraft retain their existing reload data. The 330 graph items have item-specific forbidden hulls and equipment limit groups. Guns also report client main and secondary mount classes. Ship slots still determine equip eligibility. |
| December augments | [EN publisher notice](https://azurlane.yo-star.com/news/2026/12/02/maintenance-notice-12-3-12-a-m-utc-7/), same EN client, wiki revisions below | Matched owner GroupID and collection ID, module ID, icon key, craftability, base/+10 stats, random ceilings and the skill substitution at +10. Historical saved module IDs resolve to these records. |
| December regional releases | [Regional publisher ledger](december-publishers.md) | Direct service confirmation for 15 regional occurrences. The Black Sun Orb is represented with its cosmetic evidence and has no combat-equipment assignment. |

| Owner | GroupID | Module ID | Skill at +10 | Original artwork and wiki record |
| --- | ---: | ---: | --- | --- |
| Bremerton | 10324 | 15760 | 13100 → 1013100 | [Counselor’s Shades](https://azurlane.koumakan.jp/w/index.php?oldid=309012) |
| Kaga(BB) | 30507 | 15780 | 11810 → 1011810 | [Aratama Fox Mask](https://azurlane.koumakan.jp/w/index.php?oldid=309013) |
| London | 20301 | 15800 | 1004 → 1090530 | [Operator’s Spectacles](https://azurlane.koumakan.jp/w/index.php?oldid=309014) |
| Kongou | 30401 | 15820 | 11330 → 1011330 | [No Elegance Without Tea](https://azurlane.koumakan.jp/w/index.php?oldid=309015) |
| U-522 | 40807 | 15840 | 3611 → 1090520 | [Open Ocean Hunter](https://azurlane.koumakan.jp/w/index.php?oldid=309016) |

## Coverage and remaining gaps

The pinned November 29 Lycoris list still has 900 IDs. Within that list, exact five-slot coverage increases from 858 to 861 with Collett (10156), Harrison (10157) and John Rodgers (10158). Their final limit-break equipment types, three weapon efficiencies and mount counts are available. The client leaves auxiliary efficiency and mount counts unspecified for these records. Adding the separately verified Le Terrible META gives 862 exact manifests across 901 reviewed ships. This is a bounded intake.

Of 81 equipment IDs with no usable acquisition route in the May 2 source, seven have a verified Gear Lab recipe: 31320, 48060, 85840, 85860, 85880, 90640 and 90660. The other 74 remain unresolved across these two sources. The reviewed roster has 39 ships awaiting exact slot manifests. Five announced modules await item identities, 31 external artwork links need separate verification and equipment 151320 lacks an icon mapping. The full lists are in the [machine-readable report](report.json).

Run `npm run test:forge-source` to reproduce the extracts, validate the new ship, check the pinned rule files and repeat the slot comparison. `FORGE_SOURCE_DIR` can point to local copies of the same Lua files. `node scripts/reconcile-catalog.mjs --check` verifies the current coverage report. The six recipe and augment wiki revisions above supplement the client data. The application uses original game images served by the wiki’s asset host.
