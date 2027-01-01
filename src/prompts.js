// Terminal questions without any dependencies.
import readline from 'node:readline';

export class Cancelled extends Error {}

const useColor = () => process.stdout.isTTY && !process.env.NO_COLOR;
const style = (open, close) => (text) => (useColor() ? `\x1b[${open}m${text}\x1b[${close}m` : text);

export const paint = {
  bold: style(1, 22),
  dim: style(2, 22),
  red: style(31, 39),
  green: style(32, 39),
  cyan: style(36, 39),
};

/** A theme shown as coloured blocks, or as nothing where colour is off. */
export function swatch(colors) {
  if (!useColor()) return '';
  return Object.values(colors).map((hex) => {
    const [r, g, b] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
    return `\x1b[48;2;${r};${g};${b}m   \x1b[0m`;
  }).join('');
}

/** Ask for a line of text. Enter on its own accepts the suggestion. */
export function ask(question, suggestion) {
  return new Promise((resolve, reject) => {
    const reader = readline.createInterface({ input: process.stdin, output: process.stdout });
    let answered = false;
    reader.question(`  ${paint.bold(question)} ${paint.dim(`(${suggestion})`)} `, (answer) => {
      answered = true;
      reader.close();
      resolve(answer.trim() || suggestion);
    });
    reader.on('close', () => {
      if (!answered) reject(new Cancelled());
    });
  });
}

/** Pick one item with the arrow keys. */
export function choose(question, items) {
  return new Promise((resolve, reject) => {
    const { stdin, stdout } = process;
    const labelWidth = Math.max(...items.map((item) => item.label.length)) + 2;
    let current = 0;
    let drawn = 0;

    const draw = () => {
      if (drawn) readline.moveCursor(stdout, 0, -drawn);
      readline.cursorTo(stdout, 0);
      readline.clearScreenDown(stdout);
      const room = (stdout.columns || 80) - labelWidth - 6;
      const lines = items.map((item, i) => {
        const label = item.label.padEnd(labelWidth);
        const isPlain = !item.hint.includes('\x1b');
        const hint = isPlain && item.hint.length > room ? `${item.hint.slice(0, Math.max(0, room - 3))}...` : item.hint;
        return i === current ? `  ${paint.cyan(`> ${label}`)}${hint}` : `    ${label}${isPlain ? paint.dim(hint) : hint}`;
      });
      stdout.write(`  ${paint.bold(question)} ${paint.dim('arrow keys, then Enter')}\n${lines.join('\n')}\n`);
      drawn = lines.length + 1;
    };

    const finish = () => {
      stdin.off('keypress', onKey);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write('\x1b[?25h');
    };

    const onKey = (text, key = {}) => {
      if (key.name === 'escape' || (key.ctrl && key.name === 'c')) {
        finish();
        reject(new Cancelled());
      } else if (key.name === 'return' || key.name === 'enter') {
        readline.moveCursor(stdout, 0, -drawn);
        readline.clearScreenDown(stdout);
        stdout.write(`  ${paint.bold(question)} ${paint.cyan(items[current].label)}\n`);
        finish();
        resolve(items[current].value);
      } else if (key.name === 'up' || key.name === 'k') {
        current = (current - 1 + items.length) % items.length;
        draw();
      } else if (key.name === 'down' || key.name === 'j') {
        current = (current + 1) % items.length;
        draw();
      } else if (Number(text) >= 1 && Number(text) <= items.length) {
        current = Number(text) - 1;
        draw();
      }
    };

    readline.emitKeypressEvents(stdin);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('keypress', onKey);
    stdout.write('\x1b[?25l');
    draw();
  });
}
