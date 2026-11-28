# Tile Takeover

An original browser game in the territory-capture genre. Run out of your land, draw a loop,
and get back home to claim everything inside it. Cut other players' trails to send them
home, and take all of their land to knock them out.

## Play online

**▶ https://shivamlohkana.github.io/tile-takover/**

Send that link to friends. For multiplayer, create a room and share the code, or send
`https://shivamlohkana.github.io/tile-takover/?room=YOURCODE` to drop them straight into your room.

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
| Pause / resume | ❚❚ button | **Space** (or Esc / P) |
| Start a solo match | PLAY SOLO button | Enter / Space on the menu |

## Two ways to play

1. **PLAY SOLO:** you against 10 bots, works offline.
2. **MULTIPLAYER:** one person taps **MULTIPLAYER → CREATE ROOM** and gets a 5-letter code like `KUWWU`.
   Friends tap **MULTIPLAYER**, type the code, and tap **JOIN**. Friends can also join halfway through a match.
   Up to 12 people per room, and bots fill the empty spots.

### How multiplayer works

- The **host's browser runs the match**. Everyone else sends only their steering and gets 20 updates a second back.
- Browsers connect directly to each other (WebRTC, via [PeerJS](https://peerjs.com)). The free PeerJS server is only
  used to find the room from the code, so there's **no game server to pay for or run**.
- **Everyone needs internet**, and everyone needs the game itself: either the same files, or (easiest) the same
  website link if you put the folder online (GitHub Pages, Netlify, Render…). A link like `…/index.html?room=KUWWU` opens the
  room directly.
- The host should keep the game tab open and in front, because browsers slow down background tabs.
- A few strict networks (some offices, schools and mobile carriers) block direct connections. If joining fails there, try
  another Wi-Fi or a phone hotspot.
- Optional self-hosted matchmaking: run `npx peerjs --port 9000` and open the game with
  `?peerHost=YOUR-IP&peerPort=9000`.

## What's new in v2

- **10 bots** on a bigger 90×90 map, each with a personality: hunters chase your trail, raiders loop into
  other players' land, builders make big greedy loops. They get bolder as the match goes on.
- **Pixel-art avatars** for boys and girls, based on the reference characters, with a 4-frame run cycle,
  a back view and mirroring.
- **Name + character picker** on the first visit. Change it any time with ✏️ edit on the menu.
- **Knock-outs don't end your game:** you respawn in 3 s with fresh land. (v4 replaced the timer with a
  first-to-100 % rule.)

## Rules

- You always keep running. You only choose the direction.
- When you leave your land you leave a **trail**. Get back to your land to claim the loop and everything inside it, including other players' land.
- If you touch **your own trail**, you lose that trail and go back to base.
- Running through **someone else's trail** sends them back to base. Enclosing them in your loop does the same.
- Take **all** of a player's land and they're knocked out (KO).
- Reach milestones (5, 10, 20 … 100 % of the map) for coins, and spend the coins on new colours.
- **No timer.** The first player to own **100 %** of the map wins.
- When you're knocked out you respawn after 3 s, but only on free land, never on someone else's.
- When your trail gets cut you go back to the **nearest** tile of your own land.
- **Bot difficulty** for solo: Easy (7 slow, careless bots), Medium (9 bots) or Hard (10 fast hunters).
  Multiplayer always uses **Medium** bots.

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
js/net.js               PeerJS wrapper: room codes, connect, chunked messages
js/mirror.js            client-side copy of the host's match (smoothing, prediction)
js/multiplayer.js       rooms, lobby, host->client sync, heartbeat, mid-match join
js/vendor/peerjs.min.js PeerJS 1.5.4 (MIT), bundled so no CDN is needed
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
npm run test:controls         # keys / mouse / Space work after every way back into a match
npm run test:mp               # 3 browsers play one room (needs a local peer server, see the test file)
```

## Roadmap to an app

The game is pure web code, so it can be wrapped without rewriting:

- **Android / iOS:** [Capacitor](https://capacitorjs.com/), with `npx cap add android` and `npx cap add ios`
- **Windows / macOS desktop:** Tauri or Electron, or just "Install app" from Chrome or Edge (PWA)
