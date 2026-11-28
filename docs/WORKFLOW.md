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
