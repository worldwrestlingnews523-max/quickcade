import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const TEMPLATES_DIR = fileURLToPath(new URL('../templates', import.meta.url));

// Shown in this order; a template that is not listed here goes last.
const ORDER = ['platformer', 'racer', 'shooter', 'bricks', 'merge', 'blank'];
const position = (id) => (ORDER.includes(id) ? ORDER.indexOf(id) : ORDER.length);

export function listTemplates() {
  return readdirSync(TEMPLATES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('_'))
    .map(({ name: id }) => ({
      id,
      ...JSON.parse(readFileSync(join(TEMPLATES_DIR, id, 'template.json'), 'utf8')),
    }))
    .sort((a, b) => position(a.id) - position(b.id) || a.id.localeCompare(b.id));
}

export function getTemplate(id) {
  const template = listTemplates().find((item) => item.id === id);
  if (!template) throw new Error(`There is no game called "${id}".`);
  return template;
}
