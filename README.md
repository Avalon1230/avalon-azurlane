# AVALON — Azur Lane Intelligence

**Find the right ships, choose your gear, and understand why a fleet works.**

Azur Lane has too many ships, skills and equipment choices for a single tier number to tell the whole story. A ship that feels unstoppable in one fight may be the wrong pick for another. AVALON is a fan-made companion for exploring those choices, comparing what matters and putting together a fleet with a purpose.

**[Open AVALON](https://avalon1230.github.io/avalon-azurlane/)** · [See what's new](CHANGELOG.md) · [Follow development](docs/PROJECT_STATUS.md)

**Release status:** Upon publication of this build, the live release is v0.12.0, released on 2026-12-27. Commander authorization: [preparation only](https://github.com/Avalon1230/avalon-azurlane/blob/e4e643e8bd00df447a6fffeb30343313a6b1a115/docs/reconciliation/horizon.md#preparation-authorization).

**HORIZON** · Open Island Planner to turn a target into whole batches and a gathering list. In Progression, queue up to five Research Academy projects and compare costs with your stock. In Account Intelligence, open Collection planner for missing ships and reviewed EN routes. Check equipment by variant for packs and availability warnings. [Offline setup](START-HERE.md) · [Coverage and sources](docs/reconciliation/horizon.md)

**ASCENSION** · Open Progression for Research Academy and META Lab. In Account Intelligence, expand Fleet Technology for recorded contributions. Choose an EN permanent occurrence in Events to view its stage list. [Evidence and coverage](docs/reconciliation/ascension.md)

**Local reader** · Extract the source ZIP, open a terminal in the extracted folder and run `node scripts/offline.mjs` with Node 22 or newer. Open http://127.0.0.1:49149/ and stop with Ctrl+C. No installs or network calls are needed. Browser records are separate from the public site. Remote catalogs and artwork are unavailable. Use Backup & Restore to transfer supported account records. Saved fleets and loadouts stay in their original browser storage.

**Fleet Lab** · Use **Suggest ships with verified slots** or build your formation manually. Expand **TACTICIAN** to compare reported stock with theoretical gear. Review each swap before downloading the combined surface plan. For **EN 3-4 Normal**, change the firing model to compare successful and missed Hood rolls, including their effect on other ships. [Method and limits](docs/COMBAT_MECHANICS.md#en-3-4-normal-timing-preview)

**December 25** · Open Events for Winter Wishes, Yorktown’s diary and the second outfit wave. CN’s sale closes December 30, EN and JP on January 6. CN confirmed service resumed. Exact reopening times remain unverified. Check [JP iOS guidance and regional follow-up](docs/reconciliation/tactician-content.md).

**December events** · Choose EN, JP or CN in Events and open **To You, My Hero**. Check the construction window separately from the shop and milestone deadlines. Explore the 15 chapter records across six maps, follow Black Sun Phase II requirements, or open Le Fantasque’s clue hunt for Guardian’s Heart. The six new ships start unrecorded. St. Louis retains her existing identity and you decide whether to record a completed retrofit. [Regional evidence and verification](docs/reconciliation/solstice.md)

**Account Intelligence** keeps one manual collection in this browser. Use **Archives** for ships you have acquired and **My Dock** for copies you own today. Neither list fills in the other. Select ships directly or select the missing ones and review the remaining visible ships before confirming. Changing a filter clears the selection. **+ Own** opens a draft for one copy with an optional level. Edit duplicates separately. **Research** records personal Dev and Fate for each copy. Profile settings and mission timers stay separate.

**Equipment** records totals by variant, including equipped copies. **Backup & Restore** downloads an unencrypted JSON file and previews missing records from a backup. Local conflicts, duplicate copy identities and unresolved entries are skipped. Keep the original file. Clearing site data removes your records. Fleet plans, loadouts and preferences are outside the account backup.

Personal levels are self-reported integers from 1 to 125. Account storage checks the overall ceiling. TACTICIAN separately checks supported forms, levels, affinity and progression before using reported stats. A partial or ambiguous record can leave timing unavailable.

In **Fleet Lab**, switch to confirmed ships for this session to restrict new suggestions. Reviewed retrofit roles require a reported completed retrofit. Your original candidate checkmarks and locked assignments stay separate. Gear totals include equipped copies and never limit loadout choices.

**Identity conflict** means multiple catalog records share an ID. Fleet Lab keeps the saved ID in its slot and in the JSON export. You can fill other slots while the conflict lasts. Suggestions skip the conflicting ship, and you can assign it again once a single record returns. [Scope, evidence and limitations](docs/reconciliation/muster.md)

Open **Fleet Lab**, select Campaign, Events or Operation Siren, then choose a named encounter. Each dossier separates entry rules and resources from reported battle behavior. Its links lead to the exact event run, ship profile or equipment design. Suggestions still match ship roles. [Encounter sources and coverage](docs/reconciliation/cartographer.md)

See the [CODEX reconciliation report](docs/reconciliation/REPORT.md) for measured roster coverage, missing artwork and the next records to review.

## Explore AVALON

- **The Bridge:** Choose EN, JP or CN to see active and upcoming operations, the nearest confirmed deadlines, maintenance dates and regional publisher notices. Follow a card to its exact event run. The sidebar collapses on desktop and opens from Menu on mobile.
- **Events:** Browse Ongoing, Upcoming, Past Events and verified War Archives releases separately for EN, JP and CN. Completed runs remain in Past Events even when a regional permanent release also exists. Search rewards, use the chronological timeline, and open regional schedules, missions and linked profiles. Exact countdowns default to Manila; unconfirmed schedules stay TBA. The v0.8.19 catalog contains 97 event identities and 298 regional occurrences, including 55 confirmed War Archives entries for EN and 53 each for JP and CN. Historical coverage remains partial. Advanced search/filter controls collapse by default to prioritize event information.
- **Ship Index:** Browse the runtime ship catalog and independently maintained verified additions by faction, hull type, rarity or name. Open a ship's profile for stats, skills, equipment slots, acquisition details and original in-game artwork. Skins have their own gallery.
- **Research & Development:** Find Priority and Decisive ships by research series, compare Development checkpoints and Fate Simulation in one Research & Statistics panel, and keep track of shipyard missions and timers yourself.
- **Equipment & Augments:** Search gear by type and nation, inspect its stats, see which hulls may be able to use it, and check recorded acquisition routes. The augment directory is separate from ordinary equipment. Open **Gear Lab recipes** to compare the materials and coins needed from equipment you own. Expand **Where to get the materials** for selectable packs, Operation Siren supply examples and report conversion. Open a linked item to inspect enhancement levels, armor modifiers and firing characteristics. [FORGE coverage](docs/reconciliation/forge.md).
- **Loadout Planner (WIP):** Try a six-position loadout, explore compatible alternatives and save your own picks for General, Boss, Mobbing or OpSi. Automatic choices are starting points, not proven best-in-slot builds.
- **Fleet Lab (WIP):** Arrange fleets for different modes, including four Operation Siren surface fleets. Generate role-based suggestions from a smaller, reviewed candidate pool; nothing replaces your selections unless you apply it.
- **Tier Boards (WIP):** Read scenario-specific ship and gear assessments, with reasons and alternatives. Personal favorites and the *Must Protect!* board have their own space—they aren't combat rankings.

The November 2026 **2.5 Dimensional Seduction** collaboration is the first featured event. Ririsa and Mikari have locally maintained profiles, source-verified slots and exclusive augments even when optional catalogs are unavailable.

## Where to start

**Looking at a new ship?** Open the Ship Index, choose her faction and use the hull and rarity filters to narrow the roster. Her profile brings together the details you need, from skills to equipment and artwork.

**Working on a PR or DR ship?** Use the Research filter to find her, compare completed Development and Fate stages, then open **Research & Development** under Acquisition to track her shipyard missions. The mission tracker is manual, so you stay in control of what gets marked complete.

**Preparing for a particular fight?** Start with the mode and role, not just rarity. A fleet built for campaign mobbing has different priorities from an Operation Siren boss fleet. Fleet Lab can help sketch out a formation, and equipment details can help you weigh individual choices.

## What the recommendations mean

A gun being equippable doesn't make it the best gun for that ship. The same goes for rarity, damage on paper or a popular tier-list position. Skills, enemy armor, fleet support and the job you're asking a ship to do all matter.

AVALON is still growing into the full fleet adviser we want it to be. Current combat comparisons cover selected, checked mechanics rather than a complete battle simulation. Research ships can display Development and Fate stat changes, but combat comparisons currently use **Dev 30 / Fate 0**. Fleet suggestions come from a curated set of candidates, not a complete optimizer for every ship and piece of gear.

You can browse, experiment and save your own choices today. Where a comparison isn't ready, the site should say so rather than make up an answer.

## The bigger picture

This project is for **the whole game**, not just the latest difficult campaign chapter: Main Campaign, Operation Siren, META Showdown, Exercises, events, Challenge Mode, Guild Operations and long-term account progression.

The long-term goal is a fleet builder that understands ship skills, timing, enemy mechanics, equipment availability and how ships support one another. For OpSi, that means planning four fleets together without assigning the same ship or limited equipment twice. We want advice that explains the trade-offs, not just a button that declares something “best.”

## Run it locally

AVALON is a lightweight static website. There's no build step or package installation needed to view it. From the repository folder, start a local server:

```bash
python -m http.server 8765
```

Then open [http://localhost:8765](http://localhost:8765). Serving over HTTP matters because the app uses JavaScript modules; opening `index.html` directly from your files won't work reliably.

Some ship data and images are requested from community-hosted sources as you browse, so those details need an internet connection. Your saved fleet and equipment selections live in your browser; use the available JSON export if you want a copy.

For development checks, use Node.js 20 or newer:

```bash
npm run check
npm test
```

Event architecture, the coverage ledger, source IDs, and update procedure are documented in [Events & live content](docs/EVENTS.md). Event data is versioned with the app; countdowns update automatically, while new announcements require a reviewed catalog update.

## Notes, sources and development

Release preparation follows the [Commander-authorized release sequence](docs/RELEASING.md). Finalize and validate the existing branch before any authorized merge; Pages publishes `main` automatically.

Want to see what changed, how a calculation works or where the artwork comes from? The details live here rather than crowding the front page.

| Looking for… | Read this |
| --- | --- |
| Releases and bug fixes | [Changelog](CHANGELOG.md) |
| Current work, QA and development handoff | [Project status](docs/PROJECT_STATUS.md) |
| Research ships, shipyard missions and Dev/Fate calculations | [Research ships](docs/RESEARCH_SHIPS.md) · [Research statistics](docs/RESEARCH_STATISTICS.md) |
| Equipment choices and combat calculations | [Loadout data](docs/TACTICAL_LOADOUTS.md) · [Combat mechanics](docs/COMBAT_MECHANICS.md) · [Recommendation evidence](docs/RECOMMENDATION_EVIDENCE.md) |
| Fleet suggestions and the long-term optimizer | [Fleet Lab guide](docs/FLEET_SUGGESTIONS.md) · [Optimizer plan](docs/FLEET_OPTIMIZER_SPEC.md) |
| Data sources, artwork and reuse details | [Data sources](docs/DATA_SOURCES.md) · [Artwork sources](docs/IMAGE_ASSETS.md) · [Third-party notices](THIRD_PARTY_NOTICES.md) |

## Credits

AVALON is an independent Azur Lane fan project. It isn't affiliated with or endorsed by Manjuu, Yostar, the Azur Lane Wiki, ECTL, REGAL or the community guide authors whose work we reference.

Azur Lane's characters, artwork and trademarks belong to their respective owners. Game artwork is linked from community-maintained sources, and research from other players is credited rather than presented as our own. See [third-party notices](THIRD_PARTY_NOTICES.md) for attribution and [artwork sources](docs/IMAGE_ASSETS.md) for image provenance and reuse considerations.
