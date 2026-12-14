# CARTOGRAPHER encounter review

14 December 2026, Asia/Manila · [Development intake](https://github.com/Avalon1230/avalon-azurlane/issues/39#issuecomment-7669464820) · [Pinned inputs](encounter-sources.json) · [Machine-readable reconciliation](report.json)

The baseline is the public FORGE build at [cb4f683](https://github.com/Avalon1230/avalon-azurlane/commit/cb4f68323c1be09628dd386c1fcca43c4887389d). Before branching, the deployment verifier matched **88 of 88** hashes, the separate byte check also matched the manifest and BUILD module, and a fresh Chromium profile retained both loadout records across reload. [Public observations and browser result](forge-public.json)

## What changed

| Measure | FORGE | CARTOGRAPHER preview |
| --- | ---: | ---: |
| Exact Fleet Lab encounters, excluding generic role presets | 0 | 22 |
| Campaign / event including archive / Operation Siren | 0 / 0 / 0 | 6 / 7 / 9 |
| Ship IDs linked from these encounters | 0 / 901 | 70 / 901 |
| Equipment design targets linked from these encounters | 0 / 937 | 26 / 937 |
| Confirmed regional clear awards in these encounters | 0 | 4 |
| Event identities with at least one stage record | 4 / 97 | 5 / 97 |
| Identities / regional occurrences / catalog sources | 97 / 298 / 104 | 97 / 298 / 108 |
| Archive occurrences in EN / JP / CN | 55 / 53 / 53 | 55 / 53 / 53 |
| Exact slot manifests | 862 / 901 | 862 / 901 |
| Equipment without the older snapshot or Gear Lab route | 74 / 937 | 74 / 937 |

The 22 entries represent selected variants, not a census of maps. Five regional stage records add a second documented event to the archive review. Visitors Dyed in Red previously lacked any stages. Virtual Tower already had historical coverage. All 70 ship groups and 26 equipment targets resolve. None of these designs close the 74 older equipment gaps. The [open queue](REPORT.md) still includes 92 events without stages, 39 missing slot manifests, 31 separately hosted image links and equipment icon 151320. The [FORGE eligibility audit](forge.md) still covers 1,545 exceptions across 53 ships. No changes were made to the 289 recipes, 176 profiles, five exclusive augments or Le Terrible META.

## Why these encounters

Campaign 3-4 and 12-4 pair familiar farming maps with different Hard entry and clearing rules. 15-4 and 16-1 give the existing late-game Fleet Lab presets a precise reference. The selected events show how a rerun, an archive award and a design drop can differ. Operation Siren exercises the existing four-fleet plan with two pairs of sectors, two different exit rules and three Arbiter variants.

| Fleet Lab ID or suffix | Verified client fields | Observations and limits |
| --- | --- | --- |
| `en-campaign-304` / `10304` | 3-4 normal and Hard, Commander 20 / 25, boss 33 / 53 | [Map](https://azurlane.koumakan.jp/w/index.php?oldid=296857) reports Hiryuu and boss-only Akagi and Kaga. Regional qualifiers are respected. No cap published. |
| `en-campaign-1204` / `11204` | 12-4 normal and Hard, boss 114 / 125, caps 42 / 55 / 17 on normal, only boss 59 on Hard | [Map](https://azurlane.koumakan.jp/w/index.php?oldid=273052) reports Choukai and Maya. Missing caps stay unknown. |
| `en-campaign-1504` | 15-4, 48 / 64 / 18, single refresh value 7, empty single-boss array | [Map](https://azurlane.koumakan.jp/w/index.php?oldid=303422) and [chapter](https://azurlane.koumakan.jp/w/index.php?oldid=306717) report three bosses at battle thresholds 3, 6, 8 including prior bosses. The UI gives escort counts 3, 2, 1 and separates Clearing Mode changes. |
| `en-campaign-1601` | 16-1, previous 1504, 47 / 63 / 18, opening expedition 160022 and boss 160021 | [Map](https://azurlane.koumakan.jp/w/index.php?oldid=303564) and [chapter](https://azurlane.koumakan.jp/w/index.php?oldid=307633) distinguish the conditional reduction from six to five battles from later map mechanics. |
| `en-virtual-tower-2022-sp4` / `en-virtual-tower-2024-sp4` | Historical runs have no current stage ID assigned | [Event revision 271217](https://azurlane.koumakan.jp/w/index.php?oldid=271217) describes the shared map. The [EN rerun notice](https://azurlane.yo-star.com/news/2024/03/13/maintenance-notice-3-14-12-a-m-utc-7/) separates daily SP, EX and shop closure. These shops have ended. |
| `en-archive-2100006` / `en-archive-2100016` | Visitors Dyed in Red, B3 and D3 list Zuikaku 307061 → 30706. Only D3 has the 60-clear award and design 11033 → 38240. | [Rerun](https://azurlane.koumakan.jp/w/index.php?oldid=253835) corroborates the bosses. D3 archive requirements and caps come from the EN archive stage. No JP or CN copy is inferred. |

Oil figures follow escort / boss / submarine order. The EN chapter implementation gates these limits on Clearing Mode. A zero in a partial array does not establish a free fight. The progression and loop tables distinguish the initial fight requirement from the boss-only Hard loop. Hard campaign entry uses `bind_map`, the normal chapter clear and star checks, Commander level, ship type groups and strict `>` comparisons. A slot list describes restrictions on particular positions. [Combat](https://azurlane.koumakan.jp/w/index.php?oldid=309100) supplies the deployment context. The role matcher cannot verify combined stats or qualify a fleet.

## Virtual Tower SP4

[War Archives r309010](https://azurlane.koumakan.jp/w/index.php?oldid=309010) still names B3/D3 for Pompeo Magno while listing SP4 for the design. The [March 2025 EN notice](https://azurlane.yo-star.com/news/2025/03/19/maintenance-notice-3-20-12-a-m-utc-7/) establishes permanent construction separately. It supplies no drop odds. The reason for the conflicting labels is unknown.

The [EN](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/9157783ef9c9ddb502f1defe398be84377f2d641/EN/sharecfg/re_map_template.lua), [JP](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/9fdca6cbeb06c44dfc9d2c11524c654bb765f26f/JP/sharecfg/re_map_template.lua) and [CN](https://github.com/AzurLaneTools/AzurLaneLuaScripts/blob/a9d8f51114c4d3f3e6646de505931e993d7ba558/CN/sharecfg/re_map_template.lua) versions of `re_map_template[38]` independently agree.

- `config_data` lists 2200131 through 2200134. The last stage is SP4 in each region. Each has its own `{region}-archive-2200134` ID and exact regional occurrence.
- `drop_display_sp` lists ship 601071 on SP4. The ship template maps that record to GroupID 60107. This is a possible drop. The archive display does not specify a node.
- `drop_display` lists design 11048 on SP4. The EN composition table maps 15 plans to equipment 95640. Other regions link to the same catalog target by design ID. The displayed crafting quantity uses the EN table.
- `drop_gain` lists `[2200134,4,601071,60]`. The EN chapter proxy tracks progress and redemption separately. One copy is claimable at 60 clears, independently of random drops. No historical shop, daily SP or B3/D3 route inherits this award.

The older [CODEX deferral](events-batch.md) remains a record of what was known then. The new archive dossiers cover selected display entries only. Historical SP4 has separate reported node restrictions. Unknown rates are null everywhere.

## Operation Siren

The `en-opsi-` suffix is the random chapter ID. The linked template supplies a base level. [Operation Siren r309099](https://azurlane.koumakan.jp/w/index.php?oldid=309099) separately supplies observed enemy levels, mechanics and **enemy** tuning in Offense / Survivability / Tactics order. These numbers are neither player targets nor combat multipliers.

| Variants | Client base entry | Scope of the observation |
| --- | --- | --- |
| 11 / 1011 and 14 / 1014 | Caribbean Sea A 80 / 40 AP and D 40 / 20 AP | Explorable C6 and C4 use their own ranges and tuning. Secured variants have their own templates. |
| 20016 | Abyssal R6, 100 AP | Lv. 128 Siren, 122 hidden fleets, 135 / 135 / 135. The identity varies. Leaving ends the attempt. |
| 30001 | Stronghold, 200 AP | Lv. 122–128. The final boss alone has the listed 144 / 144 / 144. Re-entry while unfinished preserves progress. |
| 43002 / 43012 | The Hermit IX normal and hard, 0 AP | Base 122 versus reported boss 130. Heavy armor, haze and 156 / 156 / 156 come from the wiki. Leaving Hard resets health. |
| 43020 | Hard practice, 0 AP | No inherited opponent, tuning, armor, rewards or reset behavior. |

The client identifies four supply ports, the three tuning categories, example listing 10101, and the reset logger. The wiki explains shop progression and monthly reset. Stock, current boss rolls, wave timing, attack scripts and live success rates are outside coverage.

## Reproduction and review

- `npm run test:encounter-source` reads 29 pinned Lua files and both existing roster and equipment inputs, checks SHA-256, parses literal records without executing them, and compares the generated module. EN 9.4.82, JP 9.3.529 and CN 9.8.160 are pinned separately. The FORGE equipment pin remains unchanged.
- `node scripts/build-encounters.mjs --wiki --check` also verifies 11 attributed MediaWiki revisions and the bounded EN ship and design transcriptions. It excludes JP-only entries. Set `CARTOGRAPHER_SOURCE_DIR` to a directory of exact source bytes for offline replay. Omit `--check` only when regenerating. Narrative notes require manual review against the named revisions.
- `node scripts/reconcile-catalog.mjs --check` compares the report and catalog IDs. `node scripts/audit-event-catalog.mjs` checks the event contract. `npm test` covers variant boundaries and storage-related domain behavior.
- `npm run test:encounter-browser` runs Chromium with pinned feeds. The CI browser job includes this suite in `codex-ship-profiles/cartographer` with a JSON report and six screenshots. The scripts use synthetic local plans and loadouts. No user storage is collected.
- The [regional publisher review](december-publishers.md) separates announced schedules from live data. Future work should recheck regional releases, archive drop nodes, and remaining stage gaps before adding scenarios. No optimizer or new damage model ships in this preview.

Map observations and adapted tables credit the Azur Lane Wiki contributors at the individual revisions above under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Game data and assets belong to their rights holders. [Source policy](../SOURCES.md).
