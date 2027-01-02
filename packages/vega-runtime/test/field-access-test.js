import tape from 'tape';
import {Dataflow} from 'vega-dataflow';
import * as transforms from 'vega-transforms';
import {nodeLike, storageLike, windowLike} from '../../../test/fixtures/dom.js';
import * as runtime from '../index.js';

tape('Runtime $field, $key, and $compare accessors omit DOM, global, and function values', t => {
  const df = new Dataflow();
  const ctx = runtime.context(df, transforms);
  const params = ctx.parseParameters({
    f: {$field: 'x.MARKER'},
    k: {$key: 'x.MARKER'},
    c: {$compare: 'x.MARKER', $order: 'ascending'},
    ctor: {$field: 'constructor.constructor'},
    ownCtor: {$field: 'constructor'}
  });

  const datum = {x: {MARKER: 'a'}};
  const omitted = [
    ['element', nodeLike(1, 'el-marker')],
    ['window', windowLike('win-marker')],
    ['storage', storageLike('store-marker')],
    ['globalThis', globalThis]
  ];

  for (const [label, target] of omitted) {
    t.equal(params.f({x: target}), undefined, `$field omits ${label}`);
    t.equal(params.k({x: target}), 'undefined', `$key omits ${label}`);
    t.equal(params.c({x: target}, datum), -1, `$compare treats ${label} as undefined`);
  }

  t.equal(params.ctor({}), undefined, '$field omits inherited function chain');
  t.equal(params.f(datum), 'a', '$field preserves nested data');
  t.equal(params.k(datum), 'a', '$key preserves nested data');
  t.equal(params.c(datum, {x: {MARKER: 'b'}}), -1, '$compare preserves nested data');
  t.equal(params.ownCtor({constructor: 'ok'}), 'ok', '$field preserves own constructor field');
  t.end();
});
