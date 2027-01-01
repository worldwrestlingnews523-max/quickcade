// Small helpers used by the games.

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const lerp = (from, to, amount) => from + (to - from) * amount;

/** A random number from min up to max. */
export const random = (min, max) => min + Math.random() * (max - min);

/** A random item from a list. */
export const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Do two boxes touch? x and y are the centre of each box; w and h its size. */
export const overlaps = (a, b) =>
  Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;

const channels = (hex) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

/** Blend two "#rrggbb" colours. 0 gives the first, 1 gives the second. */
export function mix(first, second, amount) {
  const to = channels(second);
  const blended = channels(first).map((value, i) => Math.round(lerp(value, to[i], amount)));
  return `#${blended.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

function brightness(hex) {
  const [r, g, b] = channels(hex).map((value) => {
    const part = value / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Whichever of two colours is easier to read on top of a background. */
export function readable(background, first, second) {
  const contrast = (color) => {
    const [low, high] = [brightness(color), brightness(background)].sort((a, b) => a - b);
    return (high + 0.05) / (low + 0.05);
  };
  return contrast(first) >= contrast(second) ? first : second;
}
