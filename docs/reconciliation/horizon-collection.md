# HORIZON collection planning

Account Intelligence → Overview → Collection planner groups resolved ship identities into six tasks. Archives supplies acquisition history and My Dock supplies current copies. A missing record stays unknown. Only an explicit unacquired record with no positive ownership enters the map planner. A positive copy alongside an unacquired flag is a conflict to review. Reacquisition requires a positive history and an explicit empty copies array. Duplicate and missing-level groups may overlap. All tasks count each GroupID once.

Buttons open filtered registration without selecting or writing anything. The same predicates apply to roster display and batch preview. Personal filters use local hull labels in the portrait grid. Incomplete rosters show a warning. Backups and account storage are unchanged.

The planner joins the [reviewed encounters](../../src/encounters.js) to exact GroupIDs. The [pinned sources](encounter-sources.json) include [3-4](https://azurlane.koumakan.jp/w/index.php?oldid=296857) and [War Archives](https://azurlane.koumakan.jp/w/index.php?oldid=309010). Six EN campaign variants and three EN archive stages cover 61 distinct groups. Stage counts overlap. Maps sort by matching group count with stable ties. Random drops, boss restrictions and separate one-time awards remain distinct. This does not estimate drop rates, unlocks, spending efficiency or claim status.

## Recheck

Run `node --test tests/collection-plan.test.js tests/muster-account.test.js tests/quartermaster.test.js`. In a disposable browser profile, mark Akagi, Kaga and Pompeo Magno unacquired. Both 3-4 variants should show two boss drops and Virtual Tower SP4 should show one target with a separate 60-clear reward. Add an owned copy without changing history and check that the conflict replaces that target. Switch the collection task after selecting rows to verify selection resets. With a personal task active, portrait grid should use local labels.

Local Chrome with synthetic records at 320, 390 and 1280 px passed keyboard navigation, filter focus, selection reset, local labels, overflow checks and unchanged account bytes. Screenshots are excluded from distribution.
