// The rules of the puzzle, with no drawing, so they are easy to change or test.
// A board is a list of tiles: { id, rank, column, row }. Two tiles of the same
// rank join into one tile of the next rank.

let nextId = 1;
export const makeTile = (rank, column, row) => ({ id: nextId++, rank, column, row });

const DIRECTIONS = {
  left: { axis: 'column', line: 'row', sign: 1 },
  right: { axis: 'column', line: 'row', sign: -1 },
  up: { axis: 'row', line: 'column', sign: 1 },
  down: { axis: 'row', line: 'column', sign: -1 },
};

/**
 * Slide every tile one way.
 * Returns the new tiles, the tiles that were used up by joining (each with the
 * place it slid to), the points earned, and whether anything moved.
 */
export function slide(tiles, direction, size) {
  const { axis, line, sign } = DIRECTIONS[direction];
  const kept = [];
  const joined = [];
  let points = 0;
  let moved = false;

  for (let lane = 0; lane < size; lane++) {
    const queue = tiles.filter((tile) => tile[line] === lane).sort((a, b) => (a[axis] - b[axis]) * sign);
    let slot = sign > 0 ? 0 : size - 1;
    let previous = null;
    for (const tile of queue) {
      if (previous && !previous.merged && previous.rank === tile.rank) {
        joined.push({ ...tile, [axis]: previous[axis] });
        previous.rank += 1;
        previous.merged = true;
        points += 2 ** previous.rank;
        moved = true;
        continue;
      }
      previous = { ...tile, [axis]: slot, merged: false };
      if (tile[axis] !== slot) moved = true;
      kept.push(previous);
      slot += sign;
    }
  }
  return { tiles: kept, joined, points, moved };
}

export function emptyCells(tiles, size) {
  const taken = new Set(tiles.map((tile) => `${tile.column},${tile.row}`));
  const cells = [];
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      if (!taken.has(`${column},${row}`)) cells.push({ column, row });
    }
  }
  return cells;
}

export function canMove(tiles, size) {
  return Object.keys(DIRECTIONS).some((direction) => slide(tiles, direction, size).moved);
}
