import tape from 'tape';
import { dotbin } from '../index.js';

tape('dotbin compares the current heights of adjacent stacks', t => {
  // A transfer in either direction can already balance the next pair.
  function heights(data) {
    const counts = new Map();
    for (const x of dotbin(data, 1, true)) {
      counts.set(x, (counts.get(x) || 0) + 1);
    }
    return Array.from(counts);
  }

  t.deepEqual(
    heights([0, 1, 1, 1, 1, 1, 2, 2, 2]),
    [[0, 3], [1, 3], [2, 3]]
  );
  t.deepEqual(
    heights([0, 0, 0, 0, 0, 1, 2, 2]),
    [[0, 3], [1, 2], [2, 3]]
  );

  // The odd dot stays on the right. A gap starts a new chain.
  t.deepEqual(
    heights([0, 0, 0, 0, 1, 2, 3, 3, 3, 3, 5, 6, 6, 6]),
    [[0, 2], [1, 2], [2, 3], [3, 3], [5, 2], [6, 2]]
  );
  t.end();
});

tape('dotbin calculates dot plot bin positions', t => {
  const data = [1, 1, 2, 3, 4, 5, 6];
  t.deepEqual(
    Array.from(dotbin(data, 0.5)),
    data
  );
  t.deepEqual(
    Array.from(dotbin(data, 1.5)),
    [1.5, 1.5, 1.5, 3.5, 3.5, 5.5, 5.5]
  );
  t.deepEqual(
    Array.from(dotbin(data, 10)),
    [3.5, 3.5, 3.5, 3.5, 3.5, 3.5, 3.5]
  );

  t.deepEqual(
    Array.from(dotbin(data, 2.0, false)), // no smoothing
    [1.5, 1.5, 1.5, 3.5, 3.5, 5.5, 5.5]
  );
  // Both comparisons see a 3-to-2 split and move one dot right.
  t.deepEqual(
    Array.from(dotbin(data, 2.0, true)), // smoothing
    [1.5, 1.5, 3.5, 3.5, 5.5, 5.5, 5.5]
  );

  t.end();
});

tape('dotbin preserves input order when smoothing taller stacks on the right', t => {
  t.deepEqual(
    Array.from(dotbin([0, 1, 1.1, 1.2], 1, true)),
    [0, 0, 1.1, 1.1]
  );
  t.deepEqual(
    Array.from(dotbin([0, 1, 1, 1, 2, 2, 2, 2, 2], 1, true)),
    [0, 0, 1, 1, 1, 2, 2, 2, 2]
  );
  t.end();
});

tape('dotbin handles empty input', t => {
  t.deepEqual(Array.from(dotbin([], 1)), []);
  t.deepEqual(Array.from(dotbin([], 1, true)), []);
  t.deepEqual(Array.from(dotbin([], 1, false, d => d.v)), []);
  t.end();
});
