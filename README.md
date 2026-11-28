# Tile Takeover

An original browser game in the territory-capture genre. Run out of your land, draw a loop,
and get back home to claim everything inside it. Cut other players' trails to send them
home, and take all of their land to knock them out.

## Play

**Option 1: just open it.** Double-click `index.html` and it runs in Chrome, Edge or Firefox.
There's no install and no internet needed.

**Option 2: local server** (needed for the install-as-app/offline feature):

```bash
cd tile-takeover
python -m http.server 8080      # or: npx serve .
# open http://localhost:8080
```

In Chrome or Edge you can then use **⋮ → Install Tile Takeover** to get it as a desktop app.

## Controls

| Action | Mouse / touch | Keyboard |
|---|---|---|
| Steer | Press & drag anywhere (floating joystick) | WASD / arrow keys |
| Pause | ❚❚ button | Esc or P |
| Start / restart | PLAY button | Enter / Space |

## What's new in v2

- **10 bots** on a bigger 90×90 map, each with a personality: hunters chase your trail, raiders loop into
  other players' land, builders make big greedy loops. They get bolder as the match goes on.
- **Pixel-art avatars** for boys and girls, based on the reference characters, with a 4-frame run cycle,
  a back view and mirroring.
- **Name + character picker** on the first visit. Change it any time with ✏️ edit on the menu.
- **Timed matches (10 or 12 min):** a knock-out never ends your game. You respawn in 3 s with fresh land.
  Whoever owns the most land when the timer hits 0:00 wins, and the top 4 get bonus coins.

## Rules

- You always keep running. You only choose the direction.
- When you leave your land you leave a **trail**. Get back to your land to claim the loop and everything inside it, including other players' land.
- If you touch **your own trail**, you lose that trail and go back to base.
- Running through **someone else's trail** sends them back to base. Enclosing them in your loop does the same.
- Take **all** of a player's land and they're knocked out (KO).
- Reach milestones (5, 10, 20 … 100 % of the map) for coins, and spend the coins on new colours.
- The match lasts 10 or 12 minutes (pick on the menu). When you're knocked out you respawn.
- Most land when the timer ends wins.

## Project layout

```
index.html              page + UI screens
css/style.css           all styling
js/util.js              helpers (colours, random, time format)
js/config.js            tuning numbers, colours, skins
js/grid.js              map data + loop-fill (claim) algorithm
js/player.js            player model
js/effects.js           particles & floating text
js/bot.js               bot AI
js/game.js              rules: trails, cutting, capture, KOs, milestones
js/input.js             joystick + keyboard
js/sprites.js           pixel-art boy/girl characters + run animation
js/render.js            pseudo-3D canvas renderer + camera
js/audio.js             synthesized sound effects (WebAudio)
js/storage.js           best / coins / streak / skins / records (localStorage)
js/ui.js                HUD + menus
js/main.js              app boot + main loop
manifest.webmanifest    PWA manifest
sw.js                   offline cache (service worker)
tests/                  unit + browser smoke tests
docs/WORKFLOW.md        analysis of the reference video + build plan
```

## Tests

```bash
npm test                      # capture + headless bot simulation tests
npm run test:browser          # plays the game in headless Chromium (npm i first)
```

## Roadmap to an app

The game is pure web code, so it can be wrapped without rewriting:

- **Android / iOS:** [Capacitor](https://capacitorjs.com/), with `npx cap add android` and `npx cap add ios`
- **Windows / macOS desktop:** Tauri or Electron, or just "Install app" from Chrome or Edge (PWA)
