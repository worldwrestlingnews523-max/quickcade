// Draws the app icon from a template's text art and writes it as a PNG.
import { deflateSync } from 'node:zlib';

const LETTERS = { a: 'hero', b: 'danger', c: 'reward', w: 'ink', i: 'bg' };
const SAFE_AREA = 0.6; // phones may crop icons to a circle, so keep to the middle

const toRgb = (hex) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

export function iconPng(rows, colors, size) {
  const columns = Math.max(...rows.map((row) => row.length));
  const cell = Math.floor((size * SAFE_AREA) / Math.max(columns, rows.length));
  const left = Math.floor((size - columns * cell) / 2);
  const top = Math.floor((size - rows.length * cell) / 2);
  // "i" means "see-through" in a game, but an icon wants it a shade darker.
  const shades = { ...colors, bg: colors.panel };
  const background = toRgb(colors.panel);

  const stride = size * 3 + 1; // one filter byte at the start of each line
  const pixels = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const letter = rows[Math.floor((y - top) / cell)]?.[Math.floor((x - left) / cell)];
      const color = LETTERS[letter] ? toRgb(shades[LETTERS[letter]]) : background;
      pixels.set(color, y * stride + 1 + x * 3);
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2], 8); // 8 bits per channel, RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(pixels, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const check = Buffer.alloc(4);
  check.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, check]);
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
