# FORGE equipment and loadout evidence

The EN client snapshot contains 289 Gear Lab recipes, 278 distinct targets and 330 equipment IDs. All 330 IDs match the existing 937-item inventory. The resource list names 27 materials. Opening a recipe shows one prerequisite item and its immediate material and coin bill. The expandable paths sum every craft from one starting item. Alternative recipes keep their own totals. A path begins with equipment the player must already own or acquire elsewhere.

## Evidence

| Domain | Source | What AVALON verified |
| --- | --- | --- |
| Recipes, equipment and materials | [Pinned EN client](https://github.com/AzurLaneTools/AzurLaneLuaScripts/tree/592a0a0cae0ed8e6b3fc41d2a22135086f029e4b/EN), [Gear Lab wiki revision 301597](https://azurlane.koumakan.jp/w/index.php?oldid=301597) | Recipe ID, prerequisite ID, target ID, coin cost and each material quantity. Item tiers come from the client. A recipe's alternate ID can differ from its target equipment ID. |
| Enhancement values | [Fernando equipment feed](https://github.com/Fernando2603/AzurLane/blob/ba85e32a34c4f90d977c3443eb0d4018b3662b0a/equipment.json), [EN equipment and weapon tables](https://github.com/AzurLaneTools/AzurLaneLuaScripts/tree/592a0a0cae0ed8e6b3fc41d2a22135086f029e4b/EN/sharecfgdata) | The reviewed feed has 937 IDs, Git blob `6bb2e0fc877608e4262ba5df6c9c90e3ebdfcb3e`. The application reads each reported enhancement label and its available attributes. Firing values use the matching level of the client weapon. |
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

The 900-ship source list still matches the reviewed IDs, hulls and rarities. Exact five-slot coverage increases from 858 to 861 with Collett (10156), Harrison (10157) and John Rodgers (10158). Their final limit-break equipment types, three weapon efficiencies and mount counts are available. The client leaves auxiliary efficiency and mount counts unspecified for these records. The sixth application position remains the augment slot.

Of 81 equipment IDs with no usable acquisition route in the May 2 source, seven have a verified Gear Lab recipe: 31320, 48060, 85840, 85860, 85880, 90640 and 90660. The other 74 remain unresolved across these two sources. The CODEX roster has 39 ships awaiting exact slot manifests and five announced modules awaiting item identities. The full lists are in the [machine-readable report](report.json).

Run `npm run test:forge-source` to reproduce both checked-in extracts from the pinned tables. `FORGE_SOURCE_DIR` can point to local copies of the same Lua files. `node scripts/reconcile-catalog.mjs --check` verifies the current coverage report. Short skill summaries and terminology were checked against six named wiki revisions. The application uses the original game icons served by the wiki's asset host.
