# AVALON Suggested Fleet Builder — v0.5.0

Fleet Lab suggests ships by their reviewed roles while respecting fleet restrictions and your existing picks. The links explain the advice. The ship selector works independently of the [gear preview](#tactician-gear-preview) and account inventory. A suggested lineup is a starting point, not a guaranteed clear.

## How to use

1. Open **Fleet Lab**, choose a game mode, and select a supported scenario in **Suggest a Fleet**.
2. For a theoretical *reviewed-candidate* pool, leave **Use only my checked ships** off. For a personal roster, open ship availability, check exactly those reviewed candidates you own, and enable **Use only my checked ships**. Ownership selections live only in browser localStorage and are not linked to an account.
3. Any existing assignments are **locked** by default. Clear individual slots or the current mode's plan manually before generating if you want them reconsidered.
4. Press **Generate suggestion**. Review newly assigned candidates, previously assigned ships, unfilled positions, source links, and explicit weaknesses. Generation is a preview; it changes no saved fleet slots.
5. Press **Apply additions** to fill vacant slots. This revalidates hull class and duplicate constraints using the normal Fleet Lab assignment logic, and rejects a stale preview if the underlying plan changed.
6. **Manually equip and validate** these formations in-game. The gear advisory list is an investigation checklist, **not** an equipment-slot optimization.

## Named encounters in the v0.8.18 preview

Choose a named stage or zone from **Scenario**, or follow a link from an event run or equipment acquisition record. **Permalink** preserves the encounter ID only. It never includes a fleet, owned ships or selected equipment. The selector remembers an explicit selection in the existing suggestion preferences. Following a shared link leaves the stored choice alone. A new selection cancels any pending formation preview.

For example, `#/fleet?scenario=en-campaign-11204` opens 12-4 Hard. Read the entry conditions, then expand the possible drops or sources. Normal 12-4 has a separate record. The ship selector still uses its existing qualitative role templates, so manually check entry stats and equipment. In compatible loadout comparisons the link back to Fleet Lab identifies the encounter. Changing the encounter resets session assumptions. Only the comparison controls provide calculation inputs.

See the [encounter coverage and limits](reconciliation/cartographer.md) for the complete first batch.

## Candidate data, confidence and limitations

AVALON ships are drawn from a small, human-reviewed, **39-ship capability index**, informed by linked Chapter 15/16, REGAL, Research Focus and OpSi sources. It is intentionally smaller than the much larger remote ship identity catalog. A ship having an ID, hull, rarity or tier-grade entry in the remote list **does not establish validated skill interactions**, so AVALON does not silently invent a role for all ~894 ships. The 17 additional curated fallback ship identities and manually written role tags support useful initial fleet examples even when GitHub raw-source loading fails.

Role annotations reflect qualitative, provisional research judgments. They are **not parsed Koumakan skill data**, are not automatically updated with game patches, and are not evidence of measured comparative damage. Linked references help the user verify assumptions. Special conditional abilities (e.g. Aquila's configured healing, time-limited debuffs, faction-specific boosts) are explicitly called out as unresolved where relevant.

The builder uses a deterministic **global maximum-weight assignment** among vacant slots and distinct reviewed candidates. Internal numbers are matching priorities for role coverage and slot appropriateness; they are **not combat-performance scores**. Dummy empty slots represent insufficient candidates, and misleading or unknown hull assignments are rejected. The engine matches all OpSi fleets jointly to avoid using the same ship twice. It does not model a ship's skill cooldown, exact gear triggering, source-revision mechanics, equipment copies, equipment compatibility, fleet-tech bonuses, tactical modifiers, or OP Siren adaptation. It can suggest valid-but-suboptimal fleets or leave roles uncovered, both of which are warned explicitly.

The initial selector recognizes Chapter 15, Chapter 16, broad OpSi sectors/bosses and generic modes. Fully accurate boss, stage, or event-specific recommendations depend on a later **machine-readable validated skill/equipment/enemy dataset** and combat outcome comparison.

## Future work

- Parse and validate Koumakan skill/equipment metadata, with source revision IDs and license review.
- Model skill activation probabilities, conditions and durations as typed effects; distinguish hard constraints from inferred roles.
- Add real equipment inventory counts and a joint weapon/aircraft/auxiliary compatibility solver.
- Simulate salvos, airstrikes, skill windows, heals and debuff overlap; compare alternative setups under declared combat assumptions.
- Validate with battle recordings/logs and actual late-chapter, META, and OpSi clears before presenting quantitative DPS/clear-rate predictions or 'best possible' claims.

See [the full optimization architecture](FLEET_OPTIMIZER_SPEC.md) and [source provenance policy](SOURCES.md).
## TACTICIAN gear preview

**Suggest ships with verified slots** restricts new picks to ships with a slot manifest and preserves existing positions. Select **Use confirmed ships** first for an account-based suggestion. A manifest does not guarantee that the catalog is available or that copies are in stock.

1. Select a scenario in Fleet Lab. Assign surface ships or generate a suggestion. Enable the confirmed account roster for an owned formation. A suggestion takes priority until dismissed or applied.
2. Expand **TACTICIAN · Plan gear across fleets**. Choose target armor manually. The encounter supplies the formation context only. Use reported ships and gear to spend each recorded copy at most once across the formation, including all four OpSi fleets. The theoretical option ignores ownership. Neither option writes your choices.
3. Open a ship row. Check any missing items and the other ship using a scarce saved pick. Choose **Check swap** for a fresh calculation with that item required. The results show the released item and every other slot that changes, including saved picks that lose their copy. Each check starts from the displayed plan. The unlimited-copy count uses the same eligible ships. **Try theoretical gear** also removes the ownership filter for ships. Open the ship profile and select the named loadout mode to make changes manually. Recalculate after any change.

### Evidence and limits

The planner intersects resolved Account identities with loaded gear and [712 reviewed eligibility records](reconciliation/tactician-plan.md). Missing feed rows reduce coverage. Known personal forms can narrow the reference types, including Aquila’s second slot before break 3. The first priority is the number of saved picks retained, followed by the number of filled slots. Reported zero and unknown quantities cannot supply copies. A swap requires the proposed item first, then follows the same priorities and prefers fewer changes to existing assignments on a tie. It can displace a saved choice. Check the impact before editing a profile. Counts include items used outside this formation.

### Firing windows

Open [EN 3-4 Normal](https://avalon1230.github.io/avalon-azurlane/#/fleet?scenario=en-campaign-304) in a build containing v0.9.0 or select that exact scenario in Fleet Lab. Expand **TACTICIAN** and **Combat timeline**. The sample compares two guns on Hood. For your own formation, put supported ships in the Boss Fleet and run either gear plan. Open a ship row and check one swap to see the recomputed timing alongside the inventory consequences. A ship losing a supported weapon loses timing coverage. [Timing evidence and assumptions](COMBAT_MECHANICS.md#en-3-4-normal-timing-preview).

### Search and consistency

A feasible starting plan tries saved picks before automatic choices, prioritizing fewer eligible options and then stable fleet, position and slot keys. The existing mode-specific candidate order breaks item ties. Residual paths can move previous assignments to release scarce copies. For n slots, a saved choice adds (n+1)², a fill adds n+1 and a retained assignment adds 1 during swap checks. These weights encode priorities only. Shared item capacity enforces stock. Auxiliary gates prevent repeated automatic picks, while explicitly saved repeats still need sufficient stock and compatible limit groups. If two assignments conflict on one ship, the search tries forbidding each in turn. Every returned plan passes the same stock and conflict checks.

The solver stops at 4,000,000 residual edge inspections or 64 search nodes per calculation. The interface flags a cutoff and keeps the best feasible plan found. No general optimality claim is made. Local renders clear the displayed plan. The preview checks serialized formation, suggestion, armor and original storage values before displaying a result or swap and on focus, visibility change and page restoration. Cross-tab events invalidate old results. No gear allocation is persisted. A browser restart requires a new calculation.

A four-slot example has options [a,c], [a,b], [a,b], [c,d] and one copy of each. First-fit leaves the third slot empty. Moving the first slot to c and the fourth to d lets the middle slots share a and b. Tests compare 300 small seeded cases with exhaustive enumeration and exercise 120 slots across 24 synthetic ships. These checks establish behavior for those fixtures only.

When all saved and existing picks are retained, the solver can stop if it meets an upper bound on fills. For each kind of slot it counts supply by limit group, capped by eligible ships for a nonzero limit and by the number of slots overall. Ignoring conflicts between kinds can overestimate this ceiling. A feasible plan reaching it cannot gain another filled slot.

**Before sortie** checks the selected encounter against the allocation. It flags missing lines, reported entry checks, unknown armor, AA and ASW gaps, and conditional support. OpSi tuning is contextual. EN 3-4 Normal counts windows covering multiple ships. Damage, survival, entry and clear rates remain unverified. Extra swap buttons offer supported timing options and higher projectile modifiers only. The [combat engine](COMBAT_MECHANICS.md) keeps the gun pair comparison separate.

**Export fleet and gear** downloads the displayed plan. **Export this swap** downloads the full recalculation, including displaced gear. Both use [the surface JSON format](reconciliation/tactician-plan.md) with a build fingerprint, evidence revisions and encounter notes. Inspect a file before sharing it. **Export JSON** at the top of Fleet Lab retains the original saved-formation format. Augments, support fleets, submarines, adaptation and research skill execution remain outside this solver.

### Review and rollback

Run node --test tests/tactician.test.js tests/gear-allocation.test.js for four-fleet scarcity, later saved picks, unknown and zero quantities, limit groups, escaped labels and paired gun comparisons. Replay node scripts/verify-combat-source.mjs and the FORGE and account audits. Run node scripts/tactician-smoke.mjs for keyboard and narrow-screen behavior, all eight synthetic values after reload, persistent Chrome restart, swap impacts, local suggestion and plan changes, overlapping tab edits and malformed account data. The planner reads the existing account, plans and picks in memory. Optional feed strings are escaped. It adds no network requests, keys or migration. For milestone rollback, restore the reviewed milestone 1 tree at 1f7a0b3b6b6d739bdde14bd29fce5002b33f8ef5. For full rollback, restore production fe896a9747e63ecfc4f243e68fd8df3748db3436 and verify the restored release fingerprint and synthetic fleet/loadout fixture before publishing a rollback.
