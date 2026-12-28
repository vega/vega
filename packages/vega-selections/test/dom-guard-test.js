import tape from 'tape';
import * as vega from '../index.js';
import {nodeLike, windowLike} from '../../../test/fixtures/dom.js';

tape('selectionTuples does not expose DOM values through field paths', t => {
  const win = windowLike('win-marker');
  const el = nodeLike(1, 'el-marker');
  const items = [{datum: {type: 'click', view: win, target: el, a: 1}}];
  const tuples = vega.selectionTuples(items, {fields: [
    {field: 'view.MARKER'}, {field: 'target.MARKER'}, {field: 'a'}
  ]});
  t.deepEqual(tuples[0].values, [undefined, undefined, 1],
    'DOM paths return undefined and data paths resolve');
  t.end();
});

tape('selectionTest does not match DOM values through field paths', t => {
  const win = windowLike('win-marker');
  const el = nodeLike(1, 'el-marker');
  const NAME = 'store';
  const runTest = (field, type, value, datum) => vega.selectionTest.call(
    {context: {data: {[NAME]: {values: {value: [{unit: '', fields: [{field, channel: 'x', type}], values: [value]}]}}}}},
    NAME,
    datum
  );

  const cases = [
    ['enumerated window path', 'view.MARKER', 'E', 'win-marker', {view: win}, false],
    ['range window path', 'view.MARKER', 'R', ['a', 'z'], {view: win}, false],
    ['enumerated node path', 'target.MARKER', 'E', 'el-marker', {target: el}, false],
    ['nested data field', 'a.b', 'E', 2, {a: {b: 2}}, true]
  ];
  for (const [label, field, type, value, datum, expected] of cases) {
    t.equal(runTest(field, type, value, datum), expected, label);
  }
  t.end();
});
