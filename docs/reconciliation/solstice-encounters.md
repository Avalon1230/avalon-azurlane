# To You, My Hero · Stage verification

On December 17, 2026, the review matched all 15 chapter IDs on six maps in each of [EN](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/410061ec19cede65943ee5dc46422de6521c8830/EN/sharecfgdata/chapter_template.lua#L456680), [JP](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/3e5505a273cc796f152f6f683494e2530d1822ce/JP/sharecfgdata/chapter_template.lua) and [CN](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/1d065fb21438875dce4cb90b8c382f70ab6611db/CN/sharecfgdata/chapter_template.lua#L431281). Names are localized. Each regional event occurrence has 15 Fleet Lab links. These 45 routes bring the total to 67 encounters, including the previous 22.

| Map | Chapter IDs | Labels | Chapter activity | Boss levels |
| --- | --- | --- | --- | --- |
| 2080001 | 2080001–2080003 | A1–A3 | 51211 | 25, 30, 35 |
| 2080002 | 2080004–2080006 | B1–B3 | 51212 | 45, 55, 60 |
| 2080011 | 2080021–2080023 | C1–C3 | 51211 | 75, 80, 85 |
| 2080012 | 2080024–2080026 | D1–D3 | 51212 | 95, 100, 105 |
| 2080025 | 2080041 | SP | 51212 | 110 |
| 2080026 | 2080051, 2080052 | EXTRA · Unranked, EXTRA · Hard | 51212 | 125, 125 |

The [map table](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/410061ec19cede65943ee5dc46422de6521c8830/EN/sharecfg/expedition_data_by_map.lua#L30624) groups paired Normal and Hard chapters. The map activity is 51211 throughout. The chapter activity changes for the second part. The two EXTRA records share a title, but their profile descriptions distinguish an unranked battle from a hard challenge. Their boss expedition IDs are 2085001 and 2085002. Neither chapter has a Clearing Mode record.

The [chapter model](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/410061ec19cede65943ee5dc46422de6521c8830/EN/model/vo/chapter.lua) checks alternatives in `pre_chapter`. D3 accepts B2 or D2. SP requires D3 and has one daily clear. Both EXTRA records require SP. D1–D3 have oil caps in Clearing Mode. The level and stat thresholds use strict greater-than comparisons. The role preset does not verify that a fleet meets them. The stage generator skips the inactive test expedition on SP and EXTRA. Enemy icons, award display rows and the event’s regional acquisition routes do not establish named boss identities, specific ship drop nodes or rates.

## Reproduction

Run `node scripts/build-encounters.mjs --check` to verify the [21 pinned files](solstice-encounters.json) and the [earlier sources](encounter-sources.json) against their SHA-256 digests. The generator reads literal data, compares regional values and checks the output against `src/encounter-data.js`. Set `SOLSTICE_ENCOUNTER_DIR` and `CARTOGRAPHER_SOURCE_DIR` for offline copies with the filenames listed in the two manifests.

Run `node --test tests/cartographer.test.js` to check stage IDs, source revisions, regional run boundaries and the absence of invented routes. The Chrome test `node scripts/cartographer-interaction-smoke.mjs` exercises the 67 scenarios, round trips from the EN D3, JP SP and CN EXTRA stage cards, keyboard access and preservation of synthetic plans and loadouts. It writes local evidence under `.audit/codex-ships/cartographer/`.
