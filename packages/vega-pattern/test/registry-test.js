import tape from 'tape';
import {registry} from '../build/registry.js';

tape('registry defines the built-in patterns', t => {
  t.deepEqual([...registry.keys()], [
    'diagonal-stripe', 'horizontal-stripe', 'vertical-stripe', 'caps',
    'circles', 'crosses', 'crosshatch', 'grid', 'squares', 'nylon', 'waves',
    'woven', 'houndstooth'
  ]);
  t.end();
});

tape('built-in patterns declare geometry, a tile size and a paint', t => {
  for (const [name, entry] of registry) {
    t.ok(/^M/.test(entry.shape), `${name} has a path`);
    t.ok(entry.tileSize > 0, `${name} has a tile size`);
    t.ok(entry.fill || entry.stroke, `${name} has a fill or stroke`);
    t.equal(entry.strokeWidth, entry.stroke ? 1 : undefined, `${name} stroke width`);
  }
  t.end();
});
