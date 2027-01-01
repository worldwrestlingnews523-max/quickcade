# quickcade

Make a playable web game in one command, then change it into your own.

![The six starter games: platformer, racer, space shooter, brick breaker, merge puzzle and blank canvas](docs/games.png)

quickcade asks what kind of game you want, which colours to use and what to call it. You get a small folder with a finished game in it. It runs in any modern browser, works with keyboard, mouse, touch and gamepad, can be installed like an app, and plays offline.

- **No dependencies.** Neither the tool nor the games it makes install anything else.
- **No build step.** The code you edit is the code that runs.
- **No asset files.** Sprites, levels and letters are drawn with text, and sounds are made in code.

## Quick start

You need [Node.js](https://nodejs.org) 20 or newer and [Git](https://git-scm.com). In a terminal:

```sh
npx github:worldwrestlingnews523-max/quickcade my-game
cd my-game
npm start
```

Open the address it prints. Now open `app/config.js`, change a number and save: the page reloads with your change.

To use the shorter `quickcade` command shown below, clone this repository and run `npm link` once inside it.

## Starter games

| Id | What you get |
| --- | --- |
| `platformer` | Run, jump and stomp through three levels you draw with text |
| `racer` | Weave through traffic and shave past cars for a streak bonus |
| `shooter` | Endless waves of diving moths, with power-ups |
| `bricks` | Bat and ball, four levels, falling bonuses |
| `merge` | Slide the board and join matching tiles |
| `blank` | A square, some dots and a timer, in about 60 lines |

Each one comes in five themes: `afterglow`, `lagoon`, `pocket`, `printshop` and `sherbet`.

## Options

Anything you leave out is asked for.

```sh
quickcade neon-drift --game racer --theme lagoon --title "Neon Drift"
```

| Option | Meaning |
| --- | --- |
| `-g`, `--game` | Starter game |
| `-t`, `--theme` | Colours |
| `-n`, `--title` | Name shown on the title screen |
| `-y`, `--yes` | Ask nothing and use defaults |

`quickcade list` shows every game and theme. quickcade never writes into a folder that already has files in it.

## What changing a game looks like

A level is a picture made of characters:

```js
[
  '......oo............F',
  '.....====........####',
  '.P..........e...#####',
  '##########..#########',
]
```

So is a sprite:

```js
const heart = sprite(['.a.a.', 'aaaaa', '.aaa.', '..a..'], { a: '#ff5a6e' });
```

A game is one class. This is a whole moving player:

```js
export default class Game {
  constructor(g) {
    this.g = g;
    this.x = g.width / 2;
  }

  update(dt) {
    this.x = this.g.input.steer(this.x, 300, dt); // keys, mouse or finger
    if (this.g.input.pressed('action')) this.g.sound.play('jump');
  }

  draw(ctx) {
    ctx.fillStyle = this.g.colors.hero;
    ctx.fillRect(this.x - 16, 200, 32, 32);
  }
}
```

The engine looks after the rest: title and pause screens, score, best score, sound, screen sizes and on-screen buttons. Every game's own README lists the full toolbox.

## Sharing a game

Each game includes a GitHub Actions workflow that publishes it to GitHub Pages when you push. You can also zip its `app` folder and upload it to itch.io. Both are explained in the game's README.

## How this repository is laid out

```
bin/quickcade.js      the command
src/                  questions, themes, icons and file writing
templates/_shared/    the engine, page and tools every game gets
templates/<game>/     one folder per starter game
test/                 run with npm test
```

Want to add a game or a theme? See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[MIT](LICENSE). Games you make with quickcade are yours to share or sell.
