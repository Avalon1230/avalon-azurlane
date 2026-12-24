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

1. Select a scenario in Fleet Lab. Assign surface ships or generate a suggestion. Enable the confirmed account roster for an owned formation. A suggestion takes priority until dismissed or applied.
2. Expand **TACTICIAN · Plan gear across fleets**. Choose target armor manually. The encounter supplies the formation context only. Use reported ships and gear to spend each recorded copy at most once across the formation, including all four OpSi fleets. The theoretical option ignores ownership. Neither option writes your choices.
3. Open a ship row. Check any missing items and the other ship using a scarce saved pick. Try one swap at a time. Open the ship profile and select the named loadout mode to make changes manually. Recalculate after any change.

### Evidence and limits

The planner intersects resolved Account identities with loaded gear and local FORGE restrictions (330 entries plus Guardian’s Heart). Missing feed rows reduce coverage. It uses the existing reference slot manifest and filters by hull and slot types. It gives saved choices priority in fleet and position order. Remaining slots with few options go first using the existing mode ordering. Limit groups apply per ship. Automatic choices avoid repeating an auxiliary. This greedy approach can leave feasible slots open. Totals include equipment assigned elsewhere. No reservation outside this formation is inferred.

The [combat engine](COMBAT_MECHANICS.md) compares only supported gun pairs against the chosen armor under the displayed reference assumptions. The timing and damage are estimates. The pinned client evidence covers input fields and formulas. Research ships have no new comparison. Armor does not rerank gear. Personal progression, Dev/Fate effects, augment allocation, support fleets, submarines, adaptation, survivability, skill interactions, synchronized burst windows and reproducible combined export remain open in [#39](https://github.com/Avalon1230/avalon-azurlane/issues/39).

### Review and rollback

Run node --test tests/tactician.test.js for four-fleet scarcity, later saved picks, unknown and zero quantities, limit groups, escaped labels and paired gun comparisons. Replay node scripts/verify-combat-source.mjs and the FORGE and account audits. Run node scripts/tactician-smoke.mjs for keyboard and narrow-screen behavior, all eight synthetic values after reload, concurrent loadout changes and malformed account data. The planner reads the existing account, plans and picks in memory. Optional feed strings are escaped. It adds no network requests, keys or migration. Revert the feature commit as a unit and verify the restored release fingerprint and synthetic fleet/loadout fixture before publishing a rollback.
