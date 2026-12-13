# CODEX source ledger and review procedure

The [report](REPORT.md) compares OVERWATCH and the current implementation against the same CODEX source inventory. The [FORGE evidence ledger](forge.md) documents the December equipment and loadout additions. [report.json](report.json) gives exact IDs for each discrepancy. A missing entry identifies a gap in the named catalog or mapping. It does not imply that a ship, outfit or acquisition route is absent from the game.

## December 14 CARTOGRAPHER review

The [encounter review](cartographer.md) documents 22 named scenarios and the Virtual Tower SP4 evidence. [Client file hashes and wiki revisions](encounter-sources.json) support offline regeneration. The [regional notice check](december-publishers.md) keeps the December 16 schedules and preview information separate. [FORGE public verification](forge-public.json) records the live baseline before this branch.

## December 12 FORGE review

The comparison columns retain the same 900 Lycoris GroupIDs. The reviewed roster adds Le Terrible META (970115) from [EN client 9.4.82](forge.md#le-terrible-meta). This gives 861 exact five-slot matches on the original list and 862 across 901 reviewed ships. The report measures these sources only. It cannot certify that the entire live game is represented.

`--check-current` compares the live feed with the original IDs and accepts a later matching 970115 row once. A duplicate, conflicting identity or unexpected change fails the check. It also verifies that the merged catalog retains the client addition while the feed lags. `npm run test:forge-source` compares the exact slot arrays with the client and replays the [mount eligibility audit](forge.md#equipment-eligibility).

## Evidence reviewed on December 2, 2026

| Domain | Source and revision | Use and limits |
| --- | --- | --- |
| Ship list and detailed profiles | [Lycoris, Nov 29 commit](https://github.com/iujab/Lycoris-AzurAPI/tree/beecee226a85402a97ec791a5e045894b661a6e6/data) | Global fan catalog, English record names. The list supplies the roster denominator. The detail GroupID must match its dictionary key and have an English name to count as a profile. Checked field presence, hull, rarity and faction. R&D progress, current acquisition by region, combat performance and complete skill semantics need separate evidence. |
| Four priority ships | [EN client tables](https://github.com/AzurLaneTools/AzurLaneLuaScripts/tree/1281be75769565d9463125c03cc007a69c189606/EN), [EN Nov 24 maintenance notice](https://azurlane.yo-star.com/news/2026/11/23/maintenance-notice-11-24-12-a-m-utc-7-2/), [per-record evidence](../../data/live-content/december-2026.json) | Pinned collection and GroupIDs, hulls, rarity, slot mechanics, default and alternate skin IDs. The regional notice controls EN availability. These sources do not establish a JP/CN release date. |
| Community wiki | Koumakan [Molotov](https://azurlane.koumakan.jp/w/index.php?oldid=308963), [Sinop](https://azurlane.koumakan.jp/w/index.php?oldid=308962), [Imperatritsa Mariya](https://azurlane.koumakan.jp/w/index.php?oldid=308961), [Kersaint META](https://azurlane.koumakan.jp/w/index.php?oldid=308960) | Bounded MediaWiki requests, matched by GroupID. These four revisions date to Nov 27 UTC. Three gallery revisions (308949, 308950, 308951) date to Nov 26. The Kersaint META gallery query did not provide a revision. See the per-ship provenance for file sources and edition dates. No bulk wiki crawling. |
| Asset ownership and variants | [Fernando skin metadata and asset tree, Nov 25](https://github.com/Fernando2603/AzurLane/tree/b2bad4ad4e1ff9e7bafa227812d0cfba3c2ef18c), [thumbnail tree](https://github.com/iujab/azurlane-images/tree/89a2b27728e1ad3a63deb48aa7c6f3a3b5ac9aed/thumbnails) | Match GroupID/skin ID, linked painting, no-background variant, shipyard portrait and thumbnail to the respective complete tree. The recursive GitHub API listing for the painting tree returned HTTP 500. A filtered Git fetch of the same pin supplied the complete file listing. The four new GroupIDs lack Lycoris thumbnails in this tree. Unlisted paths in a complete tree are broken at that pin. A file-tree match alone cannot certify a current image response or its visual content. |
| Equipment and augments | [Nov 25 Fernando equipment](https://github.com/Fernando2603/AzurLane/blob/b2bad4ad4e1ff9e7bafa227812d0cfba3c2ef18c/equipment.json), [dated drop data](https://github.com/Linuxxy0/AzurLaneData-2026-5-2-16-08-11/blob/3deb898433a03ed3d7d7ff877f0d1a9b505dfd44/data/equip_drops.json), [augment manifest](../../src/augment-manifest.js) | Compare equipment IDs, type/eligibility fields, enhancement rows and registered icons. Count dated drop/craft evidence separately. The May 2 snapshot is stale for current regional acquisition. The augment denominator is the application's ID-based catalog plus explicitly separate name-only announcements. It is not a census of current client augments. |
| Regional events and War Archives | [Versioned catalog with per-record sources](../../data/events/catalog.json), [Events procedure](../EVENTS.md) | Count stable event/occurrence IDs, regional permanent releases, optional synopsis, event banner, content, content thumbnails and stages. Linked regional source records carry individual dates/revisions. Withhold the conflicting Virtual Tower archive map drops. Do not translate original/rerun rewards into a present War Archives acquisition claim. |

**Conflicts and unavailable sources.** Lycoris records the two 2.5 Dimensional Seduction ships (1180001/1180002) as Universal. AVALON uses their reviewed collaboration identity. The report retains the discrepancy for review. The [OVERWATCH browser run](https://github.com/Avalon1230/avalon-azurlane/actions/runs/46448879545) observed four HTTP 429 responses for collaboration logos. These responses leave image availability unverified. Wiki CDN or other URLs outside the audited Git trees are likewise unverified by the offline asset check; per-ship source checks or browser results can supply additional evidence. Unknown, refused and rate-limited responses must never become evidence of a missing game asset.

**Reuse.** The Lycoris project identifies its repository license as GPL-3.0. Fernando's source data has no affirmative reuse grant recorded here. This inventory retains IDs, basic factual comparisons, field presence and file-list evidence. No external binaries, descriptions, client scripts, raw databases or complete wiki articles are distributed. For adapted wiki material credit the Koumakan contributors under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Original artwork belongs to the respective rights holders. See [third-party notices](../../THIRD_PARTY_NOTICES.md).

## Skin ownership and sharing

The December 4 review compares three different relationships. Fernando’s pinned `skin_list.json` supplies the originating ship GroupID. The application separately records which galleries display each skin. The EN client supplies the recipient’s `share_group_id`, the exact skin’s `ship_group` and its `skin_type`. The extraction uses the client’s first collection index for each GroupID and preserves the direction from recipient to origin. Matching names, image URLs or GroupID prefixes do not establish sharing. [Group table](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/1281be75769565d9463125c03cc007a69c189606/EN/sharecfg/ship_data_group.lua) · [Skin table](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/1281be75769565d9463125c03cc007a69c189606/EN/sharecfgdata/ship_skin_template.lua) · [Pinned file checksums](sources.json).

The EN client’s `GetShareSkinsByGroupId` excludes default, retrofit and old/base variants. For the reviewed types the report distinguishes common outfits (0), oath outfits (1), ownership-gated outfits (4), and time-limited outfits (5). It counts a permitted shared link only when the client and source catalog agree on the originating GroupID, the recipient lists that origin, and the skin belongs to a reviewed eligible type. The separate equip check considers intimacy, oath, ownership or time, as applicable. The report has no player inventory and does not assess those conditions. The EN publisher specifically confirms that Bismarck’s *Unpacked Surprise* (skin 405013, GroupID 40501) is shared with Bismarck Zwei (40505). [EN client sharing and equip rules](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/1281be75769565d9463125c03cc007a69c189606/EN/model/vo/shipskin.lua) · [EN maintenance notice, December 17, 2025](https://azurlane.yo-star.com/news/2025/12/17/maintenance-notice-12-18-12-a-m-utc-7/).

The report enumerates each cross-gallery permission as recipient, skin, origin and condition. If an owner is missing or ambiguous, the tables disagree, the group pair is absent, or a skin class falls outside the reviewed rules, the exact link enters the ownership queue. A genuine duplicate is a repeated identical GroupID/skin ID inside one input collection. An overlap across independent enrichment layers is expected. Presence of a linked painting, verification of a shared relationship and successful delivery of the asset are separate checks. These results apply to the pinned EN client and the application catalog.

## Reproduce and review

Run these commands from the repository root. `--check` uses the checked-in projection and application code, with no network, credentials or browser storage access.

```sh
node scripts/reconcile-catalog.mjs --check
node scripts/reconcile-catalog.mjs --check-current
node --test tests/reconciliation.test.js
```

`--check-current` reads only the runtime ship list. It exits unsuccessfully on an unreachable source, invalid or repeated IDs, an added or removed GroupID, or changed hull/rarity. The error distinguishes a failed fetch from a measured discrepancy. To inspect a saved response, use `--check-feed path/to/ship-list.json`. Identical names are allowed. A fixed inventory cannot detect later upstream changes without a fresh response.

To verify the source projection byte for byte, use a scratch directory:

```sh
node scripts/reconciliation-inputs.mjs .audit/codex-inputs .audit/inventory.json --fetch
git diff --no-index docs/reconciliation/inventory.json .audit/inventory.json
```

Omit `--fetch` to replay the cached sources offline. The helper checks pinned JSON content digests and Git tree IDs before generating the inventory. For a different source date, explicitly review the new pins and field-level deltas before replacing the checked-in inventory. [Immutable pins, SHA-256 digests and review date](sources.json).

The OVERWATCH comparison can be independently rebuilt from its clean production checkout:

```sh
git worktree add --detach .audit/codex-baseline 9b736b87e2f3aec32cde9b3c3a27689b2c402e64
node scripts/reconcile-catalog.mjs --baseline .audit/codex-baseline
node scripts/reconcile-catalog.mjs --write
node scripts/reconcile-catalog.mjs --check
```

`--write` updates only the two report files. The offline gate rejects newly unmatched GroupIDs even if aggregate coverage improves. Keep the same denominator for before/after comparisons. A new data batch requires reviewed source pins, exact IDs, attribution, source conflict decisions, tests and independent PR review. Neither a refreshed report nor a passing check publishes a correction.
