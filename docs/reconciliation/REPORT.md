# CODEX reconciliation report

The denominator is the 900 unique GroupIDs in the pinned runtime ship list. Both columns use the same source inventory. [Source ledger and reproduction instructions](README.md) · [Exact IDs and discrepancies](report.json).

| Matched by GroupID | OVERWATCH | CODEX |
| --- | ---: | ---: |
| faction | 896 | 900 |
| portrait | 896 | 900 |
| gallery | 896 | 900 |
| profile | 900 | 900 |
| slots | 854 | 858 |

A portrait match means the application declares an image. Gallery coverage requires at least one accepted painting. The profile count includes ID-validated optional detailed-feed records. Slot coverage requires an exact five-slot manifest. Source field presence does not establish mechanics, player ownership, or regional availability.

## Priority batch

| GroupID | Previously unmatched fields | Currently unmatched fields |
| --- | --- | --- |
| 70213 | faction, portrait, gallery, slots | None |
| 70510 | faction, portrait, gallery, slots | None |
| 70511 | faction, portrait, gallery, slots | None |
| 970114 | faction, portrait, gallery, slots | None |

## Open evidence

- 0 duplicate roster IDs, 2 faction disagreements and 0 list/detail hull or rarity disagreements. See the JSON for the source-specific stats, skills, limit break, retrofit, efficiency and acquisition field gaps.
- 0 of 2498 source-listed skin IDs on this roster lack a linked painting. 0 declared image links are absent from a complete pinned tree. 31 links require separate host evidence. File listings do not establish live HTTP availability.
- 937 equipment IDs, 1 without a local icon mapping, 81 without a usable route in the May 2 snapshot. Current routes remain unreviewed outside separately sourced records.
- 241 identified augments (217 exclusive), plus 5 publisher announcements without verified item IDs.
- 82 event identities and 261 regional occurrences. Confirmed War Archives: 54 EN, 52 JP, 52 CN. 59 without content, 78 without stages, 70 without artwork, 81 without synopsis. 41 of 114 content entries carry their own thumbnail.
- Virtual Tower map-drop references conflict: the War Archives index lists B3/D3 despite this event using SP maps. Drops and guaranteed-clear rewards are withheld pending corroboration.

## Review queue

| Proposed batch | Stable IDs | Evidence needed |
| --- | --- | --- |
| Loadout slots | 10156, 10157, 10158, 10236, 10720 | Match all five positions and mounts to the client GroupID. |
| Gallery | None | Check each skin’s owner, original painting and variants. |
| Event stages | divergent-chessboard, visitors-dyed-in-red, the-fools-scales | Verify maps for one region and run before recording drops. |
| Equipment | 151320 | Match the icon by equipment ID and confirm current regional acquisition. |

These queues identify evidence to collect. They do not publish changes to game data.
