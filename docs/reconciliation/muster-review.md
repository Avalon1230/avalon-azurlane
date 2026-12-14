# MUSTER evidence and release risks

14 December 2026, Asia/Manila · [Production source](https://github.com/Avalon1230/avalon-azurlane/tree/f2506bab4c2aa8385e6da0a481c6578ff7e372fd) · [Measurement record](muster-review.json) · [Proposed scope](../MUSTER_SCOPE.md)

The [production checks](cartographer-public.json) used the real site and new browser profiles. The failure cases below used a local copy of the same tree, controlled feeds and synthetic storage. No test inspected a personal profile. None of the findings below has been patched.

## P0 · A partial roster can erase a fleet assignment

The live loadout test passed. A separate local experiment identified a different failure in `avalon.azurlane.plans.v1`. The first step in each row used all 900 pinned Lycoris rows. Each transition loaded the application again in the same disposable browser context. No fleet edit was made.

| Second load | Saved Campaign mob, vanguard 1 | After restoring the full feed |
| --- | --- | --- |
| Ship feed request aborted | `lyc-40303` | `lyc-40303` |
| Valid feed missing only GroupID 40303 | `null` | `null` |
| First 100 valid rows excluding 40303 | `null` | `null` |

**Reproduction.** Serve the production checkout with [serve-test-site.mjs](../../scripts/serve-test-site.mjs). Use the pinned [ship-list and equipment JSON](sources.json) after checking both SHA-256 digests. In a fresh profile seed `createWorkspace('campaign')` with `mob['vanguard-1']='lyc-40303'` and `mob['main-1']='musashi'`. Seed General slot 0 with `fer-33120` for 40303 and `fer-24140` for 99901. Fulfil the equipment feed in every step, use the ship responses above and block other external requests. Open Fleet Lab, wait for sync and inspect raw storage after each load. Musashi and both loadouts survived every case. No page errors occurred.

**Cause.** [normalizeShips](../../src/remote.js#L52) accepts 100 or more valid rows. [normalizeWorkspace](../../src/domain.js#L59) excludes unresolved assignments from its usable view. On a successful feed, [syncData](../../src/app.js#L1242) clears the pending raw plans and writes that view to storage. Total feed failure retains the raw plans. A missing row alone cannot establish that a player removed a ship.

**Proposed acceptance.** Preserve unresolved raw slots through failed, partial and subsequent full loads. Present them as unavailable and reserve their positions. Do not persist a filtered view on refresh. Persist explicit edits to the affected slots only, including clear, replace, deliberate mode reset and accepted suggestion additions. Confirm an edit to another slot cannot erase the unresolved assignment. Test recovery, explicit removal without resurrection, duplicate conflicts, stale previews and all eight modes. Do not invent a repair for an already erased ID.

## P0 · Gouden Leeuw’s third mount count is stale

The shipped [progression data](../../src/research-progression-data.js) reproduces its [November pin](https://github.com/AzurLaneTools/AzurLaneLuaScripts/tree/3fb6befa2f969bd879de2341cdf41a571852a95f). The current extract differs. GroupID **119901**, Dev 20, stage **4220** points to form 1199013. The old `effect_base` is empty. Each of the three newer client tables sets it to `[2,1,2]` — [EN](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/9157783ef9c9ddb502f1defe398be84377f2d641/EN/sharecfg/ship_strengthen_blueprint.lua#L41154), [JP](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/9fdca6cbeb06c44dfc9d2c11524c654bb765f26f/JP/sharecfg/ship_strengthen_blueprint.lua#L41156) and [CN](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/a9d8f51114c4d3f3e6646de505931e993d7ba558/CN/sharecfg/ship_strengthen_blueprint.lua#L41154).

[researchProgression](../../src/research-progression.js#L19) carries forward the Dev 5 override `[2,1,1]`. With the shipped data, slot 3 still shows one AA mount at Dev 20 and Dev 30. Changing only stage 4220 in memory produced two at both checkpoints and left Dev 19 at one. The [existing milestone](../../src/research-manifest.js) and [community wiki revision 308545](https://azurlane.koumakan.jp/w/index.php?oldid=308545) both describe an AA mount increase. This is a reference display discrepancy, not a change to the number of equipment copies owned.

**Method and limits.** Compared the ten progression source hashes with the newer EN pin. Six files differed. Reused the field selection in [verify-research-progression.mjs](../../scripts/verify-research-progression.mjs) and [buildProgressionRecords](../../scripts/research-progression-data.mjs) in memory. Among 47 generated ship records only 119901 differed, in the Dev 20 field above. All 194 projected skill descriptions matched. JP and CN checks covered the blueprint-to-stage link and the indicated field. This comparison does not validate every formula, skill effect or mission.

**Proposed acceptance.** Refresh and verify the relevant source pins and generated projection through the existing pipeline. Review the other changed source files before adopting a new shared pin. Lock the Dev 19 → 20 transition, 21–30 carry-forward and comparison deltas in tests. Verify the profile UI, preserve manual picks and keep unsupported combat configurations gated. Avoid a ship-name exception in the renderer.

## Identity checks

The [CARTOGRAPHER regional pins](encounter-sources.json) matched the latest EN, JP and CN update commits found in the community client extract at review time. They predate December 16. The underlying publisher service and this extracted repository can update at different times.

| Check on the pinned data | Observation | Consequence |
| --- | --- | --- |
| Ship list plus reviewed addition | 900 + Le Terrible META = 901 distinct GroupIDs. All 901 occur in the [EN group table](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/9157783ef9c9ddb502f1defe398be84377f2d641/EN/sharecfg/ship_data_group.lua). | Never conflate a GroupID, collection code, form, skin or local app ID. The [EN synchronization record](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/9157783ef9c9ddb502f1defe398be84377f2d641/EN/sharecfg/ship_strengthen_meta.lua) still records 5,000 for 970115. It establishes no personal entitlement. |
| Equipment with the reviewed feed | 943 merged rows. The 937 source IDs occur in both EN [statistics](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/9157783ef9c9ddb502f1defe398be84377f2d641/EN/sharecfgdata/equip_data_statistics.lua) and [templates](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/9157783ef9c9ddb502f1defe398be84377f2d641/EN/sharecfgdata/equip_data_template.lua). Five retain editorial app IDs. Six other rows have no source ID. | Keep six editorial-only rows visible but unresolved. Table key presence alone does not prove current availability, level, quantity or eligibility. |
| Suggested ships | 39 [curated role entries](../../src/fleet-suggest.js#L18) yield 40 matches. Name normalization strips μ. [Noshiro](https://azurlane.koumakan.jp/w/index.php?oldid=291074) is 30221, [Noshiro µ](https://azurlane.koumakan.jp/w/index.php?oldid=260468) is 30224. | Resolve the reviewed role to an exact GroupID before exposing it as an owned candidate. Keep both inventory rows and any saved picks. Require separate review for the variant’s roles. |

Two bounded community wiki API reads checked the three indicated revisions and resolved the µ redirect. The records above paraphrase the facts and link to the attributed pages. No wiki images, full articles or third-party catalog copies are included.

## Regional intake through December 14

All dates below use the relevant server clock. Compare with the [regional ledger](december-publishers.md) and [published occurrences](../../data/events/catalog.json). The review leaves the 97 identities, 298 occurrences and 108 sources unchanged.

| Region | Verified boundary | Pending evidence |
| --- | --- | --- |
| EN | [December 10 notice](https://azurlane.yo-star.com/news/2026/12/09/maintenance-notice-12-10-12-a-m-utc-7-2/) dates Black Sun Phase II to December 16 and closes the frame event January 13 at 23:59 UTC−7. Prelude and the bonus of up to 30 Admiral Nakhimov blueprints end January 6 at 23:59. Le Terrible META ends March 10 at 23:59. | The [publisher index](https://azurlane.yo-star.com/news/) still led with the December 10 maintenance notice. A social mirror returned HTTP 429. No complete December 16 EN bulletin or service confirmation was verified. No exact start hour or cross-region shop terms inferred. |
| JP | [Bulletin 776](https://azurlane.jp/news/776) ties Phase II to December 16 maintenance. The frame ends January 13 at 23:59 JST. Prelude and the blueprint bonus end at January 7 maintenance. This bulletin leaves the Showdown end open. | The [official broadcast](https://www.youtube.com/watch?v=eBoVe315dRA) and [publisher post](https://x.com/azurlane_staff/status/2131402463777554598) point to 私の主人公へ after December 16 maintenance. The [dated transcript](https://www.teapawt.org/azurlane_staff/status/2131402463777554598) is advance evidence. [Le Fantasque](https://www.teapawt.org/azurlane_staff/status/2131358082542309747) was introduced as an event reward and [Normandie](https://www.teapawt.org/azurlane_staff/status/2131365889442508976) for limited construction. Keep their records provisional. |
| CN | [Operator schedule](https://www.taptap.cn/moment/879424842892315148) gives December 16 maintenance through January 7 maintenance for training, separate from the January 13, 23:59 UTC+8 frame claim. The blueprint bonus is separate from catch-up. Showdown ends at March 11 maintenance. | [空想](https://www.taptap.cn/moment/880845549786369921) is announced for a CN shop exchange after December 16 maintenance through January 13, 23:59. Two copies at most, for 200 then 300 灵感. SP clears can supply currency. No ship drop inferred. [Normandie](https://www.taptap.cn/moment/880514625005683538), [Clemenceau META](https://www.taptap.cn/moment/880514320574711056), [St. Louis retrofit](https://www.taptap.cn/moment/880512324580936332) and [other operator previews](https://www.taptap.cn/app/31597/topic?page=2&type=official) remain announcements. |

**Follow-up.** The active CN announcement also lists limited packs through December 17 and a conditional Homecoming voucher exchange when all options are owned. The catalog tracks the sale and voucher deadline, without all of those terms. Queue those details for a separate source review. Keep appearance items separate from functional gear. Preserve the named region, original run, rerun and archive distinctions, including Virtual Tower SP4’s possible drop versus the separate 60-clear claim. Keep the wiki B3/D3 conflict and unknown nodes and rates visible.

Before admitting new December 16 content, verify each region’s full notice, post-maintenance service and refreshed client identifiers. Record revision, time precision and acquisition restrictions separately. Recheck aliases against the existing catalog before linking any ship, equipment or retrofit. Scheduled content cannot prefill an account.
