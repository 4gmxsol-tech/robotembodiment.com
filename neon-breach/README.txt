NEON BREACH - 3D first-person shooter prototype (browser)

HOW TO RUN
The game uses ES modules, so it needs a local server (double-clicking index.html will not work):

  cd this-folder
  python3 -m http.server 8765

Then open http://localhost:8765 in Chrome, Edge or Firefox and click "CLICK TO PLAY".

Any static file server works (npx serve, nginx, GitHub Pages, Netlify, etc.).

CONTROLS
  WASD      move
  Mouse     aim
  Click     fire
  R         reload
  1 / 2     switch rifle / shotgun
  Shift     sprint
  Space     jump
  Esc       release the mouse

FEATURES
  - Low-poly 3D arena (Three.js), procedural textures, night sky, fog, shadows
  - Two weapons (rifle + shotgun) with bob, recoil, reload and switch animations, muzzle flash
  - Two enemy types: ranged "grunt" and melee "scout", with walk and death animations
  - Waves, score, health/ammo pickups, tracers, hit sparks, bullet decals
  - HUD: health bar, ammo, wave, score, crosshair, hit marker, damage vignette
  - Synthesized sound effects (WebAudio, no audio files needed)
  - Everything is generated in code - no external art assets

FILES
  index.html        page + HUD + menu overlay
  game.js           all game logic
  lib/              Three.js r187 (MIT license, see lib/LICENSE-three)

DEMO MODE (for screenshots)
  Add a hash to the URL to load a scripted scene without pointer lock:
  http://localhost:8765/index.html#demo=combat   (or idle, shotgun, reload)
