// Pixel art and pixel text, both written as plain text in your code.

// ---- Sprites ---------------------------------------------------------------
//
//   const heart = sprite(['.a.a.', 'aaaaa', '.aaa.', '..a..'], { a: '#f55' });
//   drawSprite(ctx, heart, x, y, 3);      // centred on x, y; 3 px per cell
//
// Any character missing from the palette is see-through.

export function sprite(rows, palette) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(...rows.map((row) => row.length));
  canvas.height = rows.length;
  const ctx = canvas.getContext('2d');
  rows.forEach((row, y) => {
    [...row].forEach((cell, x) => {
      if (!palette[cell]) return;
      ctx.fillStyle = palette[cell];
      ctx.fillRect(x, y, 1, 1);
    });
  });
  return canvas;
}

export function drawSprite(ctx, image, x, y, scale = 2, { flip = false } = {}) {
  const width = image.width * scale;
  const height = image.height * scale;
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(image, -width / 2, -height / 2, width, height);
  ctx.restore();
}

// ---- Text ------------------------------------------------------------------
//
// A 5 by 5 pixel font. Each letter is five rows; each row is one base-32
// digit whose five bits are the pixels. "A" is e,h,v,h,h:
//   .###.  #...#  #####  #...#  #...#

const GLYPHS = {
  A: 'ehvhh', B: 'uhuhu', C: 'fgggf', D: 'uhhhu', E: 'vgugv', F: 'vgugg', G: 'fgjhf',
  H: 'hhvhh', I: 'v444v', J: '711he', K: 'hisih', L: 'ggggv', M: 'hrlhh', N: 'hpljh',
  O: 'ehhhe', P: 'uhugg', Q: 'ehlid', R: 'uhuih', S: 'fge1u', T: 'v4444', U: 'hhhhe',
  V: 'hhha4', W: 'hhlrh', X: 'ha4ah', Y: 'ha444', Z: 'v248v',
  0: 'ejlpe', 1: '4c44e', 2: 'u1egv', 3: 'u1e1u', 4: 'iiv22', 5: 'vgu1u', 6: 'eguhe',
  7: 'v1244', 8: 'ehehe', 9: 'ehf1e',
  ' ': '00000', '!': '44404', '?': 'eh604', '.': '00004', ',': '00048', ':': '04040',
  '-': '00e00', '+': '04e40', "'": '44000', '/': '1248g', '&': 'cidid', '#': 'avava', '%': 'pq4bj',
};

const ADVANCE = 6; // five pixels and a gap

function cells(text) {
  const found = [];
  [...text.toUpperCase()].forEach((letter, index) => {
    const glyph = GLYPHS[letter] ?? GLYPHS['?'];
    [...glyph].forEach((digit, y) => {
      const bits = parseInt(digit, 32);
      for (let x = 0; x < 5; x++) {
        if (bits & (16 >> x)) found.push([index * ADVANCE + x, y]);
      }
    });
  });
  return found;
}

export function canSpell(text) {
  return [...text.toUpperCase()].every((letter) => letter in GLYPHS);
}

export function textWidth(text, size = 2) {
  return (text.length * ADVANCE - 1) * size;
}

/** Draw pixel text on the canvas, centred on x and y unless align says otherwise. */
export function drawText(ctx, text, x, y, { size = 2, color = '#fff', align = 'center' } = {}) {
  const width = textWidth(text, size);
  const left = align === 'left' ? x : align === 'right' ? x - width : x - width / 2;
  const top = y - size * 2.5;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (const [cx, cy] of cells(text)) ctx.rect(left + cx * size, top + cy * size, size, size);
  ctx.fill();
}

const svg = (width, height, path) =>
  `<svg viewBox="0 0 ${width} ${height}" style="--cells:${width}" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${path}"/></svg>`;

const square = (x, y) => `M${x} ${y}h1v1h-1z`;

/** Pixel text for the page, as an SVG string. Each item in `lines` is centred. */
export function textSvg(lines) {
  const widths = lines.map((line) => line.length * ADVANCE - 1);
  const width = Math.max(...widths);
  const path = lines.flatMap((line, row) => {
    const indent = Math.floor((width - widths[row]) / 2);
    return cells(line).map(([x, y]) => square(x + indent, y + row * 7));
  });
  return svg(width, lines.length * 7 - 2, path.join(''));
}

/** A small icon for the page from text rows; any "#" is filled. */
export function iconSvg(rows) {
  const path = rows.flatMap((row, y) => [...row].map((cell, x) => (cell === '#' ? square(x, y) : '')));
  return svg(rows[0].length, rows.length, path.join(''));
}
