<div align="center">

# 🧟 Zombie Survival

**A 3D zombie wave survival game that runs in your browser.**

[![Play it](https://img.shields.io/badge/Play_it-in_your_browser-65a30d?style=for-the-badge)](https://yan-12ai.github.io/zombie-survival-3d/)

![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![Three.js](https://img.shields.io/badge/Three.js-000000?style=flat-square&logo=threedotjs&logoColor=white)
![WebGL](https://img.shields.io/badge/WebGL-990000?style=flat-square&logo=webgl&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)

<img src="docs/gameplay.png" alt="Top-down view of the player fighting zombies at a crossroads" width="850">

</div>

A 3D zombie wave survival game that runs in the browser. It's made with plain JavaScript (ES modules), Three.js / WebGL, HTML and CSS, with no build step.

You're in the middle of a crossroads at night and zombies keep coming from every side. Every wave has more of them, they get faster, and tougher zombies show up. You unlock better guns the longer you survive.

## Controls

| Key | Action |
| --- | --- |
| `W` `A` `S` `D` / arrow keys | move |
| mouse | aim |
| click / `Space` | shoot (hold to keep firing) |
| `1`-`4`, `Q`, mouse wheel | switch gun |
| `P` / `Esc` | pause |
| `Enter` / `R` | start / restart |

## Guns

All four guns use the same shooting code. Only their numbers in `weapons.js` are different.

| Gun | Unlocks at | What it's like |
| --- | --- | --- |
| Pistol | wave 1 | accurate |
| SMG | wave 2 | fires very fast, more spread, less damage |
| Shotgun | wave 4 | 7 pellets per shot, short range, lots of knockback |
| Rifle | wave 6 | high damage, each bullet goes through up to 3 zombies |

## Zombies

| Zombie | From wave | |
| --- | --- | --- |
| Walker | 1 | slow |
| Runner | 3 | fast but dies quickly |
| Brute | 5 | big and slow, takes lots of hits, hits hard |

You can choose one of four characters on the menu and the game remembers your choice. Zombies sometimes drop health packs, you get a bonus for clearing a wave, and your high score is saved in the browser.

## How to run it

It uses ES modules and loads 3D model files, so it needs to be served over HTTP. Just opening `index.html` from your files won't work.

```bash
npx serve .            # or: python -m http.server 8000
```

In VS Code you can also right-click `index.html` and choose Open with Live Server. Three.js loads from a CDN, so you need internet the first time.

To run the logic tests (Node 18+, nothing to install):

```bash
npm test
```

## Project structure

```
index.html              import map for Three.js + the HUD and menus
styles.css              UI styles, crosshair, weapon bar
assets/models/          .glb 3D models (CC0)
src/
  main.js               loads models, creates the renderer, starts the game
  Game.js               game loop, states, waves, weapons, collisions
  config.js             all the numbers I can tweak
  weapons.js            gun stats and spread
  waves.js              difficulty for each wave
  input.js              keyboard and mouse
  ui.js                 updates the HUD
  math.js               vector and collision helpers
  entities/             Player, Zombie, Bullet, Pickup (logic only)
  render/
    Assets.js           loads the models with a progress bar
    Renderer.js         draws the game state in 3D every frame
    Actor.js            animated models, switching animations, hit flash
    Environment.js      street, lights, props
    Effects.js          particles (blood, muzzle sparks)
tests/logic.test.js     tests for collisions, AI, difficulty and weapons
```

## How it works

The game logic and the 3D drawing are kept separate. `Game.js` and the entities don't use Three.js at all. The game actually runs on a flat 2D map (960x600 units), and when something happens (a shot, a hit, a kill) it sends an event. The renderer reads the game state every frame and plays animations and effects for those events. I first made this as a 2D canvas game, and because of this split the 3D version uses the same game logic. It also means I can test the logic in Node without a browser.

The game loop uses a fixed timestep. `requestAnimationFrame` draws once per frame, but the game always updates in steps of 1/120 s, so speeds and collisions are the same on a 60 Hz and a 144 Hz screen.

The game is always in one state: `loading -> menu -> playing <-> paused -> gameover`. Each state decides what updates, which keys work and which screen is shown. It pauses automatically if you switch tabs.

Zombie movement uses steering behaviours. Each zombie adds three forces:
1. seek: move towards the player
2. separate: push away from nearby zombies, so they surround you instead of stacking into one blob
3. wander: a small random wobble

For collisions everything is a circle on the ground, and I compare squared distances so there's no `Math.sqrt`. The fastest bullet moves about 8 units per step, which is less than the smallest zombie's radius, so bullets can't skip through a zombie. Rifle bullets remember which zombies they already hit so they don't hit the same one twice.

Some Three.js details:
- Models are loaded once with `GLTFLoader`. Each zombie is a copy made with `SkeletonUtils.clone` because animated models need their own skeleton, and each copy has its own material so it can flash red when hit.
- Animations switch smoothly with `AnimationMixer`. The walk animation speed matches how fast the zombie is actually moving, so the feet don't slide. Dead zombies play a death animation and then sink into the ground.
- Every character model has all the guns, and only the equipped one is shown.
- To aim, I cast a ray from the camera through the mouse onto the ground.
- Particles come from a fixed pool drawn in one draw call, so nothing new gets created while playing. The muzzle flash reuses one light, because adding lights while the game runs made it stutter. Blood decals and bodies are limited.

The HUD and menus are normal HTML on top of the canvas, so the text is sharp and the buttons work with the keyboard. `ui.js` only changes the page when a value actually changes.

## Debugging

Add `?debug` to the URL and you can use `game` and `renderer` in the browser console, for example `game.wave`, `game.player.health = 999` or `game.player.equip('rifle', 6)`.

## Credits

The 3D models are from the [Zombie Apocalypse Kit by Quaternius](https://quaternius.com/packs/zombieapocalypsekit.html) (CC0, public domain). See `assets/models/LICENSE-Quaternius.txt`.

## Things I want to add

- Ammo and reloading
- Obstacles on the street, with A* pathfinding so zombies walk around them
- Sound effects
- Touch controls for phones
