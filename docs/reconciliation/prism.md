# Operation PRISM

## Preparation authorization

On December 28, 2026 (Asia/Manila), the Commander requested a finalized, merge-ready PR with release metadata and reserved publication. This authorizes preparing v0.14.0 on the branch only. Merge and deployment require separate authorization.

## Reproduction and limits

Production base 6ce7245597b2c3b301fc3cfb7f24de12d61a972d (POLARIS). The saved account schema and event dates are unchanged. Roll back by reverting the PR as a unit.

- The EN card view at December 28 had 49 unavailable panels. Cards without banners now omit the panel. Failure of the last banner URL removes its container. Stage charts still represent reviewed EN archives.
- [Pinned artwork](https://github.com/Fernando2603/AzurLane/tree/1ba7b3f5978db9627e1fdedb169e4277d48a671b/images) supplies 47 skin icons and Guardian’s Heart (equipment 91420). These depict named content, including featured ships and blueprint targets. They do not prove ownership, drops or regional availability. The regional event records and [December EN notice](https://azurlane.yo-star.com/news/2026/12/15/maintenance-notice-12-16-12-a-m-utc-7-2/) remain the schedule evidence. Winter outfits use the ODYSSEY gallery IDs.
- For updates, review the regional occurrence and exact skin or equipment ID first. Add only verified IDs in src/event-previews.js and matching SHA-256 values in prism-icons.json. Run node scripts/verify-prism-icons.mjs, node --test tests/prism.test.js and node scripts/events-interaction-smoke.mjs. Recheck December records with scripts/verify-solstice-events.mjs and scripts/verify-solstice.mjs.
- The live Wiki was inaccessible during review. Continue issue #39 and REPORT.md. No inferred dates or unverified substitute banners. The browser still depends on third-party image availability.
