# Operation QUARTERMASTER · v0.8.20 preview

## Continuity and review boundary

[Issue #39 §5](https://github.com/Avalon1230/avalon-azurlane/issues/39) remains open. [SOLSTICE production acceptance](https://github.com/Avalon1230/avalon-azurlane/pull/45#issuecomment-7828604006) covers production `489a963f0d3e40541ae3d4ab49463fc62f2118ee`. Independent review relied on developer attestation for live browser details. This pass compared the retained [ledger](solstice-public.json) to the production Git blobs and manifest. All 102 entries and two generated files matched. All 23 entries in the local evidence checksum list matched. The unchanged local `solstice-public.zip` has SHA-256 `b6ad4cef044add0b4504c8d38a6ec823cf5ab52cb9d83ffd10d3c98bd72ea9b4`.

The recovered local handoff changed only PROJECT_STATUS and the ledger. The historical text from the first historical development heading onward matches production byte for byte. GitHub assigned new commit metadata when publishing through the connector. Each pair has the same complete tree.

| Record | Local commit | GitHub commit | Tree |
| --- | --- | --- | --- |
| Handoff, direct parent production | `7c949e3c1ef006571a323455369112cb7ab71ef0` | [ff86f44](https://github.com/Avalon1230/avalon-azurlane/commit/ff86f444963cb78b9089656c98e82b62d41716ba) | `2454340345f5a928705498ea942ef07faed86900` |
| Application and tests | `3dfae992dbeb4363799f1a26285daafc58f47a6e` | [0e01a9c](https://github.com/Avalon1230/avalon-azurlane/commit/0e01a9c3bfed1429f7d5dba59e8fc6a27659927e) | `da68ee6e57b98b7b68574957d065d0b668f08393` |

The [evidence follow-up](https://github.com/Avalon1230/avalon-azurlane/commit/fbdea2bd6507e24cd4b5706cae5a70d3f0e2f4d3) exercises refusal and acceptance of the individual progression replacement prompt. The interface pass on [draft PR #46](https://github.com/Avalon1230/avalon-azurlane/pull/46) keeps the selection heading on one line, labels unknown progress, shows Fate only for supported groups and uses readable backup values. Verify both Quality jobs at the PR head. Independent implementation QA comes next. Release finalization, merge, deployment and TACTICIAN require separate authorization.

## Reconciliation

| Measure | SOLSTICE | Preview |
| --- | ---: | ---: |
| Reviewed GroupIDs / numeric gear identities / retrofit groups | 907 / 938 / 110 | 907 / 938 / 110 |
| Common / Collaboration / PR or DR / META with the pinned roster | 704 / 87 / 47 / 69 | 704 / 87 / 47 / 69 |
| Personal development / Fate eligible | 0 / 0 | 47 / 34 |
| Personal limit-break groups | 0 | 857 |
| Storage keys / account schema / backup format | 8 / 1 / 1 | 8 / 1 / 1 |
| Static files in deployment manifest | 102 | 104 |
| Node tests | 493 | 505 |

The [identity verifier](../../scripts/build-account-identities.mjs) still requires application/source digest `71dea0541b39d760ede92534633ceb54bbfd393109288e3a794e353ffb2137ba`. Six editorial gear records have no numeric identity. The [progression audit](../../scripts/verify-quartermaster.mjs) checks SHA-256 pins against the same EN [ship model](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/9157783ef9c9ddb502f1defe398be84377f2d641/EN/model/vo/ship.lua#L411) used by MUSTER and SOLSTICE EN 9.4.85 [level](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/410061ec19cede65943ee5dc46422de6521c8830/EN/sharecfg/ship_level.lua), [standard](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/410061ec19cede65943ee5dc46422de6521c8830/EN/sharecfg/ship_data_breakout.lua) and [META](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/410061ec19cede65943ee5dc46422de6521c8830/EN/sharecfg/ship_meta_breakout.lua) tables. The three Bulins lack four forms. PR/DR eligibility and Fate stages use the existing [research manifest](../../src/research-manifest.js). No game calculations or client content changed.

## Account contract

Only `avalon.azurlane.account.v1` gains optional fields. Existing accounts load without a write. Plans, tiers, suggestion preferences, loadouts, research plans, event filters and sidebar preferences retain their keys and formats. Export remains an unencrypted format-1 account envelope. Older strict validators will protect an extended document as unsupported. Keep an export before switching versions.

- Optional `acquisition` maps GroupID to true or false. Absence means unrecorded. Ownership still depends exclusively on a ship record with a copies array. A missing record is unknown and an empty array confirms none. Acquisition edits never touch copies and ownership edits never touch history. Plans, gear and reference controls supply neither.
- Each stable copy may have level 1–125, eligible retrofit completion, oath boolean, integer affinity 0–200, completed breaks 0–3 where supported, awakening cap 100/105/110/115/120/125, PR/DR Dev 0–30 and supported Fate 0–5. Missing fields stay unknown. Positive Fate conflicts with an explicitly recorded Dev below 30. These are independent self-reports. Range checks do not establish a legally attainable combination, form, prerequisite, personal bonus or combat input.
- The filter scope is every displayed row. Filter and mode changes clear selection. Inverse modes require all 907 unique reviewed bindings and enumerate only that filtered snapshot. Checked rows are exceptions. Every other visible row receives the positive state unless protected. There is no persisted default for later groups. Existing copies survive either mode. Batch levels fill only single copies with unknown levels. Edit duplicates individually. Gear quantities replace per-variant totals after a before/after review.
- Restore validates the complete envelope and account, including duplicate JSON members, integer syntax, unique copy IDs and timestamp. Missing resolved records can be restored after review. Existing keys win even for explicit zero or false. Unresolved entries and whole groups with colliding copy IDs stay in the original file. Keep that file for a future retry. There is no destructive replacement or automatic merge of copies.
- Confirmation rechecks the catalog, exact account bytes and revision under the shared account write protocol. Each operation writes once. Storage events invalidate drafts. Other writers that ignore Web Locks and browsers without lock support retain the [MUSTER limitations](muster.md#local-storage-and-safety). Remote portraits are suppressed when filtering by personal status.

## Release QA follow-up — simultaneous account saves (R1)

At `b0349fc`, [attempt 1](https://github.com/Avalon1230/avalon-azurlane/actions/runs/50405746071/job/155519376053) timed out at 390 px and [attempt 2](https://github.com/Avalon1230/avalon-azurlane/actions/runs/50405746071/job/155521969179) at 1280 px. [Attempt 3](https://github.com/Avalon1230/avalon-azurlane/actions/runs/50405746071/job/155525051382) passed. Those logs show a missing alert but do not record writes.

A synthetic two-tab Chrome 159.0.8154.112 probe on the original app observed one double write in 180 queued races (60 per width). The first 320 px race logged the following operations for the same copy. Both editors closed and both tabs ended at level 82.

| Tab | Read inside lock | Successful write | Immediate verification | Later storage event from peer |
| --- | --- | --- | --- | --- |
| A | revision 8, level 70 | revision 9, level 81 | revision 9, level 81 | revision 9, level 82 |
| B | revision 8, level 70 | revision 9, level 82 | revision 9, level 82 | revision 9, level 81 |

The Web Lock serialized callbacks, but the next renderer could still read the old bytes. The new non-queuing writer claim covers the entire wait and commit on the existing account lock. Overlapping saves without the claim fail closed, even if the first save fails. No automatic retries or new storage keys are involved. The existing byte, revision, current-draft and read-back checks remain in force. Browsers without Web Locks and writers outside this protocol retain the limitations above.

Run `node --test tests/muster-account.test.js` for deterministic independent storage views. Run `node scripts/muster-account-smoke.mjs` for five queued races per width. In the CI artifact `codex-ship-profiles/muster-account`, inspect `report.json` and `conflict-*.png`. Each race checks one native write, the exact resulting account in both tabs, the full losing draft, the visible alert and unchanged unrelated storage.

## Verification and staged work

The 104-file unreleased fingerprint is `ab5ebb5ffc68de7f16f6ee29da8b97b94dffad6a34c4a836daef1f5483a17898`. A clean export passed `npm run check` and `npm test` with 505 passes, zero skips or failures. Existing catalog, live roster and source audits passed. The external collaboration logo host intermittently returned HTTP 429 locally. The existing portrait fallback remains available.

Run `npm run test:account-source`, `npm run test:quartermaster-browser` and `npm run test:muster-browser`. [Isolated Chrome results](quartermaster-browser.json) use synthetic records and pinned feeds, with external images disabled for the local persistence run. A fresh profile per width reopened the same origin after a full browser restart. Account bytes matched after reload and restart. An in-flight restore rejected a same-revision write from another tab. The 1280 px profile measured 593 of 929 px for the primary column. Both mobile widths stacked the flows. The gap before statistics was 17 px at all three widths. CI runs the new test in the CODEX sequence and uploads screenshots and JSON in `codex-ship-profiles/quartermaster`.

**Skill levels are staged.** The [pinned ships.json feed](sources.json) contains 2,447 skill rows across 900 ships. Their fields are color, names and description. None supplies a skill ID. The ordinary [profile](../../src/ship-profiles.js) also uses wiki icon lookups. Retrofit and augment replacements and [research changes](../../src/research-progression.js) can change those rows. Names, icon IDs and positions cannot safely identify a learned skill across forms. First reconcile client skill IDs, caps, unlock paths and replacement lineage per GroupID, then add an optional per-copy map and test replacement, missing feeds and backup round trips. Until then, skill descriptions remain reference-only. Form-specific level gates, resource costs, tactical simulation and cross-device sync remain outside this pass.
