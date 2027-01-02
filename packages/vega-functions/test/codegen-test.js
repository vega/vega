import tape from 'tape';
import {parseExpression} from 'vega-expression';
import {nodeLike, storageLike, windowLike} from '../../../test/fixtures/dom.js';
import {codeGenerator, functionContext} from '../index.js';

tape('codeGenerator only exposes documented event functions', t => {
  const eventFns = Object.entries(codeGenerator.functions)
    .filter(([, target]) => typeof target === 'string' && target.startsWith('event.vega.'))
    .map(([name]) => name)
    .sort();

  t.deepEqual(eventFns, ['group', 'item', 'x', 'xy', 'y']);
  t.equal(Object.prototype.propertyIsEnumerable.call(functionContext, '_v'), false, '_v is non-enumerable');
  t.throws(() => codeGenerator(parseExpression('_v(1)')), /Unrecognized function: _v/, '_v is not spec-callable');
  t.end();
});

tape('codeGenerator guards host objects and function constructors at runtime', t => {
  const run = (expr, datum = {}) => {
    const {code} = codeGenerator(parseExpression(expr));
    return Function('datum', '_', `return (${code});`).call(functionContext, datum, {});
  };

  const el = nodeLike(1, 'el-marker');
  const paths = [
    ['dot member', () => run('datum.target', {target: el})],
    ['computed member', () => run('datum["tar" + "get"]', {target: el})],
    ['context call', () => run('peek(datum.list)', {list: [el]})]
  ];
  for (const [label, exec] of paths) {
    t.equal(exec(), undefined, `${label} blocked`);
  }

  const classes = [
    ['globalThis', globalThis],
    ['window', windowLike('win-marker')],
    ['storage', storageLike('store-marker')],
    ['AsyncFunction', (async () => {}).constructor],
    ['eval', eval]
  ];
  for (const [label, target] of classes) {
    t.equal(run('datum.target', {target}), undefined, label);
  }

  t.throws(() => run('datum.target.MARKER', {target: el}), TypeError, 'walk past blocked value throws');

  const helper = x => x + 1;
  t.equal(run('datum.fn', {fn: helper}), helper, 'ordinary function permitted');
  t.equal(run('datum.d.weight', {d: {nodeType: 2, weight: 5}}), 5, 'DOM-like data permitted');
  t.end();
});
