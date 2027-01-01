import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { parseArgs } from 'node:util';
import { createGame, slugify } from './create.js';
import { ask, Cancelled, choose, paint, swatch } from './prompts.js';
import { listTemplates } from './templates.js';
import { THEMES } from './themes.js';

const HELP = `
  quickcade: make a web game in one command

  Usage
    quickcade [folder] [options]     make a game; asks for anything you leave out
    quickcade list                   show the games and themes

  Options
    -g, --game <id>       game to start from
    -t, --theme <id>      colours to use
    -n, --title <text>    name of your game
    -y, --yes             do not ask; use defaults for anything left out
    -h, --help            show this help
    -v, --version         show the version

  Example
    quickcade neon-drift --game racer --theme lagoon --title "Neon Drift"
`;

const OPTIONS = {
  game: { type: 'string', short: 'g' },
  theme: { type: 'string', short: 't' },
  title: { type: 'string', short: 'n' },
  yes: { type: 'boolean', short: 'y' },
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'v' },
};

/** Runs the command and returns the exit code. */
export async function run(args) {
  try {
    await main(args);
    return 0;
  } catch (error) {
    if (error instanceof Cancelled) {
      console.log('\n  Cancelled. Nothing was created.\n');
      return 130;
    }
    console.error(`\n  ${paint.red(error.message)}\n`);
    return 1;
  }
}

async function main(args) {
  const { values, positionals } = parseArgs({ args, options: OPTIONS, allowPositionals: true });
  if (values.help) return console.log(HELP);
  if (values.version) {
    const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    return console.log(version);
  }
  if (positionals.length > 1) {
    throw new Error(`Expected one folder but got ${positionals.length}. Put quotes around names with spaces.`);
  }

  const templates = listTemplates();
  if (positionals[0] === 'list') return printList(templates);

  const interactive = process.stdin.isTTY && process.stdout.isTTY && !values.yes;
  if (!interactive && !values.yes && !(positionals[0] && values.game)) {
    throw new Error('This terminal cannot show questions. Add --yes, or pass a folder and --game.');
  }

  // Check what was typed before asking anything else.
  if (values.game) findById(templates, values.game, 'game');
  if (values.theme) findById(THEMES, values.theme, 'theme');

  if (interactive) console.log(`\n  ${paint.bold('quickcade')}  Make a web game in one command.\n`);

  const gameId = values.game ?? (interactive
    ? await choose('Which game do you want to start from?', templates.map((template) => ({
      value: template.id, label: template.name, hint: template.summary,
    })))
    : 'platformer');
  const template = findById(templates, gameId, 'game');

  const themeId = values.theme ?? (interactive
    ? await choose('Pick the colours', THEMES.map((theme) => ({
      value: theme.id, label: theme.name, hint: swatch(theme.colors),
    })))
    : THEMES[0].id);

  const title = values.title ?? (interactive ? await ask('What is your game called?', template.title) : template.title);
  const folder = positionals[0] ?? (interactive ? await ask('Which folder should it go in?', slugify(title)) : slugify(title));

  const made = createGame({ folder, gameId, themeId, title });
  const place = relative(process.cwd(), made.path) || '.';
  console.log(`
  ${paint.green('Done.')} ${paint.bold(made.title)} is in ${paint.bold(place)}

    ${place === '.' ? '' : `cd ${/\s/.test(place) ? `"${place}"` : place}\n    `}npm start

  Then open app/config.js, change a number and save.
`);
}

function findById(list, id, kind) {
  const found = list.find((item) => item.id === id);
  if (!found) throw new Error(`There is no ${kind} called "${id}". Choose from: ${list.map((item) => item.id).join(', ')}.`);
  return found;
}

function printList(templates) {
  const row = (id, text) => `    ${paint.bold(id.padEnd(12))}${text}`;
  console.log([
    '', '  Games', ...templates.map((template) => row(template.id, template.summary)),
    '', '  Themes', ...THEMES.map((theme) => row(theme.id, `${swatch(theme.colors)}  ${theme.name}`)), '',
  ].join('\n'));
}
