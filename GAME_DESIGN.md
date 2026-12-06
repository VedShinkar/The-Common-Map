# THE COMMON MAP — Game Design Document v1.0

**Genre:** Cooperative daily deduction and exploration  
**Platform:** Reddit Interactive Posts / Devvit Web  
**Team:** Solo developer with AI coding-agent assistance  
**Core principle:** Nobody sees the whole picture. Everyone helps reveal it.

## 1. Concept
Every day, the community explores a mysterious island containing three hidden landmarks. Each player receives a dossier for one landmark. Players assigned to the same landmark share two common clues but receive different private clues. They can exchange information in Reddit comments and help one another deduce the location. Correct discoveries contribute to a shared community atlas.

The game must remain independently playable: a player should be able to solve their dossier without waiting for other users.

## 2. Daily island
- 7 × 7 grid, columns A–G and rows 1–7.
- Illustrated terrain, such as forest, mountain, water, plains and coast.
- Three unique hidden landmarks, each occupying a valid coordinate.
- One curated, fixed solution per daily challenge.
- Initial landmark examples: Observatory, Forgotten Archive, Beacon.

## 3. Player mission and dossier
Each player investigates one of the three landmarks per day. Assignment is stable for that user and challenge.

Each dossier contains:
- Two shared clues for that landmark.
- One private clue drawn from three variants per landmark.
- One Compass Sweep.
- One Proximity Ping.
- Two answer attempts.

Players investigating the same landmark share the two common clues but may receive different private clues. The clue packets must each be independently solvable, with survey tools available. Sharing is optional.

## 4. Survey actions
**Compass Sweep:** Select one row or column. Server responds Yes/No as to whether the target is in that row/column. One use per mission.

**Proximity Ping:** Select a coordinate. Server returns Manhattan-distance band: Near = 0–1, Medium = 2–3, Far = 4+. One use per mission.

Survey actions are validated and recorded server-side. The client cannot calculate hidden answers.

## 5. Answer and scoring
Players select a coordinate and submit it. Two attempts maximum; refreshes cannot reset attempts.

- Correct first attempt: 100 points and mission completion.
- Correct second attempt: 70 points and mission completion.
- Two incorrect attempts: unresolved until daily reveal.
- Survey usage does not reduce score.
- One successful discovery per user per daily challenge.

Server is authoritative for attempts, scores, completion and duplicate prevention.

## 6. Community atlas
The shared atlas has three discovery tracks, one per landmark. It displays participation and successful discovery counts, but never exposes exact landmark coordinates before reveal. The atlas is a community record, not a race or a leaderboard.

Share Field Notes prepares a spoiler-free draft for Reddit comments. The saved draft belongs to the player and remains available in the archive. Players post their own comments.

## 7. Daily reveal and reset
Daily challenge boundary: 00:00 UTC. At or after the boundary, the complete solution, explanations and final community statistics are available. A scheduler is not required for correctness; challenge identity and reveal state can be derived from UTC time. A scheduled job may be added later for optional announcements or cleanup.

## 8. Visual identity
A premium illustrated cartographer's journal:
- Midnight-blue ocean.
- Warm parchment surfaces.
- Muted forest greens.
- Restrained gold discovery accents.
- Fine geographical linework.
- Offline hillshade rasters with a responsive interactive sector grid and private survey marks.
- Map-first layout and subtle purposeful animation.

Avoid generic AI-generated fantasy art, generic dashboard styling, clutter and unnecessary motion. Mobile usability is mandatory.

## 9. Technology direction
- React + TypeScript client.
- Devvit Web server and API endpoints.
- Deterministic offline relief rendering, responsive image sources, and HTML/CSS overlays.
- CSS animations.
- Devvit Redis for persistent state.
- No Phaser or Three.js in the MVP.
- No external backend.
- No realtime requirement for MVP.

## 10. Daily content
Use hand-authored, validated challenge configurations. No runtime AI-generated puzzles in MVP.

Each challenge must include a 7×7 map, three distinct landmark locations, two shared clues and three private clue variants per landmark, plus valid survey answers and explanation text. Automated validation must detect ambiguity, contradiction, invalid coordinates, duplicate locations and incorrect survey outcomes.

Target: at least 11 curated daily challenges for the November 28–December 8, 2026 submission window, with additional reserve content if possible.

## 11. Reddit integration
- Genuine Devvit Interactive Post.
- Reddit identity for stable player assignment.
- Community atlas.
- Shareable field notes for Reddit comments.
- Result card and daily reveal.
- Discussion is community-facing; comments are not parsed to determine game state.

## 12. MVP must-haves
- Working Devvit Interactive Post.
- 7×7 illustrated map.
- Three hidden landmarks.
- Stable personal dossiers with shared/private clue variants.
- Two survey actions and two answer attempts.
- Server-side validation and persistent player state.
- Community discovery tracks.
- Share Field Notes.
- Daily reveal.
- At least 11 curated daily challenges.
- Responsive mobile layout.

## 13. Explicitly out of scope
Realtime multiplayer movement, in-game chat, user-created islands, complex simulation, 3D, elaborate progression, external backend and AI-generated runtime puzzles.

## 14. Acceptance tests
1. New user understands the mission quickly.
2. Assignment remains stable across refreshes.
3. Same-landmark players can receive different private clues.
4. Every dossier is independently solvable.
5. Survey outputs match the hidden solution.
6. Wrong answers do not reveal the target.
7. Refresh cannot reset attempts or survey usage.
8. Duplicate submissions do not inflate atlas counts.
9. State persists across sessions.
10. UTC daily rollover works.
11. Mobile layout is usable.
12. Game remains playable with few participants.
13. Daily reveal shows correct solutions and explanations.

## 15. Product vision
The daily puzzle is the entry point; the evolving community atlas is the long-term product. Future possibilities include archived islands, weekly expeditions, seasonal events, additional landmark types and community-created maps. These are not MVP commitments.

**Tagline:** Nobody sees the whole picture. Everyone helps reveal it.
