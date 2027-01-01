import tape from 'tape';
import { dotbin } from '../index.js';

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
  t.deepEqual(
    Array.from(dotbin(data, 2.0, true)), // smoothing
    [1.5, 1.5, 3.5, 3.5, 3.5, 5.5, 5.5]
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
