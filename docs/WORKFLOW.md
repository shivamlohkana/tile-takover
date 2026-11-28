# Tile Takeover — analysis & build workflow

## 1. What the reference videos show (genre analysis)

Two phone recordings of a "territory capture" (.io-style) game were analysed
frame by frame (1 frame/sec). Observed mechanics:

| Area | Observation |
|---|---|
| Arena | Big square grid of tiles with a raised border wall. Tilted top-down camera that follows the player. |
| Start | Each player starts on a small blob of their own coloured land (~0.6 % of the map). |
| Controls | Drag anywhere → floating virtual joystick. The character never stops running; you only steer (free 360°). |
| Trail | Leaving your land draws a pale trail behind you. |
| Capture | Getting back onto your land fills the loop **and everything inside it** with your colour (+x.x % popup). Enemy land inside is stolen. |
| Self-cross | Running into your own trail → "crossed your own trail", trail lost, back to base. |
| Cutting | Running across an enemy's trail sends that enemy back to base. Same happens to you. |
| Trapping | Enclosing an enemy inside your loop also sends them home. |
| Knock-out | Stealing all of a player's land knocks them out (KO counter). |
| HUD | Live top-5 leaderboard, huge "% of map", progress bar, "KO · time", pause button, "Head home!" warning on long trails, event toasts, milestone banners with coin rewards. |
| Meta | Menu with Best %, coins, daily streak, PLAY, records, skins, sound. |
| Goal | Grow; 100 % of the map = victory. |

Tile Takeover is an **original** game in this genre — its own name, characters,
art, text, colours and code.

## 2. Build steps (each step = one git commit)

1. **Analyse & scaffold** – this document, folder layout, README, `.gitignore`.
2. **Core engine** – grid data (Int8Array, very light on RAM), player model, game loop, camera, pseudo-3D canvas renderer, keyboard + touch/mouse joystick.
3. **Territory rules** – trails, loop fill (flood fill from the border), stealing land, self-cross, cutting, trapping, knock-outs.
4. **Bots** – 5 AI rivals: plan loops, return home when threatened, hunt nearby trails, avoid their own trail, respawn.
5. **HUD & screens** – leaderboard, %, bar, KO/time, toasts, banners, "Head home!", menu, pause, game-over/victory, skins, records.
6. **Persistence & audio** – best %, coins, streak, skins, records in `localStorage`; synthesized WebAudio sound effects (no audio files).
7. **Offline / installable (PWA)** – manifest + service worker, so it can be installed from the browser and run offline. First step toward a phone app.
8. **Tests** – node unit test for the capture algorithm + Playwright smoke test that plays the game headless and takes screenshots.
9. **Later: app** – wrap the same web code with Capacitor (Android/iOS) or Tauri/Electron (desktop).

## 3. Why it runs on the laptop

Everything is plain HTML/CSS/JS with **no server, no build step and no
downloads**. Double-click `index.html` and it runs fully inside your browser
using your laptop's own CPU/RAM. The whole map is ~5 KB of typed arrays.

## 4. v2: feedback round (competition, avatars, timed matches)

| Step | Change |
|---|---|
| 9 | Pixel-art boy & girl sprites drawn from the reference images, 4-frame run cycle, back view, auto outline |
| 10 | 10 bots with personalities (hunter / raider / builder / balanced), faster thinking, difficulty ramp, raids into enemy land, map 90×90 |
| 11 | Fixed-length matches (10/12 min): KO → respawn in 3 s, timer HUD, 1-minute warning, final standings + rank coins |
| 12 | First-visit name & gender screen with animated previews, editable from the menu |
| 13 | Tests for the timer/respawn rules and the profile flow |

## 5. v3: multiplayer rooms

| Step | Change |
|---|---|
| 13 | Fix: trails over someone else's land were hidden under the blocks; now drawn on top in light yellow with the runner's colour as border |
| 14 | Engine supports many humans: per-player stats, unique colours, join/leave mid-match, per-player results |
| 15 | Networking: PeerJS rooms with 5-letter codes, host-authoritative sync (20 Hz, only changed tiles), RLE map snapshot, chunking for >16 KB messages, heartbeat for dropped players, client prediction |
| 16 | Screens: Solo / Multiplayer menu, create/join, lobby with players + bots, multiplayer pause & results, `?room=CODE` links |
| 17 | 3-browser end-to-end test (create, wrong code, join, steer, sync check, mid-match join, leave, results, rematch, host leaving) |

## 6. v4: difficulty, no timer, fairer send-home, Space to pause

| Step | Change |
|---|---|
| 18 | Easy / Medium / Hard bot presets (speed, reaction time, hunting, raids, caution, bot count). Hard = old bots. Multiplayer uses Medium. Measured: bots cut a wandering player 7 / 16 / 60 times in 2 minutes |
| 19 | Timer removed. The match ends when one player owns 100 % of the map. Respawns only on free land so 100 % is reachable. Elapsed clock in the HUD, winner screen |
| 20 | Cut / trapped / self-cross sends you to your nearest own tile instead of the original spawn |
| 21 | Space pauses and resumes |
