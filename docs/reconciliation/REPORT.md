# CODEX reconciliation report

The pinned Lycoris list contains 900 GroupIDs. Adding the EN client record for Le Terrible META (970115) gives 901 reviewed ships. The final column includes the client addition. [Source ledger and reproduction instructions](README.md) · [Exact IDs and discrepancies](report.json).

| Matched by GroupID | OVERWATCH (pinned feed) | FORGE (same feed) | FORGE (reviewed roster) |
| --- | ---: | ---: | ---: |
| faction | 896 | 900 | 901 |
| portrait | 896 | 900 | 901 |
| gallery | 896 | 900 | 901 |
| profile | 900 | 900 | 901 |
| slots | 854 | 861 | 862 |

A portrait match means the application declares an image. Gallery coverage requires at least one accepted painting. The profile count includes ID-validated optional detailed-feed records. Slot coverage requires an exact five-slot manifest. Source field presence does not establish mechanics, player ownership, or regional availability.

## Priority batch

| GroupID | Previously unmatched fields | Currently unmatched fields |
| --- | --- | --- |
| 70213 | faction, portrait, gallery, slots | None |
| 70510 | faction, portrait, gallery, slots | None |
| 70511 | faction, portrait, gallery, slots | None |
| 970114 | faction, portrait, gallery, slots | None |
| 970115 | Outside pinned feed | None |

## Open evidence

- 0 duplicate roster IDs, 2 faction disagreements and 0 list/detail hull or rarity disagreements. See the JSON for the source-specific stats, skills, limit break, retrofit, efficiency and acquisition field gaps.
- 0 of 2499 source-listed skin IDs on this roster lack a linked painting. 0 declared image links are absent from a complete pinned tree. 31 links require separate host evidence. File listings do not establish live HTTP availability.
- The new ship’s original portrait and painting are checked against recorded SHA-256 values in the browser workflow. [Original image evidence and client intake](forge.md).
- 131 distinct skin IDs appear in multiple application galleries. 131 gallery links reference a different catalog owner. These counts overlap. 131 links match the pinned EN client sharing groups and skin classes (118 common, 11 oath, 2 ownership-gated, 0 time-limited). 0 ownership mappings remain unresolved. 0 repeated GroupID/skin rows occur within individual input collections. Shared listing eligibility does not establish an individual player’s ability to equip a skin. [Ownership evidence and method](README.md#skin-ownership-and-sharing).
- 937 equipment IDs, 1 without a local icon mapping, 81 without a usable route in the May 2 snapshot. The pinned EN client provides 289 recipes for 278 targets across 330 equipment IDs and 27 materials. 176 gun and torpedo profiles have verified firing data.
- Of 40,432 eligible gun and slot combinations on the pinned roster, 1,545 across 53 ships fall outside both display lists. They pass the client slot and hull checks. Shared limits still apply to a complete loadout. [Client rules and exceptions](forge.md#equipment-eligibility).
- 24 material IDs have an exact selectable pack, and 11 plan or report IDs have a port supply route. The individual random container contents for 16 components are unverified. Eight T2 reports combine into one T3.
- The Gear Lab confirms craft paths for 31320, 48060, 85840, 85860, 85880, 90640, 90660. 74 of the older gaps still lack either documented route. [FORGE sources and scope](forge.md).
- 246 identified augments (222 exclusive), plus 5 publisher announcements without verified item IDs.
- 97 event identities and 298 regional occurrences. Confirmed War Archives: 55 EN, 53 JP, 53 CN. 58 without content, 92 without stages, 85 without artwork, 96 without synopsis. 41 of 159 content entries carry their own thumbnail.
- Virtual Tower source conflict. The archive index names B3/D3 for Pompeo Magno. The EN, JP and CN clients specify SP4. B3/D3 links, rates and exact archive drop nodes remain unverified.

## CARTOGRAPHER encounter coverage

FORGE had no exact Fleet Lab dossiers. The preview has 22 across Campaign (6), Events and War Archives (7) and Operation Siren (9). 70 ship IDs and 26 design targets match the existing catalogs. The number of events without any stage records fell from 93 to 92 of 97. [Source reconciliation and limits](cartographer.md).

## Review queue

| Proposed batch | Stable IDs | Evidence needed |
| --- | --- | --- |
| Loadout slots | 10236, 10720, 20115, 20119, 20140 | Match all five positions and mounts to the client GroupID. |
| Conditional shared outfits | 10151/101175, 10151/101177 | Check per-player ownership or display conditions before describing equip access. |
| External image checks | 10312/103122/wiki, 10312/103122/wikiNoBackground, 69902/699022/wiki, 69902/699022/wikiNoBackground, 70213/702130/wiki | Review the actual host response or an independent file record. |
| Event stages | divergent-chessboard, the-fools-scales, bayard-blueprint-completion | Verify maps for one region and run before recording drops. |
| Equipment | 151320 | Match the icon by equipment ID and confirm current regional acquisition. |

These queues identify evidence to collect. They do not publish changes to game data.
