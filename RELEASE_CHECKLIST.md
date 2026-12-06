# The Common Map release checklist

## Verified locally

- [x] Run npm run verify:release from the project root on Node 24. It runs type, lint, game/API, production build, privacy scan, built-client, and offline packaging checks.
- [x] Run npm run test:browser with the installed Playwright package and Chromium. Inspect 1440 × 900, 1366 × 768, 390 × 844 and 375 × 812 images under dist/qa. The local fixture covers the inline SDK expansion message, keyboard navigation, emulated touch, no horizontal overflow, console errors, image decode, and refresh.
- [x] Confirm the manifest maps the inline and expanded entrypoints plus the server bundle. Confirm the moderator menu route exists and installation has no automatic post trigger.
- [x] Validate all 18 challenge dates and clue variants. Confirm closed and unscheduled days show the archive.
- [x] Confirm that public assets and source maps omit authored private content. Verify local request retry, privacy, and concurrent atlas updates.

## Hosted playtest

The checkout has no authenticated Devvit CLI session. The last read-only whoami check returned “Not currently logged in.” The following steps require the Reddit app developer/moderator account and a second Reddit viewer account.

1. From the repo, run npx --no-install devvit login and complete the browser OAuth prompt with the Reddit developer account. Verify with npx --no-install devvit whoami.
2. Confirm that r/the_common_map_dev is the intended private test subreddit and the account can moderate it. Once the private upload is authorized, run npx --no-install devvit playtest the_common_map_dev. This installs/updates a development build on the test subreddit. Use the URL printed by the CLI.
3. In that subreddit, use the subreddit moderator menu and select Create a new post once. Check the inline card and open the expanded chart.
4. Use two separate Reddit sessions. In each, note the assigned dossier, use one survey, reload, and verify the assignment and instrument result persist. Check that a viewer sees only their own clue packet and notes. Random assignment may give both accounts the same landmark or clue variant.
5. Complete a correct guess with one account. Confirm exactly one discovery is added to its atlas track and that the other account sees the updated aggregate after reload. Confirm hosted Redis state persists after closing and reopening the post.
6. Open the Interactive Post in the Reddit app on a physical phone. Tap a sector, use a survey, and check target size, scrolling, and focus. Check at least one real 00:00 UTC rollover during a scheduled day, including the yesterday reveal and a fresh assignment for today.

Record the app version, subreddit, post URL, pseudonymous Account A/B results, device and timestamp in DEVELOPMENT_STATUS.md. Local timings and fixtures do not certify Reddit WebView behavior.

## Release authorization

Only after the hosted checklist passes, confirm the title, playable test URL, submission evidence, and intended visibility. Public submission and publishing require separate authorization. Use the official Devvit launch guide for the desired reviewed visibility. Extend authored content before December 16 UTC if additional live dates are needed.

[Official Devvit playtest workflow](https://developers.reddit.com/docs/guides/tools/playtest)
