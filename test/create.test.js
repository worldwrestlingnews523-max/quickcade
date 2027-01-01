import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createGame, slugify } from '../src/create.js';
import { listTemplates } from '../src/templates.js';
import { THEMES } from '../src/themes.js';

const BIN = fileURLToPath(new URL('../bin/quickcade.js', import.meta.url));
const room = mkdtempSync(join(tmpdir(), 'quickcade-'));
after(() => rmSync(room, { recursive: true, force: true }));

const filesIn = (folder) => readdirSync(folder, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name));
const cli = (...args) => spawnSync(process.execPath, [BIN, ...args], { cwd: room, encoding: 'utf8' });

for (const template of listTemplates()) {
  test(`${template.id}: makes a complete game`, async () => {
    const folder = join(room, template.id);
    createGame({ folder, gameId: template.id, themeId: 'afterglow', title: template.title });
    const files = filesIn(folder);

    for (const file of files.filter((name) => !name.endsWith('.png'))) {
      const text = readFileSync(file, 'utf8').replaceAll(/\$\{\{.*?\}\}/g, '');
      assert.doesNotMatch(text, /\{\{|__FILES__/, `${file} still has a placeholder`);
    }
    for (const file of files.filter((name) => /\.m?js$/.test(name))) {
      execFileSync(process.execPath, ['--check', file]);
    }
    JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
    JSON.parse(readFileSync(join(folder, 'app/manifest.webmanifest'), 'utf8'));
    assert.ok(existsSync(join(folder, '.gitignore')));
    assert.ok(existsSync(join(folder, '.github/workflows/deploy.yml')));

    const { default: config } = await import(pathToFileURL(join(folder, 'app/config.js')));
    assert.equal(config.title, template.title);
    assert.ok(config.tuning && config.controls.keys && config.controls.touch);
  });

  test(`${template.id}: every file is saved for offline play`, () => {
    const app = join(room, template.id, 'app');
    const worker = readFileSync(join(app, 'sw.js'), 'utf8');
    const listed = [...worker.matchAll(/^ {2}'\.\/(.*)',$/gm)].map((match) => match[1]).filter(Boolean);
    const actual = filesIn(app).map((file) => file.slice(app.length + 1).replaceAll('\\', '/')).filter((file) => file !== 'sw.js');
    assert.deepEqual(listed.sort(), actual.sort());
  });
}

test('awkward titles are escaped in every kind of file', async () => {
  const folder = join(room, 'awkward');
  const title = `Joe's "Big" <b>Game</b> \\ & Co`;
  createGame({ folder, gameId: 'blank', themeId: 'lagoon', title });
  const { default: config } = await import(pathToFileURL(join(folder, 'app/config.js')));
  assert.equal(config.title, title);
  assert.equal(JSON.parse(readFileSync(join(folder, 'app/manifest.webmanifest'), 'utf8')).name, title);
  const html = readFileSync(join(folder, 'app/index.html'), 'utf8');
  assert.match(html, /<title>Joe's &quot;Big&quot; &lt;b&gt;Game&lt;\/b&gt; \\ &amp; Co<\/title>/);
});

test('slugs are safe folder names', () => {
  assert.equal(slugify('Neon Drift 2!'), 'neon-drift-2');
  assert.equal(slugify('  Café Noir  '), 'cafe-noir');
  assert.equal(slugify('!!!'), 'my-game');
  assert.equal(slugify('../../etc'), 'etc');
});

test('a folder with files in it is left alone', () => {
  const folder = mkdtempSync(join(room, 'busy-'));
  writeFileSync(join(folder, 'notes.txt'), 'mine');
  assert.throws(
    () => createGame({ folder, gameId: 'blank', themeId: 'lagoon', title: 'Test' }),
    /already has files/,
  );
  assert.deepEqual(readdirSync(folder), ['notes.txt']);
});

test('themes have seven valid colours', () => {
  for (const { id, colors } of THEMES) {
    assert.deepEqual(Object.keys(colors), ['bg', 'panel', 'dim', 'ink', 'hero', 'danger', 'reward'], id);
    for (const hex of Object.values(colors)) assert.match(hex, /^#[0-9a-f]{6}$/);
  }
});

test('the command works without questions', () => {
  const result = cli('from-cli', '--game', 'racer', '--theme', 'sherbet', '--title', 'Fast One', '--yes');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Fast One is in from-cli/);
  assert.match(readFileSync(join(room, 'from-cli/app/theme.js'), 'utf8'), /#ffe2ea/);
});

test('the command explains mistakes', () => {
  const game = cli('x', '--game', 'chess');
  assert.equal(game.status, 1);
  assert.match(game.stderr, /no game called "chess".*platformer/);
  assert.match(cli('x', '--game', 'racer', '--theme', 'beige').stderr, /no theme called "beige"/);
  assert.match(cli().stderr, /cannot show questions/);
  assert.match(cli('two', 'folders').stderr, /Expected one folder/);
  assert.ok(!existsSync(join(room, 'x')));
});
