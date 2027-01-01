// Checks for game rules and level data that can run without a browser.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS as brickLevels } from '../templates/bricks/app/levels.js';
import { canMove, emptyCells, makeTile, slide } from '../templates/merge/app/board.js';
import { LEVELS as platformLevels } from '../templates/platformer/app/levels.js';

const board = (...rows) => rows.flatMap((row, r) =>
  row.flatMap((rank, c) => (rank ? [makeTile(rank, c, r)] : [])));
const ranks = (tiles, size) => {
  const grid = Array.from({ length: size }, () => Array(size).fill(0));
  for (const tile of tiles) grid[tile.row][tile.column] = tile.rank;
  return grid;
};

test('merge: tiles slide and join once per move', () => {
  const start = board([1, 1, 1, 1], [0, 2, 0, 2], [3, 0, 0, 0], [1, 1, 2, 0]);
  const left = slide(start, 'left', 4);
  assert.deepEqual(ranks(left.tiles, 4), [[2, 2, 0, 0], [3, 0, 0, 0], [3, 0, 0, 0], [2, 2, 0, 0]]);
  assert.equal(left.points, 4 + 4 + 8 + 4);
  assert.equal(left.joined.length, 4);
});

test('merge: three in a row join at the end they slide towards', () => {
  const start = board([1, 1, 1], [0, 0, 0], [0, 0, 0]);
  assert.deepEqual(ranks(slide(start, 'left', 3).tiles, 3)[0], [2, 1, 0]);
  assert.deepEqual(ranks(slide(start, 'right', 3).tiles, 3)[0], [0, 1, 2]);
});

test('merge: columns work the same way', () => {
  const start = board([1, 0], [1, 2]);
  assert.deepEqual(ranks(slide(start, 'down', 2).tiles, 2), [[0, 0], [2, 2]]);
  assert.deepEqual(ranks(slide(start, 'up', 2).tiles, 2), [[2, 2], [0, 0]]);
});

test('merge: knows when nothing can move', () => {
  const stuck = board([1, 2], [2, 1]);
  assert.equal(canMove(stuck, 2), false);
  assert.equal(slide(stuck, 'left', 2).moved, false);
  assert.equal(canMove(board([1, 2], [2, 2]), 2), true);
  assert.equal(emptyCells(stuck, 2).length, 0);
});

test('platformer: every level has one start, one end and even rows', () => {
  platformLevels.forEach((rows, number) => {
    const all = rows.join('');
    const name = `level ${number + 1}`;
    assert.equal(all.split('P').length, 2, `${name} needs one P`);
    assert.equal(all.split('F').length, 2, `${name} needs one F`);
    assert.match(all, /^[#=PFoe^.]+$/, `${name} has an unknown tile`);
    assert.equal(new Set(rows.map((row) => row.length)).size, 1, `${name} has uneven rows`);
  });
});

test('bricks: every level is eight wide with known bricks', () => {
  for (const rows of brickLevels) {
    for (const row of rows) assert.match(row, /^[1-3.]{8}$/);
  }
});
