import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { iconPng } from './icon.js';
import { getTemplate, TEMPLATES_DIR } from './templates.js';
import { getTheme } from './themes.js';

const TEXT_FILES = new Set(['.js', '.mjs', '.json', '.html', '.css', '.md', '.webmanifest', '.yml', '']);
const ICON_SIZES = [180, 192, 512];

export function slugify(title) {
  const slug = title
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 60).replace(/-+$/, '');
  return slug || 'my-game';
}

/** Write a new game into a folder. The folder must be empty or not exist yet. */
export function createGame({ folder, gameId, themeId, title }) {
  const template = getTemplate(gameId);
  const theme = getTheme(themeId);
  const name = title.replace(/\s+/g, ' ').trim();
  if (!name) throw new Error('Your game needs a title.');

  const path = resolve(folder);
  if (existsSync(path) && readdirSync(path).some((file) => file !== '.git')) {
    throw new Error(`The folder "${folder}" already has files in it. Choose another folder.`);
  }

  // Later entries win, so a template can replace a shared file.
  const files = new Map();
  for (const source of [join(TEMPLATES_DIR, '_shared'), join(TEMPLATES_DIR, template.id)]) {
    for (const file of walk(source)) {
      const target = outputName(relative(source, file));
      if (target !== 'template.json') files.set(target, readFileSync(file));
    }
  }
  for (const size of ICON_SIZES) {
    files.set(`app/icons/icon-${size}.png`, iconPng(template.icon, theme.colors, size));
  }
  files.set('app/theme.js', themeSource(theme));

  const offline = [...files.keys()]
    .filter((file) => file.startsWith('app/') && file !== 'app/sw.js')
    .map((file) => `./${file.slice('app/'.length)}`);
  const fileList = `[\n${['./', ...offline].sort().map((file) => `  '${file}',\n`).join('')}]`;

  const values = {
    title: name,
    tagline: template.tagline,
    slug: slugify(name),
    template: template.name,
    orientation: template.orientation,
    bg: theme.colors.bg,
  };

  for (const [file, contents] of files) {
    const type = extname(file);
    const output = TEXT_FILES.has(type)
      ? fill(contents.toString('utf8'), values, type).replace('__FILES__', () => fileList)
      : contents;
    const target = join(path, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, output);
  }
  return { path, title: name, files: [...files.keys()] };
}

function walk(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

/** Dotfiles are stored with an underscore, because npm drops or renames some of them. */
function outputName(path) {
  return path.split(sep).map((part) => part.replace(/^_(github|gitignore|package\.json)$/, (_, rest) =>
    (rest === 'package.json' ? rest : `.${rest}`))).join('/');
}

/** Replace {{name}} with a value, escaped for the kind of file it lands in. */
function fill(text, values, type) {
  return text.replace(/\{\{(\w+)\}\}/g, (match, name) => {
    if (!(name in values)) throw new Error(`Unknown placeholder ${match}`);
    return escapeFor(type, values[name]);
  });
}

function escapeFor(type, value) {
  if (type === '.html') {
    return value.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  }
  if (type === '.json' || type === '.webmanifest') return JSON.stringify(value).slice(1, -1);
  if (type === '.js' || type === '.mjs') return value.replace(/[\\']/g, '\\$&');
  return value;
}

function themeSource({ name, colors }) {
  const notes = {
    bg: 'background',
    panel: 'large quiet areas',
    dim: 'details that stay in the back',
    ink: 'text and the brightest marks',
    hero: 'the player and main buttons',
    danger: 'anything that hurts',
    reward: 'anything worth grabbing',
  };
  const lines = Object.entries(colors).map(([key, hex]) => `  ${key}: '${hex}', // ${notes[key]}`);
  return `// ${name}. Every colour in the game comes from here. Use six-digit hex codes.\nexport default {\n${lines.join('\n')}\n};\n`;
}
