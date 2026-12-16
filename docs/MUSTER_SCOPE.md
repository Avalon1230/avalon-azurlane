# Operation MUSTER — Account Intelligence

**Proposed v0.8.19 · Commander review requested · December 14, 2026 (Manila)**

[Issue #39, Section 5](https://github.com/Avalon1230/avalon-azurlane/issues/39) · [Verified v0.8.18 base](https://github.com/Avalon1230/avalon-azurlane/commit/f2506bab4c2aa8385e6da0a481c6578ff7e372fd) · [Production handoff](PROJECT_STATUS.md) · [Findings and regional evidence](reconciliation/muster-review.md)

**Decision requested.** Approve one bounded development pass. First protect fleet assignments and correct the verified research discrepancy. Then let a player record ships, levels and equipment quantities manually, see what remains unknown, and optionally restrict new Fleet Lab suggestions to confirmed ships. Keep the existing application, storage and qualitative matcher. Stop at independent preview QA.

No feature, migration, version change or release action is part of this proposal. The v0.8.18 production checks passed. No open PR or existing MUSTER branch was found on GitHub at intake.

## What a player should be able to do

1. Open Prinz Eugen in **Ship Index**, add one owned copy, optionally enter her level and save. Add a second copy at a different level without changing the first. Filter the existing index by owned, none or unrecorded.
2. In **Equipment**, record two copies of an exact item variant. In its dossier and the existing loadout picker, see the reported total. An automatic option, saved pick, recipe or possible drop never adds to or spends that total.
3. Open **Fleet Lab** on a named encounter. Choose the account roster for this session. Review which locked ships have unknown or absent ownership, then generate additions from eligible, confirmed candidates. Applying additions still requires a separate action. A shared encounter link carries only the scenario ID.
4. Return after reload. Quantities and individual levels survive. A temporarily missing catalog row remains recoverable under its saved ID. Clearing an inventory entry leaves plans, R&D selections and loadouts untouched.

## Release blockers before feature work

| Priority | Reproduced evidence | Required outcome |
| --- | --- | --- |
| P0 · saved plans | Supplying 899 valid roster rows instead of 900 erased a saved Campaign assignment for missing GroupID 40303. Restoring the full feed did not restore the slot. | Separate persisted intent from the currently resolvable workspace. Preserve unresolved assignments through refresh, edits elsewhere and export. Prevent suggestions from filling occupied unresolved slots. Require explicit replacement, clearing or reset. |
| P0 · progression | Gouden Leeuw 119901 shows one AA mount from Dev 20 through 30. EN, JP and CN record two. The wiki and the shipped milestone agree with the new records. | Review the current client change, refresh the relevant generated data through the existing builder and test the Dev 19/20 transition and later stages. Preserve the reference combat guard and all manual equipment. |
| Identity prerequisite | The reviewed pool has 39 role entries. Name matching currently also admits Noshiro μ under Noshiro’s role. | Bind the reviewed role to the intended GroupID. Do not grant 30224 the role of 30221. Preserve both saved identities and report any change in the candidate count. |

These findings come from [controlled reproduction and client comparison](reconciliation/muster-review.md). Do not ship inventory while either P0 remains unresolved. If the fixes require a separate release, return that scope for approval before changing the sequence.

## Architecture recovered from production

AVALON is a static ES-module application. [app.js](../src/app.js) composes views and handles browser events. Domain modules validate plans, gear and research. Optional read-only feeds enrich local records. There is no need for authentication, a server, a second catalog or a state framework.

| Existing contract | Current behavior | MUSTER boundary |
| --- | --- | --- |
| [Catalog](../src/catalog.js) and [remote adapters](../src/remote.js#L52) | Merges reviewed and optional rows. The display ID can stay editorial when a numeric source ID becomes available. | Join exact verified identities and retain existing app IDs for routes, pickers and exports. |
| [Fleet workspaces](../src/domain.js#L30) and [persistence](../src/app.js#L154) | `avalon.azurlane.plans.v1` stores mode → fleet → slot assignments using application ship IDs. Eight modes include four OpSi surface fleets plus a submarine fleet. Hull and duplicate checks already exist. | Reuse validation. Keep missing IDs in raw plans and distinguish unresolved from vacant. No inventory-driven replacement. |
| [Suggestions](../src/fleet-suggest.js#L170) and [actions](../src/app.js#L671) | `avalon.azurlane.suggest.v1` holds scenario, ownedOnly and up to 1,000 ownedIds. Check-all is allowed. The role matcher locks picks, fills vacancies jointly and previews before apply. | Preserve the checked pool. Derive a separate, optional confirmed candidate list at generation time. Never import checkmarks as facts. |
| [Loadouts](../src/loadout-intelligence.js#L291) and [manual overrides](../src/app.js#L123) | `avalon.azurlane.loadouts.v1` maps GroupID → general, boss, mobbing or opsi → slots 0–5 → app item ID. Valid manual picks take precedence over defaults. FORGE applies slot, hull and limit checks. | Annotate totals only. Preserve slot 5 and [augment aliases](../src/forge-augments.js#L16), including `aug-announced-30507` and `aug-15780`. No global reservation or choice rejection. |
| [Research](../src/research-ships.js#L6) and [statistics](../src/research-progression.js#L19) | `avalon.research.v1` stores dev, fate, start and completed mission IDs per GroupID. The normalizer discards extra fields. Dev 30 / Fate 0 is the default, even for a timer-only save. The profile starts at the level 120 reference tab. | Keep R&D as the single planning source. Show saved selections as planning references only. No default, comparison, timer or completed task proves ownership or personal level. |
| [Other local preferences](../src/app.js#L89) | `avalon.azurlane.tiers.v1`, [`avalon.chronicle.filters.v1`](../src/events-store.js) and [`avalon.bridge.sidebar.v1`](../src/sidebar.js) hold personal rankings, regional preferences and navigation. | No migration. A regional filter never switches or clears inventory. Preserve existing tier and plan export shapes. |

**Research coverage.** The [manifest](../src/research-manifest.js) covers 47 ships (32 PR, 15 DR), 376 tasks and 34 Fate-eligible ships. The [calculation data](../src/research-progression-data.js) covers 188 forms, 1,410 Dev stages, 170 Fate stages and 194 skill descriptions. Text milestones exist for 41 ships. Champagne, Duncan, Takahashi, Max Immelmann, Orage and Valparaíso lack those descriptions. A missing description does not mean a missing numerical stage. Completed-stage statistics use levels 1, 100, 120 and 125 at 100 affinity. Keep the [combat restriction](../src/app.js#L147) on nonreference Dev/Fate and the Bridge’s existing mission logic.

**Other prerequisites.** [Fleet Tech reference points](../src/wiki-ship-facts.js#L111), profile limit breaks, META records and retrofit labels already exist. They describe ships. They do not establish personal technology contributions, synchronization or retrofit progress. [Research reference notes](../src/research.js) are attributed assessments, separate from the shipyard tracker.

## Proposed account contract

Use one optional browser-local key, `avalon.azurlane.account.v1`, for one manually maintained roster per browser origin. The following fixture illustrates a proposal only.

```json
{
  "schemaVersion": 1,
  "revision": 3,
  "ships": {
    "40303": { "copies": [{ "id": "copy-a", "level": 114 }, { "id": "copy-b" }] },
    "30224": { "copies": [] }
  },
  "equipment": {
    "33120": { "quantity": 2 },
    "4260": { "quantity": 0 }
  }
}
```

- **Unknown, none and owned.** A missing entry means unrecorded. An empty ship list or explicit quantity zero means confirmed none. A positive count means reported owned. Offer distinct actions for “Set to none” and “Forget record”. Confirm destructive changes and identify the affected copy. Never reduce a collection to the count alone when copies have different levels.
- **Ships.** Key by decimal GroupID. Generate a stable local copy ID on explicit add. Derive quantity from the copies. Level is optional, manually entered and independent of the profile tab. Accept positive integer levels up to the verified cap for the applicable form. Where that cap is unknown, keep the level field unavailable and allow ownership to be saved. A missing level remains unknown. Do not infer limit breaks, skill levels, Dev, Fate, retrofit status or Fleet Tech credit from it.
- **Equipment.** Key by the exact numeric catalog equipment ID. Accept nonnegative safe integers. Reject blanks, fractions, exponent notation, negatives and overflow without changing the previous value. Count all copies the player reports, including equipped ones. Exclude design plans, materials, cosmetics and augments in this slice. Do not claim a free count or merge rarity variants. Preserve the ability to add per-enhancement quantities later without recording imagined levels now.
- **Identity.** Use reviewed ID mappings, never display text or a blind prefix conversion. `musashi` resolves to 30510, `lyc-40303` to 40303 and `gannet` to 4260. Keep Enterprise 10706 and 20232 separate. Keep regular Le Terrible 80107 separate from META 970115. The six editorial gear rows without exact IDs remain visible but unavailable for inventory editing. If an ID disappears, keep its saved record and display the unresolved ID. A conflicting or ambiguous match cannot authorize a write.
- **Safety.** No write on first visit or catalog sync. Validate an entire proposed change before persistence. Refuse malformed or unsupported documents without overwriting them. If storage is blocked or full, retain the prior record, show an accessible error and keep the draft available. Check the stored revision again before saving, invalidate affected previews on storage events and prompt on detected conflicts. No automatic cross-tab merge. No account data in URLs, existing exports, network requests or diagnostic logs.

## Minimal integration and future use

- Keep pure identity, validation and read/write helpers separate from the existing view functions. Add small controls to existing ship profiles, equipment dossiers and index filters. Show totals and unresolved records in those views. Reuse search, navigation, pagination, dialog focus restoration and accessible status messages.
- Preserve theoretical and checked suggestions. Offer a session-only **Use confirmed ships** option that projects positive counts onto unique, eligible, reviewed app IDs. Pass those IDs to the existing matcher. Do not overwrite the old checkbox list. Unknown, absent or unresolved identities cannot enter this pool. An empty pool stays empty. Existing locked picks remain visible with a warning if unconfirmed. Duplicate copies do not relax the plan’s uniqueness rules.
- Read the scenario from [CARTOGRAPHER](../src/encounters.js). Keep its 22 variants and legacy options. Bind an owned preview to the mode, scenario, plan, account revision and resolved roster. Recheck them on Apply and reject stale results. Permalinks contain no account information.
- Future optimization can consume a read-only snapshot of exact identities, optional copy levels, reported total counts, unresolved IDs, scenario, objective, source versions and explicit unknowns. Leave simultaneous gear allocation, reservations, cross-fleet scarcity, enhancement effects and scoring to [TACTICIAN](FLEET_OPTIMIZER_SPEC.md). No new damage, best-in-slot or clear claims.

## Acceptance and stop conditions

| Area | Required evidence on a future implementation head |
| --- | --- |
| Data safety | Reproduce both partial-roster failures before fixing them. Pass full → missing one → full, full → 100 rows → full, outage, cold start, edit elsewhere, explicit removal and mode reset. Preserve unresolved assignments and all unrelated keys. Exercise blocked writes, malformed JSON, future versions and stale tabs. |
| Inventory | Exercise unknown → zero → multiple → decrement → forget, different levels on two copies, invalid quantities, same names, μ variants, editorial aliases, lost and restored feeds, shared limits and historic augments. Verify no implicit writes from ordinary browsing. |
| R&D | Confirm Neptune 29901 with only a start time does not become owned. Preserve mission 60012, manual Dev 7, Drake’s Fate guard and Duncan’s unavailable Fate. Test Gouden Leeuw 19/20/30 and comparison text against reviewed pins. |
| Fleet and loadouts | Confirm theoretical and checked results still work. Test an empty owned pool, locked unresolved assignments, two copies of one ship, all four OpSi fleets plus submarines, inventory changes before Apply and scenario links. Preserve all four loadout modes, six positions and unrelated records on reload. |
| Regression | Keep 901 reviewed ship IDs, 937 sourced gear IDs, 862 slot manifests, 1,545 display exceptions, 289 recipes, 176 firing profiles, five FORGE augments, 97 events / 298 occurrences and 22 encounters linking 70 ships and 26 equipment targets unless a separately reviewed intake changes them. Maintain PR/DR/META frames, galleries, keyboard access and regional deadlines. |
| Review | Run `npm run check`, `npm test`, catalog and source audits, build and preview consistency, release rehearsal and browser tests at 390 and 1280 px with keyboard, error, focus and reload evidence. Include narrow-screen checks. Record before/after counts, screenshots, exact SHA and passing CI in one preview PR. Update status, changelog and README only for the implemented pass. |

**Separate later scopes under Section 5.** Fleet Technology and level-120 credit, META synchronization/fortification/skills, blueprint holdings and partial objectives, missing milestone evidence, Research Academy, Meowfficer effects and retrofit paths each need a bounded intake. Require source-backed prerequisites and costs. Defer account import, credentials, automation, cloud sync, additional profiles and optimization. The [regional review](reconciliation/muster-review.md#regional-intake-through-december-14) keeps December 16 provisional.

**Review boundary.** Codex prepares the implementation only after review. Regular ChatGPT handles independent QA and production release management. Commander AVALON alone authorizes merge and deployment. Keep Issue #39 open.
