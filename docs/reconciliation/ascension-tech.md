# ASCENSION · Fleet Technology

## Review and provenance

On 26 December 2026 (Manila), checked [Fleet Technology, revision 305854](https://azurlane.koumakan.jp/w/index.php?oldid=305854) using the MediaWiki API. The article identifies the three once-per-group milestones, retained bonuses after retirement, max limit break recipients, manual adjustment and the four sequential upgrade tracks. A comparison of all 36 wiki rows against the EN client found 36 matching point thresholds, 36 matching coin costs and 36 matching durations. Rank bonuses and individual milestone values come from the client. No wiki text or tables are redistributed.

The [EN client pin](https://github.com/AzurLaneTools/AzurLaneLuaScripts/tree/410061ec19cede65943ee5dc46422de6521c8830/EN/sharecfg) matches SOLSTICE. [Projection script](../../scripts/build-fleet-tech.mjs) checks the SHA-256 of five files and reads literal tables without executing Lua.

- fleet_tech_ship_template supplies GroupID, collection, max break and level points (including the upstream spelling pt_upgrage). Both bonuses retain separate exact target hull lists, stat IDs and amounts. No ratios or inferred hull equivalence.
- fleet_tech_ship_class supplies nation. The class key and the ships list differ for 20309, 30806, 50105 and 960017. Only nation is used. Both paths agree on nation for all 776 contributors, as does the app's independent faction lookup.
- attribute_info_by_type supplies stat labels. Hull codes follow the existing catalog and DDG conventions.
- fleet_tech_group and fleet_tech_template provide four factions, nine rank thresholds each, upgrade time in seconds, coins and complete rank bonuses. Display one rank at a time to avoid counting earlier ranks again.

Run node scripts/build-fleet-tech.mjs --check to compare [generated data](../../src/fleet-tech-data.js) with the pinned files or append --dir followed by a local EN/sharecfg path. Omit --check to regenerate after reviewing a changed pin. Run node --test tests/fleet-tech.test.js for offline regression coverage.

## Player checks and limits

Open Account Intelligence → Overview → Fleet Technology. A recorded Unicorn at Lv. 119 with three breaks implies 28 Royal Navy points. The first rank requires 300, leaving 272 on that evidence. At Lv. 120, 14 more points and one RLD for CVL and CV appear. Her collection bonus is one ASW for CVL alone. The ship profile shows each milestone separately.

Positive evidence is aggregated once per GroupID, even across copies. An acquired archive row can support the collection bonus without current ownership. Ownership counts for collection and conflicting archive records are flagged. A reported third break or a research ship at Dev 30 supports the max break milestone. The regression test verifies the final breakout in all existing research development records. A level at or above 120 supports the level milestone independently. No defaults from reference profiles, inferred break counts, account mutations or automated combat modifiers.

The estimate omits unresolved IDs and milestones absent from the personal reports. A retired copy may have earned bonuses even when its local record is gone. Rank thresholds are planning references. No actual upgrade completion, shipyard unlock, elapsed training time, cross-region parity or manually adjusted in-game stat value is inferred.
