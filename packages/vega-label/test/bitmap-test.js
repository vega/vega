import tape from 'tape';
import Bitmap from '../src/util/Bitmap.js';

// 37 columns: rows do not align with the 32-bit words backing the bitmap,
// so ranges regularly straddle word boundaries.
const W = 37, H = 4;

// Reference model: a plain boolean grid.
function model() {
  const grid = Array.from({length: H}, () => Array(W).fill(false));
  return {
    fill(x1, y1, x2, y2, v) {
      for (let y = y1; y <= y2; ++y) for (let x = x1; x <= x2; ++x) grid[y][x] = v;
    },
    get: (x, y) => grid[y][x],
    any(x1, y1, x2, y2) {
      for (let y = y1; y <= y2; ++y) for (let x = x1; x <= x2; ++x) if (grid[y][x]) return true;
      return false;
    }
  };
}

function checkPixels(t, bm, m) {
  const bad = [];
  for (let y = 0; y < H; ++y) {
    for (let x = 0; x < W; ++x) {
      if (!!bm.get(x, y) !== m.get(x, y)) bad.push([x, y]);
    }
  }
  t.deepEqual(bad, [], 'get() matches reference for every pixel');
}

function checkRanges(t, bm, m) {
  const bad = [];
  for (const [y1, y2] of [[0, 0], [1, 1], [3, 3], [0, 3], [1, 2]]) {
    for (let x1 = 0; x1 < W; ++x1) {
      for (let x2 = x1; x2 < W; ++x2) {
        if (bm.getRange(x1, y1, x2, y2) !== m.any(x1, y1, x2, y2)) {
          bad.push([x1, y1, x2, y2]);
        }
      }
    }
  }
  t.deepEqual(bad, [], 'getRange() matches reference for all queried ranges');
}

tape('Bitmap set and setRange agree with get and getRange across word boundaries', t => {
  const bm = Bitmap(W, H),
        m = model();

  checkRanges(t, bm, m); // empty bitmap

  [
    [28, 0, 35, 0], // crosses the word 0 / word 1 boundary
    [30, 1, 30, 1], // single pixel via range
    [0, 2, 36, 2],  // full row spanning three words
    [5, 3, 8, 3]
  ].forEach(([x1, y1, x2, y2]) => {
    bm.setRange(x1, y1, x2, y2);
    m.fill(x1, y1, x2, y2, true);
  });
  bm.set(36, 3);
  m.fill(36, 3, 36, 3, true);

  checkPixels(t, bm, m);
  checkRanges(t, bm, m);
  t.end();
});

tape('Bitmap clear and clearRange only unset the targeted pixels', t => {
  const bm = Bitmap(W, H),
        m = model();

  bm.setRange(0, 0, W - 1, H - 1);
  m.fill(0, 0, W - 1, H - 1, true);

  [
    [28, 0, 35, 1], // crosses word boundaries on two rows
    [10, 2, 12, 2], // within a single word
    [0, 3, 36, 3]   // full row spanning three words
  ].forEach(([x1, y1, x2, y2]) => {
    bm.clearRange(x1, y1, x2, y2);
    m.fill(x1, y1, x2, y2, false);
  });
  bm.clear(0, 0);
  bm.clear(31, 2);
  m.fill(0, 0, 0, 0, false);
  m.fill(31, 2, 31, 2, false);

  checkPixels(t, bm, m);
  checkRanges(t, bm, m);
  t.end();
});
