
# THE COMMON MAP

A daily deduction game for Reddit Interactive Posts. Read your private expedition dossier, inspect the 7×7 island chart, and use a Compass Sweep and Proximity Ping to locate a hidden landmark in two guesses. Discoveries contribute to the subreddit’s Community Atlas.

## Gameplay demo

[Watch the 60-second walkthrough](docs/demo/The-Common-Map-Cinematic-Walkthrough.mp4). The silent recording follows a local playtest from the first dossier clue through the landmark reveal, Field Notes, and expedition archive.

![Desktop playtest with the island map, dossier, and survey tools](docs/demo/desktop.png)

[View the mobile layout](docs/demo/mobile.png).

## Local development

Use Node 24 and the locked npm dependencies.

    npm ci
    npm run verify:release

The release command checks TypeScript, ESLint, the game/API tests, production build, client privacy, gameplay, and offline Devvit packaging.

`npm run preview:local` serves the production client bundle and real game routes at http://127.0.0.1:4173 after a build. It uses a fixed test date and one synthetic identity backed by an in-memory transaction test store. Local progress resets when the preview process stops.

`node tools/render-island.mjs` regenerates both deterministic relief sizes. Commit both images with any chart rendering changes. The source chart and sector readings live in `src/shared/geography.ts`.

For Chromium QA, run npm run test:browser after building. The script uses an available Playwright installation. Set COMMON_MAP_PLAYWRIGHT to its package path if installed outside this project, and set COMMON_MAP_CHROMIUM to an installed Chromium browser binary if needed. The test uses the built client and local game routes and writes screenshots under dist/qa.

## Product and release

- [Game design](GAME_DESIGN.md) defines the rules and scoring.
- [Technical architecture](TECHNICAL_ARCHITECTURE.md) documents the trust model and implementation.
- [Development status](DEVELOPMENT_STATUS.md) records test evidence and remaining hosted verification.
- [Release checklist](RELEASE_CHECKLIST.md) records the private Reddit test procedure and manual release approvals.

The calendar covers November 28 through December 15, 2026 UTC, including seven reserve days after the original submission window. Expired expeditions become available in the archive. Add authored, validated content before extending the active calendar.
