# MUSTER · QA-MUSTER-02 and regional intake

December 14, 2026 · Preview implementation · [Original findings](muster-review.md) · [Reviewed inputs](muster-review.json) · [Calculation and reproduction](../RESEARCH_STATISTICS.md)

## Gouden Leeuw

The [EN](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/9157783ef9c9ddb502f1defe398be84377f2d641/EN/sharecfg/ship_strengthen_blueprint.lua#L41154), [JP](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/9fdca6cbeb06c44dfc9d2c11524c654bb765f26f/JP/sharecfg/ship_strengthen_blueprint.lua#L41156) and [CN](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/a9d8f51114c4d3f3e6646de505931e993d7ba558/CN/sharecfg/ship_strengthen_blueprint.lua#L41154) extractions agree. In each region the twentieth development entry for GroupID 119901 links to stage 4220, level 20, form 1199013, with `effect_base` equal to `[2,1,2]`. The [November EN source](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/3fb6befa2f969bd879de2341cdf41a571852a95f/EN/sharecfg/ship_strengthen_blueprint.lua) left the field empty and carried the Dev 5 value forward.

[Generation](../../scripts/build-research-progression.mjs) reads all ten EN files at one December revision and passes the selected fields to the [existing stage builder](../../scripts/research-progression-data.mjs). It checks the source bytes against the review's SHA-256 values before parsing. [Verification](../../scripts/verify-research-progression.mjs) rebuilds the complete projection, including Git blob IDs, and separately validates the three regional blueprint links and effects. Shipyard tasks keep their existing source revision and local state.

Six of the ten EN source files changed. Compared with the review commit `cc486af4f830734acc172518d35402ac1a8c41dc`, the selected statistics and templates for all 188 forms and all 194 skill descriptions matched. The [ship model](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/9157783ef9c9ddb502f1defe398be84377f2d641/EN/model/vo/ship.lua) changed two name-display settings. The [game settings](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/9157783ef9c9ddb502f1defe398be84377f2d641/EN/sharecfg/gameset.lua) changed a skin ticket and a shop notification. The growth threshold, rounding and affinity checks passed. Across 47 records, 1,410 Dev stages and 170 Fate stages, the only projected data change was `records["119901"].development[19].effect_base`. Replacing just that old field in a comparison copy produced exact deep equality with the new records.

| Reference selection | Slot 3 AA mounts before | After | Change from preceding stage after correction |
| --- | ---: | ---: | ---: |
| Dev 19 | 1 | 1 | 0 |
| Dev 20 | 1 | 2 | +1 |
| Every stage from Dev 21 through 30 | 1 | 2 | 0 |

The [unit tests](../../tests/research-progression.test.js) exercise this range at levels 100, 120 and 125. The [Chrome regression](../../scripts/research-interaction-smoke.mjs) covers Dev 19, 20, 21 and 30 at 360, 390, 768 and 1280 px with isolated fixture catalogs. It checks the Dev 19 comparison text at Dev 20, the nonreference combat guard, the saved manual selection and reload without an account write. The CI research screenshot artifact contains `dev20-{width}.png`. Local checks passed for all four fixture widths and all 34 research tests. Both local-cache and network verification passed. This measures reference displays and saved selections only.

## Publisher and client recheck

Checked December 14 at approximately 15:39 UTC. December 16 remains prospective. The 97 identities, 298 occurrences and 108 sources in the [event catalog](../../data/events/catalog.json) remain unchanged. Dates use each server's clock.

| Region | Publisher evidence | Client extraction reviewed |
| --- | --- | --- |
| EN | The [publisher index](https://azurlane.yo-star.com/news/) still led with the [December 10 notice](https://azurlane.yo-star.com/news/2026/12/09/maintenance-notice-12-10-12-a-m-utc-7-2/). Phase II is dated December 16, with no inferred hour. The January 13 frame deadline remains separate from the January 6 prelude and blueprint cutoff. | [9.4.82](https://github.com/AzurLaneTools/AzurLaneLuaScripts/commit/9157783ef9c9ddb502f1defe398be84377f2d641) on December 11. |
| JP | The [latest publisher feed](https://azurlane.jp/api/news/new) led with [bulletin 776](https://azurlane.jp/news/776), confirmed through the [publisher JSON](https://azurlane.jp/api/news/776). Phase II starts after December 16 maintenance. The frame period ends January 13 at 23:59 JST. | The [December 14 update](https://github.com/AzurLaneTools/AzurLaneLuaScripts/commit/69ff64d68692df4b74405ad5cc65e56d69d68b13) retained 9.3.529. [Compared with the reviewed JP revision](https://github.com/AzurLaneTools/AzurLaneLuaScripts/compare/9fdca6cbeb06c44dfc9d2c11524c654bb765f26f...69ff64d68692df4b74405ad5cc65e56d69d68b13), only a JP tooling file and a minigame file changed. |
| CN | The [December 14 preview](https://www.taptap.cn/moment/881599164415216791) announces 致我的主角 for December 16 maintenance through January 7 maintenance, with six ships and one retrofit. The [空想 shop announcement](https://www.taptap.cn/moment/880845549786369921) gives a separate January 13, 23:59 cutoff, at most two exchanges for 200 then 300 灵感. The [20:45 hotfix](https://www.taptap.cn/moment/881644068558343722) addresses Homecoming mission display and leaves reward eligibility unchanged. [Black Sun training](https://www.taptap.cn/moment/879424842892315148) ends at January 7 maintenance and frame claims continue through January 13 at 23:59. | [9.8.160](https://github.com/AzurLaneTools/AzurLaneLuaScripts/commit/a9d8f51114c4d3f3e6646de505931e993d7ba558) on December 11. |

A second check on December 15 at 09:44 Manila found the same latest EN notice, JP bulletin, CN operator preview and hotfix, and [regional extract revisions](https://github.com/AzurLaneTools/AzurLaneLuaScripts/commits/main/).

No post-maintenance service observation or updated December 16 client IDs were available for this review. Preserve the [regional distinctions](december-publishers.md) and recheck each publisher and client after maintenance. No new catalog rows, inferred drops, personal ownership or retrofit completion follow from these announcements.
