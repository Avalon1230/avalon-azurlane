# SOLSTICE · December 16 regional synchronization

**v0.8.19.1 preview, verified locally December 18, 2026 (Manila).** [Commander scope](https://github.com/Avalon1230/avalon-azurlane/issues/39#issuecomment-7779505557) and [independent assessment](https://github.com/Avalon1230/avalon-azurlane/issues/39#issuecomment-7779428546) cover an implementation PR only. Production stays at `0bd443850a075b15da34f8e894bdffc2c7a00eb8`. The branch descends from the documentation-only checkpoint `cdf73ee65beebffae292b47a8279467ca3c918dd`. The current MUSTER release section and the complete earlier history remain byte-identical to that checkpoint. [MUSTER public evidence](muster-public.json)

The recovered 34-file review package passed its checksums. The ZIP SHA-256 is `78b583d40560d4a61fc2a0ab6da9e49a527b138d189fd239d4b606bec075964a`. Its 63 client inputs were replayed against the [pin and skin ledger](solstice-sources.json). No player data or image binaries are included. The client extracts establish IDs and record fields. The activity schedule extracts contain decompilation errors, so the publisher notices govern the windows.

## Regional clocks

All opening observations refer to December 16, 2026, in server time. They bound the reopening from above. Closing dates are in January 2027. The Bridge can also display a converted time in the viewer’s selected zone.

| Region and publisher | Client | Open by | Stages, construction and clue hunt close | Exchange, cumulative reward and frame claims close |
| --- | --- | --- | --- | --- |
| [EN](https://azurlane.yo-star.com/news/2026/12/15/maintenance-notice-12-16-12-a-m-utc-7-2/) | [9.4.85](https://github.com/AzurLaneTools/AzurLaneLuaScripts/commit/410061ec19cede65943ee5dc46422de6521c8830) | 08:06:29 UTC−7 | Jan 6, 23:59 | Jan 13, 23:59 |
| [JP](https://azurlane.jp/news/777) | [9.3.531](https://github.com/AzurLaneTools/AzurLaneLuaScripts/commit/3e5505a273cc796f152f6f683494e2530d1822ce) | 19:57:30 JST | Jan 7 maintenance | Jan 13, 23:59 |
| [CN](https://www.taptap.cn/moment/881961665409581477) | [9.8.166](https://github.com/AzurLaneTools/AzurLaneLuaScripts/commit/1d065fb21438875dce4cb90b8c382f70ab6611db) | 16:01:03 UTC+8 | Jan 7 maintenance | Jan 13, 23:59 |

The [event catalog](../../data/events/catalog.json) keeps service observations, official notices, regional side activities, limited outfit windows and client citations attached to the relevant run. The EN and JP service confirmations use dated transcripts. Maintenance on January 7 has no confirmed clock time. Black Sun Phase II separates the stage cutoff and CN training cutoff from frame claims. Frame record 42 requires 2,800 points. Five missions award 300 each for ten boss-fleet victories with the specified fully limit-broken ship surviving. Five other missions reward acquisition or full limit break. The catalog lists each ship, qualifying stage pair and award. [Frame source](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/410061ec19cede65943ee5dc46422de6521c8830/EN/sharecfg/activity_event_avatarframe.lua#L4451)

## Identity and acquisition

| GroupID | Ship | Confirmed route |
| --- | --- | --- |
| 80504 | Normandie | Limited construction at 1.2%. One extra copy at each 200 attempts, up to four. |
| 80110 | Le Fantasque | First 200 vouchers recruit the guest permanently. The second copy costs 300. Guest status creates no ownership record. |
| 80205 | Georges Leygues | Limited rate-up. JP and CN specify 2%. |
| 970511 | Clemenceau META | Limited construction and one 8,000-point exchange. JP and CN specify 0.5% construction and an event-map route. Exact drop locations and rates remain unverified. |
| 90115 | Cassard | Limited rate-up. JP and CN specify 2.5%. |
| 90116 | Chevalier Paul | Cumulative rewards at 10,000, 20,000, 40,000 and 60,000 points. |

[Shop rows 4501–4506](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/410061ec19cede65943ee5dc46422de6521c8830/EN/sharecfg/activity_shop_template.lua#L50574) and [track 51217](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/410061ec19cede65943ee5dc46422de6521c8830/EN/sharecfg/activity_event_pt.lua#L45706) agree in all three clients. EN’s notice omits the other three percentages. The [15 chapter records on six maps](solstice-encounters.md) have 45 regional Fleet Lab links. Two EXTRA variants share a label and keep separate IDs. No specific stage is presented as a ship drop.

- The [ship records](../../data/live-content/solstice-december-2026.json) include all six original identities and the existing St. Louis 10213. Saint Louis stays 89901 and regular Clemenceau stays 90502. The four unlinked stat forms 900570, 900571, 900816 and 900817 stay outside the roster.
- St. Louis retains her original planner slots. Retrofit reference statistics, twelve nodes and the separately unlocked skill leave each personal copy’s completion status unchanged.
- Guardian’s Heart is one auxiliary, 91420. The 13 following IDs are enhancement steps. The clue reward and Le Fantasque skill condition are separate from cosmetic gear boxes. No new Gear Lab recipe or augment was inferred.
- The [9.4.85 asset snapshot](https://github.com/Fernando2603/AzurLane/tree/a8183a4aaeb8c4f0dc86b689dc31b3b0caf1b17e) appeared after intake. Six shipyard portraits, 16 paintings, five background-free alternatives and one equipment icon matched their SHA-256 entries. The 16 appearances comprise six originals, one retrofit and nine variants. Six non-collection records (900566–900571) stay outside all galleries. 801101 and 801102 are two appearances of one offer. Yorktown II 107104 has a CN-specific gift-box route. EN and JP availability is unconfirmed.
- The [account generator](../../scripts/build-account-identities.mjs) checks the entire previous application-to-source mapping digest separately from the seven additions. 907 ship groups, 938 equipment IDs and 110 retrofit groups now resolve. The six existing editorial equipment aliases without verified numeric bindings remain unbound. [Coverage report](REPORT.md)

## Developer verification

The baseline passed 468/468 tests. The preview passed 493/493 with no failures, skips or cancellations. A clean Git archive passed `npm run check` and `npm test`. The [browser evidence](solstice-browser.json) covers Chrome at 320, 390 and 1280 px. The PR workflow stores additional reports and captures in the `codex-ship-profiles` artifact.

| Check | Reproduction |
| --- | --- |
| Deltas, galleries, equipment, frame and profile checks | `npm run test:solstice-source` and `node scripts/verify-solstice-ships.mjs --wiki --icons` |
| Current and pinned catalogs | `node scripts/audit-event-catalog.mjs`, `node scripts/reconcile-catalog.mjs --check`, `node scripts/reconcile-catalog.mjs --check-current` |
| Pinned account and encounters | `npm run test:account-source` and `npm run test:encounter-source` |
| Regional screens, galleries and storage | `npm run test:solstice-browser` with Chrome and Playwright 1.56.1. Add `--live-art` to the standalone event smoke for the publisher banner. |
| Fleet and account safeguards | `npm run test:muster-browser` and `npm run test:encounter-browser` |
| Generated files and preview state | `node scripts/build-release.mjs --check`, `node scripts/verify-release-consistency.mjs`, `npm run test:release-state` |

The release validator previously accepted only three components and compared a fourth against an undefined value. The [product version helper](../../scripts/product-version.mjs) accepts exactly three or four canonical numbers, compares a missing revision as zero and checks full document tokens. The live-loadout probe and changelog ordering tests use the same grammar. The private package keeps the exact product version. npm 10.9.4 ran scripts and the CI Playwright install with this string. It is outside npm SemVer. The preview remains barred from release preflight. The rehearsal uses a temporary copy and a synthetic fixture.

All 102 files served locally matched the deployment manifest. The preview fingerprint is `0206014a1758870048e097c85d42f871c73a088494e9a3db29479e6b1db3c59d`. SHA-256 of [deployment.json](../../data/deployment.json) is `f6c89979590a044270c5e88d4254056c641688087d199a87e3adca354a2059e7`. SHA-256 of [release-data.js](../../src/release-data.js) is `aef5bcc6e0075b2959419b27c61031d7932bb80f18dda06b6eb045d521da5d0c`.

## Separate MUSTER comparison observation

In a fresh synthetic profile, select `fer-33120` for Prinz Eugen 40303, General slot 0. Reload the Bridge and reopen that slot with [wiki revision 298788](https://azurlane.koumakan.jp/w/index.php?oldid=298788) slot fields (one mount, 125% maximum). The comparison reports “The slot data disagrees with our mechanics snapshot, or its efficiency is missing. We cannot calculate a reliable comparison.” The same choice with the optional wiki fields absent produces a comparison. The [paired browser reproduction](../../scripts/solstice-persistence-smoke.mjs) checks that the saved choice and unrelated `99901` loadout survive unchanged. This isolates a display condition without establishing the underlying accuracy issue. Combat logic is unchanged.

The eight local contracts remain account, plans, loadouts, suggestions, tier boards, research, event filters and Bridge sidebar. New catalog records begin unrecorded. Browser tests use disposable contexts, synthetic copies and quantities only. No migration or automatic progress is applied. Independent QA and release management remain with regular ChatGPT. Commander AVALON retains release authority.
