# Contributing

Bug reports, new games and new themes are all welcome.

## Set up

There is nothing to install. With Node.js 20 or newer:

```sh
npm test                                       # run the tests
node bin/quickcade.js ../try --game bricks -y  # make a game and play it
```

Changes to `templates/` only reach games you make afterwards, so make a fresh one to test them.

## Add a theme

Copy a block in `src/themes.js` and change the seven colours. Then play the platformer and the merge puzzle in it. Check that:

- `ink` is easy to read on `bg` and on `panel`
- `hero`, `danger` and `reward` are easy to tell apart

## Add a game

1. Copy `templates/blank` to `templates/your-game`.
2. Edit `template.json`. The `icon` is text art that becomes the app icon: `a` is hero, `b` danger, `c` reward, `w` ink, `i` a hole.
3. Edit `app/config.js`. Keep the `{{title}}`, `{{tagline}}` and `{{slug}}` placeholders.
4. Write `app/game.js`. Extra files in `app/` are picked up automatically.
5. Add the id to `ORDER` in `src/templates.js`, and to the table in `README.md`.

A starter game should:

- be fun within ten seconds and explain itself on the title screen
- play well with keys, a mouse and a thumb
- use only theme colours, so that it works in every theme
- keep its numbers in `config.js`, where beginners will look for them
- use your own characters, names and art

A file in your template replaces the shared file with the same path.

## Code style

Plain JavaScript modules, two-space indents, single quotes and no dependencies. Comments explain why, or help a beginner find their way.
