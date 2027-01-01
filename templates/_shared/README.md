# {{title}}

{{tagline}}

Made with quickcade, starting from the {{template}} game.

## Play it

You need [Node.js](https://nodejs.org) 20 or newer.

```sh
npm start
```

Open the address it prints. The page reloads whenever you save a file.

To try it on your phone, run `npm run phone` and open the second address while on the same Wi-Fi. Installing and offline play need the published version, because browsers only allow them on secure addresses.

## Make it yours

| Change | File |
| --- | --- |
| Speeds, lives, points, title | `app/config.js` |
| Colours | `app/theme.js` |
| Levels, if this game has them | `app/levels.js` |
| Rules and pixel art | `app/game.js` |
| Sounds | `app/engine/sound.js` |

If you change the title, change it in `app/index.html` and `app/manifest.webmanifest` too. If you add a file, add it to the list in `app/sw.js` so it works offline from the first visit.

## The toolbox

Your game is a class with `constructor(g)`, `update(dt)` and `draw(ctx)`. `g` holds everything you need:

| Use | What it does |
| --- | --- |
| `g.input.down('left')` | Is it held? Also `right`, `up`, `down`, `action` |
| `g.input.pressed('action')` | Was it pressed just now? |
| `g.input.steer(x, speed, dt)` | New x after following the keys, mouse or finger |
| `g.input.swipe` | Direction of a swipe, or `null` |
| `g.addScore(10, x, y)` | Add points and float the number up |
| `g.setLives(3)`, `g.setStatus('LEVEL 2')` | Fill in the bar above the game |
| `g.sound.play('coin')` | Play a sound from `engine/sound.js` |
| `g.fx.burst(x, y, color)` | Throw out particles |
| `g.fx.shake(8)`, `g.freeze(0.05)` | Make a hit feel heavy |
| `g.end({ won: true })` | Finish the round |
| `g.colors`, `g.width`, `g.height` | Theme colours and screen size |

## Publish it

**GitHub Pages:** push this folder to a GitHub repository, then choose **Settings > Pages > Source > GitHub Actions**. Each push to `main` publishes the game.

**itch.io:** zip the contents of the `app` folder, upload the zip as an HTML project and tick "This file will be played in the browser".
