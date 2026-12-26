# Collection planning review, 26 December 2026

Branch codex/completion builds on released main 247aa3e66485aeccecdcf4f826586e20f8cba5c3. The production Chrome footer showed v0.9.0. Both generated artifacts and 113 files matched the public deployment, fingerprint 2d682b29952f1b90cfb908f9a0e6b172ca95b8325a401e9b80b2d82c0a0637bd. The prior preparation record alone is insufficient authority for a new release.

## Review paths

- Record Laffey in My Dock. Open Augments, filter to Dock exclusives, search Laffey and follow the owner link. The 215 older exclusive entries now resolve through unique collection numbers in the slot manifest. No fuzzy matching or new item IDs. The [inventory](REPORT.md) still distinguishes 246 identified modules from five announcements.
- Record equipment 28040 and open Gear Lab target 4260. The remaining two steps cost 4,500 coins per craft. From 4240 the last step costs 4,000. Quantities include equipped copies. The planner consumes nothing and makes no promise that materials are available.
- Check a Fleet Lab main slot, load the next 100 ships by keyboard and filter to owned or unused ships. Highest recorded level is descriptive. A formation still references a group, never an individual copy.
- Compare a filtered ship or equipment shortlist with personal favorites. The existing 15 ship and eight gear assessments retain their original grades. Unrecorded inventory is not proof of absence. The previously withheld Carrier-Based Ta 152 C-1/R14 now matches variant 49080 by exact title in both the hashed equipment.json and the EN client rules at 410061ec19cede65943ee5dc46422de6521c8830 (src/tactician-gear-data.js).
- Updates opens tools directly. The full release history stays in CHANGELOG.md. Keep the latest public summary in src/changelog.js aligned with the build. Test both preview and finalized states using the isolated release rehearsal.

## Evidence and limits

Read the [wiki](https://azurlane.koumakan.jp/wiki/Azur_Lane_Wiki) section index via MediaWiki on December 26 UTC. The landing revision was 304115. A Fleet title yielded no usable sections. The following are coverage comparisons, not independent verification of every article or permission to reproduce text. No article bodies or images were imported.

| Wiki revisions | Application coverage and gaps |
| --- | --- |
| Equipment 310850, Gear Lab 310897, Augmentation 307743 | Account-aware starting variants and exact owner links use [FORGE](forge.md) and the pinned slot manifest. Material drops, 74 unresolved acquisition routes and slash behavior remain partial. |
| List of Ships 304256, Research 275647, Fleet Technology 305854 | 907 identities and 868 exact slot manifests. Personal Dev and Fate remain distinct from fleet technology bonuses. Academy projects and faction-wide bonuses lack complete models. |
| Combat 310585, Operation Siren 309099 | 67 encounter dossiers. The EN 3-4 firing model cannot predict a full clear. No new submarine, detection, strategic search or monthly shop simulation. |
| Events 309469, War Archives 309010 | 112 identities across 336 occurrences. Six have stage records. Archive conflicts and unavailable drops remain withheld. See [discrepancies](REPORT.md). |

Run node scripts/check-wiki-topics.mjs for a single metadata request covering the ten topic links. Exit 0 means matching revisions, 1 requests review and 2 means unavailable evidence. All ten matched on this pass. Investigate changes against publisher and client records before changing src/wiki-topics.js. Run the existing reconcile-catalog checks separately. Do not make offline CI depend on wiki availability.

The [EN index](https://azurlane.yo-star.com/news/) and [JP feed](https://www.azurlane.jp/api/news/new) still led with the December 24 notice and JP 780 respectively. The newer [CN post](https://www.taptap.cn/moment/885577969047702746) was wallpaper. No schedule correction surfaced relative to the [regional review](tactician-content.md). No exact opening inferred.

## Verification

Node 24 with node --run in place of unavailable npm. Local check, unit suite, release-state rehearsal, viewport and FORGE browser suites, event audit, pinned ship validation and both reconciliation checks. Chrome fixtures with external feeds blocked exercised Fleet Lab at 320 and 1280, Tier Boards at 375 and 1440, gear at 390 and 1440. These checks do not certify remote images. The PR records the candidate SHA and hosted Node 22 results. Independent review and explicit authorization remain required.

## Preparation authorization

On 2026-12-26 (Manila), following [independent implementation QA](https://github.com/Avalon1230/avalon-azurlane/pull/49#pullrequestreview-6514963921) of e0933038118eddf9e01a8e68e5b653d4aa89c4dd, the Commander directed Codex to finalize v0.10.0 on PR #49 and verify the exact final commit. This covers release preparation only. Publication remains with the independent reviewer following separate Commander authorization. No merge or deployment was authorized.
