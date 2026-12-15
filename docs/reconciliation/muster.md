# Operation MUSTER implementation evidence

December 15, 2026 · Unreleased v0.8.19 · [Authorization and A01–A07](https://github.com/Avalon1230/avalon-azurlane/issues/39#issuecomment-7688910025) · [Recovered proposal](../MUSTER_SCOPE.md) · [Before measurements](muster-review.json) · [Production verification](cartographer-public.json)

## Reconciliation

| Measure | Production | Preview |
| --- | ---: | ---: |
| Saved Campaign 40303 after an 899-row or 100-row feed followed by a full feed | Lost in both cases | Restored in both cases |
| Gouden Leeuw AA mounts at Dev 19 / 20 / 30 | 1 / 1 / 1 | 1 / 2 / 2 |
| Reviewed role definitions / matching ships | 39 / 40 | 39 / 39 |
| Ship GroupIDs / numeric gear IDs / editorial-only gear | 901 / 937 / 6 | 901 / 937 / 6 |
| Slot manifests / reviewed exceptions / affected ships | 862 / 1,545 / 53 | 862 / 1,545 / 53 |
| Recipes / firing profiles / exclusive augments | 289 / 176 / 5 | 289 / 176 / 5 |
| Event identities / regional occurrences / sources | 97 / 298 / 108 | 97 / 298 / 108 |
| Encounters / linked ships / equipment targets | 22 / 70 / 26 | 22 / 70 / 26 |
| PR/DR ships / missions / numerical Dev and Fate stages | 47 / 376 / 1,410 and 170 | 47 / 376 / 1,410 and 170 |
| Node tests | 435 | 468 |

**QA-MUSTER-01 and A01.** The [original reproduction](muster-review.md) used the same missing ship in both partial responses. [Fleet persistence](../../src/fleet-plans.js) now reads application IDs independently of catalog availability. Catalog refresh and first visits never write plans. Every field in a valid saved layout survives, including positions with an unknown ID, a duplicate or an incompatible hull. Fleet Lab distinguishes them and reserves their slots. Only explicit edits, confirmed removal or replacement, a confirmed mode reset, or applying additions can write that mode. Duplicate assignments within a plan and verified hull mismatches prevent generation. Plan export keeps the original format. No fleet importer existed. Already erased assignments cannot be inferred.

Malformed or unreadable plans keep the original storage untouched. Any recoverable layout remains available for temporary editing and export, with a warning. A stale plan requires a reload. Web Locks serialize cooperating writers, and the app checks the saved string before each write. Unavailable storage or a failed save leaves an exportable in-memory plan.

**QA-MUSTER-02.** The [progression report](muster-progression.md) covers EN, JP and CN source verification, field-level changes and the regional recheck. The only changed numerical projection is stage 4220. The combat guard, manual picks, milestone coverage, all 188 forms and 194 skill descriptions remain separate. December 16 is prospective.

**QA-MUSTER-03, A02 and A07.** Every [role](../../src/fleet-suggest.js) requires its GroupID and reviewed application ID. The Noshiro role stays with 30221. Group 30224 retains its own profile, plan and inventory identity. The four retrofit roles require at least one explicitly completed copy in confirmed mode. Planning modes identify reference forms. Neither ownership nor a profile tab, R&D timer, mission, Dev/Fate setting, gear pick or prior candidate checkmark supplies personal progression.

[Catalog generation](../../scripts/build-account-identities.mjs) checks the [feed pins](sources.json), EN [ship groups](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/9157783ef9c9ddb502f1defe398be84377f2d641/EN/sharecfg/ship_data_group.lua), both equipment tables, [109 retrofit groups](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/9157783ef9c9ddb502f1defe398be84377f2d641/EN/sharecfg/ship_data_trans.lua), the [client model](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/9157783ef9c9ddb502f1defe398be84377f2d641/EN/model/vo/ship.lua#L1802) and [configured level table](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/9157783ef9c9ddb502f1defe398be84377f2d641/EN/sharecfg/ship_level.lua). The sorted list of all application/source pairs has SHA-256 `315d753b5d2da79584c73629a510b02d2a51449ac17b72665cf248a7b05cef7e`. Names and feed order cannot claim an alias. Unreviewed, missing or ambiguous identities cannot authorize an account change. Six editorial gear records remain visible without inventory controls. The overall level ceiling of 125 validates manual input only. It cannot establish the current limit break, awakening gate or availability of any form.

**Level validation for Commander review.** The [proposal](../MUSTER_SCOPE.md) called for an applicable-form cap and withholding level entry when that cap was unknown. This preview accepts an optional self-reported integer from 1 to 125 for each identified copy, including when the form-specific cap is unknown. A value within that range can still be unattainable for the copy’s current form. The editor explains the overall check. No form, limit break, awakening, Dev, Fate or retrofit state is inferred from the value. Per-form progression validation remains deferred.

## QA-MUSTER-04 · Fleet Lab identity conflicts

The [independent review](https://github.com/Avalon1230/avalon-azurlane/pull/44#pullrequestreview-6344152123) covered `de3a1f12ea3099885c031ddae60479e762e8b0b5`. The [regression fixture](../../tests/muster-conflicts.test.js) supplies 100 valid rows plus two records for GroupID 40303 to the actual normalizer, catalog merge and ship index. Campaign starts with `lyc-40303` in Mob Fleet `vanguard-1`.

| Feed order | Reviewed head | Corrected behavior |
| --- | --- | --- |
| Prinz Eugen CA, then conflicting BB | No issue. Suggestions treated the saved ship as resolved. Quick-add selected a vanguard slot. | Identity conflict. Slot reserved and unassessed. Neither row can enter a new slot. |
| Conflicting BB, then Prinz Eugen CA | Wrong hull. Suggestions failed. Quick-add selected a main slot. | Same conflict and reservation. No hull decision until a unique row returns. |

[Fleet identity checks](../../src/domain.js) also cover repeated application IDs and GroupIDs in a supplied catalog. The picker excludes conflicts. Profile quick-add is disabled. Manual edits validate inside the plan lock. The warning identifies the fleet, slot and raw ID and explains the export behavior. The existing format-1 JSON still contains only `app`, `format`, `mode`, `exportedAt` and `plan`. Conflict flags are derived from the current catalog and never written to a plan or account.

Theoretical, checked and confirmed suggestions can fill other vacant positions. They reserve a conflicting ID without taking a name, hull, portrait, role contribution, source credit or ownership from either row. The tests also conflict Noshiro’s reviewed alias to verify exclusion from the candidate pool. Unique records restore normal resolution without a storage write. An explicit replacement, removal or reset remains possible.

The [Chrome test](../../scripts/muster-plans-smoke.mjs) inserts the conflicting BB at either end of the pinned 900-row feed. It checks both pickers in an empty Operation Siren plan, disabled quick-add, a New Jersey edit in Campaign, JSON download, all three preview and apply paths, reload, and **Retry catalog** while a preview is pending. The retry clears the preview, restores Prinz Eugen, preserves the plan and account bytes and re-enables quick-add. The report and captures for both orders are under `codex-ship-profiles/muster-plans` in CI.

## Local storage and safety

The [account module](../../src/account.js) uses only `avalon.azurlane.account.v1`. Its entire version 1 document contains a revision number, a ship dictionary keyed by GroupID and an equipment dictionary keyed by numeric source ID. Each ship has a copies array with unique stable local IDs, optional integer level and optional boolean retrofit completion for eligible groups. A missing record means unknown. An empty array or zero quantity confirms none. Reported gear totals are nonnegative safe integers including equipped copies. Input must be decimal digits. Totals do not count free items, infer enhancements or spend inventory. Plans, cosmetics, materials and augments are excluded. The seven previous keys retain their formats and values through account edits and backup.

**A03.** The [editor](../../src/account-editor.js) retains the draft outside the page rendering cycle. It validates the full proposed document, compares both bytes and revision under an exclusive account Web Lock, rechecks the identity, writes once and verifies the result. Storage events invalidate other drafts and previews, including removals and clears. No automatic merge or overwrite occurs on a detected conflict. Cancel and reopen to review current data. Unknown schemas, malformed documents and blocked reads disable edits. A quota failure preserves the previously saved data and keeps the draft open.

Confirmed Apply holds a shared account lock while checking the scenario, mode, exact plan, resolved roster, revision and account content again. Candidate filtering lasts only for the session. Duplicate copies never relax fleet uniqueness. Empty confirmed pools stay empty. Locked ships remain visible with ownership warnings. Share links and existing exports exclude account data.

**Limitations.** Web Locks require browser support and a secure context. Without them, storage-event and readback checks still detect stale values but cannot make simultaneous writes atomic. Other software writing directly to storage can bypass the lock. Browser data belongs to one origin and may be cleared. This feature supplies no login, automatic sync, optimizer or allocation system.

**A04–A05.** Account Intelligence lists copies, personal levels, equipment totals and unresolved IDs. Totals include unresolved records. A standalone private JSON download contains `app`, `kind: account`, `format: 1`, `exportedAt` and the complete saved account. This file is unencrypted. Import and restore are deferred. Inventory-filtered tiles use local labels to avoid loading remote artwork for a personal subset. Normal catalogs and profile galleries retain their artwork.

**A06.** The full [project history](../PROJECT_STATUS.md) follows the new active entry. The local review commit `cc486af4f830734acc172518d35402ac1a8c41dc` and its GitHub copy `972a1c4b20fcbb4408f56506040437181dad0947` have identical tree `cd66dded7c5909875ca7f1185b9264b9d977ca2d` and the same verified production parent.

## Verification and handoff

- Local `npm run check`, `npm test`, preview consistency, build comparison and isolated release rehearsal passed. All 468 tests passed, up from 462 at the reviewed head. No failures, skips or cancellations. The 98-file preview fingerprint is `985b9ce4a0c561786eaa092f6aafa138d0f23563003744a023758367247d7306`.
- Event catalog, reconciliation, current roster, CODEX, combat, FORGE, encounter, research, portrait, CHRONICLE, Black Friday and account identity source checks passed. Run `npm run test:account-source` to verify the generated ID lists. The [quality workflow](../../.github/workflows/quality.yml) also reaches it from `test:combat-source`.
- Run `npm run test:muster-browser` with Chrome and Playwright 1.56.1 at 320, 390 and 1280 px. [Plan tests](../../scripts/muster-plans-smoke.mjs) cover all eight modes and each OpSi fleet. [Account](../../scripts/muster-account-smoke.mjs) and [suggestion](../../scripts/muster-suggestions-smoke.mjs) checks include keyboard controls, resets, two competing tabs, conflicts, malformed records, blocked storage, missing rows, recovery, standalone backup and legacy-key comparisons. Synthetic data and isolated browser contexts only.
- The CI artifact `codex-ship-profiles` includes `muster-plans`, `muster-account` and `muster-suggestions` reports and screenshots. See `research-ui-screenshots` for Dev 20 and `release-state-rehearsal` for preview checks. Existing viewport tests cover seven widths from 360 to 1640 px. The local logo host returned HTTP 429 for SSSS and NieR:Automata. Those logos remain unverified locally and use the existing portrait fallback.
- [Draft PR #44](https://github.com/Avalon1230/avalon-azurlane/pull/44) tracks the corrected head and CI results. Stop for independent implementation QA. This preview does not authorize finalization, merge or deployment. Keep Issue #39 open.
