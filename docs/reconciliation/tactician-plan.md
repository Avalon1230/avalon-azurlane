# Surface gear, defense and local plan export

Reviewed December 25, 2026 (Manila) for the v0.9.0 candidate. This is a planning comparison. No ship, inventory or loadout record changes when a player previews, checks a swap or downloads a file.

## Equipment evidence

The [account identity audit](../../scripts/build-account-identities.mjs) checks the same 938 equipment IDs and 907 ship groups. It now passes its verified input bytes to a [separate eligibility projection](../../scripts/tactician-gear.mjs). Run `node scripts/build-account-identities.mjs --check` to verify both generated files. The input hashes remain in the [MUSTER](muster-review.json), [SOLSTICE](solstice-sources.json) and [catalog](sources.json) ledgers.

| Reviewed pool | IDs | What they support |
| --- | ---: | --- |
| [FORGE](forge.md) | 330 | Existing gear restrictions and 176 pinned gun or torpedo profiles. Only compatible surface slots can use them. |
| Guardian’s Heart | 1 | Auxiliary 91420, enhancements and conditional effect from [SOLSTICE](solstice.md) |
| [Additional EN rules](../../src/tactician-gear-data.js) | 381 | Equipment eligibility only, with 2,483 enhancement steps checked |
| Outside the reviewed pool | 226 | Withheld from automatic assignment |

The [ship checks](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/9157783ef9c9ddb502f1defe398be84377f2d641/EN/model/vo/ship.lua#L2154-L2184) compare the slot’s type list, forbidden hulls and the ship’s other nonzero limit groups. Each new base ID must match the [EN template](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/410061ec19cede65943ee5dc46422de6521c8830/EN/sharecfgdata/equip_data_template.lua), [EN statistics](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/410061ec19cede65943ee5dc46422de6521c8830/EN/sharecfgdata/equip_data_statistics.lua) and the pinned catalog. Upgrades must retain their base, levels and restrictions. The client parser reads literal data without executing Lua.

Of the 607 remaining IDs after FORGE and Guardian’s Heart, 193 have visible or hidden skills. Another 21 concern submarines, helicopters or missiles. Four carry special equipment parameters. Eight have unresolved class-specific wording (42300, 43100/43120/43140, 90400/90420 and 95000/95020). They stay outside the new pool. At runtime any missing or contradictory alias, name, type, hull exclusion or limit for an additional candidate suppresses it. A missing feed does not synthesize gear or copies. Neither the allowed pool nor rarity measures combat strength.

## Interpreting the comparison

- The selected target armor controls the comparison. The report flags discrepancies with the audited EN 3-4 Normal boss and the recorded Hermit IX matchups. A projectile modifier of 110% applies to that damage component only. Shell count, cooldown, hit chance and other effects still matter. The extra eligibility records supply no additional damage calculations.
- Each fleet lists its eligible ships, reviewed lead tank role and assigned AA or ASW equipment. These counts exclude missing or conflicting records. They do not predict interception or submarine kills.
- The [conditional defense paths](tactician-reload.md#conditional-defense) distinguish Aquila’s fighter and dive-bomber branches and the position-dependent Guardian’s Heart barrier. Aquila requires a complete verified wing here. At neutral modifiers, a hypothetical eligible target with 3,767 intrinsic HP illustrates a 301 HP heal and 226 HP shield. The separate 2% barrier would be 75 HP. These amounts use the target’s intrinsic HP as a reference, exclude equipment and battle bonuses, and never get summed into a survival score. Real targets, missing health, incoming damage, shielding overlap and survival remain unknown.
- The original allocation and each complete swap are independent. A different wing can change the support condition as well as readiness. An omitted item in the recalculated assignment is an empty slot.

## Download contract

Choose **Export fleet and gear** or **Export this swap**. The existing fleet-only download stays separate. The JSON format `tactician-surface-1` records the app version, build fingerprint, client and encounter sources, mode, scenario, target assumption, search cutoff, ownership mode and whether this is the initial allocation. The file captures the displayed result. There is no import or upload.

Each surface fleet carries stable ship group IDs, position names, gear IDs in slot order, corresponding projectile modifiers, gaps and conditional defense notes. A null gear ID means empty. A null modifier means no supported coefficient. Gap slot numbers start at one. Vacant or skipped ship positions are distinct from missing gear on included ships. Support, submarines, augment slots and reservations outside the allocation are excluded.

For EN 3-4 Normal, a valid timing selection includes the target interval, reference reload, SG assumption, queue and Hood branches, possible windows, readiness and activation times for supported ships. Window pairs use seconds and exclude the end. The opt-in account calculation adds only derived reload for supported lanes and available Helena scan eligibility in the Boss Fleet. Unknown personal timing stays missing. The file omits HP illustrations, individual account copies, stock totals, unrelated progress, saved overrides and arbitrary catalog text. The recorded opportunities provide a way to check the same setup on that build. They cannot establish hits or battle outcomes.

## Repeatable checks

Run `node --test tests/tactician-plan.test.js tests/gear-allocation.test.js tests/tactician.test.js`. The four-fleet fixture selects the reviewed OpSi roster with known slot manifests, reports synthetic copies and makes 13 equipment IDs available. It fills 120 of 120 slots on 24 distinct ships. Reducing Hydraulic Steering Gear 1700 to 23 copies leaves one slot open, even with spare items 1900 and 1920, because they share the same per-ship limit. The upper bound is 72 weapon slots, 24 shared-limit items and 23 remaining auxiliaries. Both cases complete without a search cutoff. The file retains the cutoff flag for harder cases. This fixture tests feasibility in the selected pool and does not establish a generally optimal arrangement.

Other regressions cover conditional healing, conflicting labels, omitted positions, partial equipment, a preload ready before activation, recomputed swap traces, denial of overcommitted stock, and the exclusion of private fields. Rollback uses the reviewed milestone 3 tree. There is no storage migration.
