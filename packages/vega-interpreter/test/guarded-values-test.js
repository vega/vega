import tape from 'tape';
import * as vega from 'vega';
import {nodeLike, storageLike, windowLike} from '../../../test/fixtures/dom.js';
import {expressionInterpreter} from '../index.js';
import interpret from '../src/interpret.js';

function withSilentError(fn) {
  // eslint-disable-next-line no-console
  const prev = console.error;
  const messages = [];
  // eslint-disable-next-line no-console
  console.error = msg => messages.push(String(msg));
  try {
    return {result: fn(), messages};
  } finally {
    // eslint-disable-next-line no-console
    console.error = prev;
  }
}

function runExpr(expr, {fn = {}, params = {}, datum = {}, event = {}, item = {}} = {}) {
  return interpret(vega.parseExpression(expr), fn, params, datum, event, item);
}

tape('Interpreter guards member, call, literal, and identifier boundaries', t => {
  const el = nodeLike(1, 'el-marker');
  const paths = [
    ['dot member', () => runExpr('datum.target', {datum: {target: el}})],
    ['computed member', () => runExpr('datum["tar" + "get"]', {datum: {target: el}})],
    ['call return', () => runExpr('probe()', {fn: {probe: () => el}})],
    ['identifier', () => runExpr('sig', {params: {$sig: el}})],
    ['literal', () => interpret({type: 'Literal', value: el, raw: 'el'}, {}, {}, {}, {}, {})]
  ];
  for (const [label, exec] of paths) {
    const {result, messages} = withSilentError(exec);
    t.equal(result, undefined, `${label} blocked`);
    t.equal(messages.length, 1, `${label} logs once`);
  }

  const classes = [
    ['globalThis', globalThis],
    ['window', windowLike('win-marker')],
    ['storage', storageLike('store-marker')],
    ['AsyncFunction', (async () => {}).constructor],
    ['eval', eval]
  ];
  for (const [label, target] of classes) {
    t.equal(withSilentError(() => runExpr('datum.target', {datum: {target}})).result, undefined, label);
  }

  let blockedReads = 0;
  const guarded = nodeLike(1, 'el-marker');
  Object.defineProperty(guarded, 'value', {get() { ++blockedReads; return 'unexpected'; }});
  t.throws(() => withSilentError(() => runExpr('datum.value', {datum: guarded})), TypeError);
  t.equal(blockedReads, 0, 'blocked root identifier never invokes getter');

  let reads = 0;
  t.equal(runExpr('datum.v', {datum: {get v() { ++reads; return 42; }}}), 42);
  t.equal(reads, 1, 'member property read once');
  t.throws(() => runExpr('datum.missing.v', {datum: {}}), TypeError, 'undefined target throws');

  const helper = x => x + 1;
  const allowed = [
    ['ordinary function', 'datum.fn', {datum: {fn: helper}}, helper],
    ['function call return', 'probe()', {fn: {probe: () => helper}}, helper],
    ['DOM-like data', 'datum.d.weight', {datum: {d: {nodeType: 2, weight: 5}}}, 5]
  ];
  for (const [label, expr, ctx, expected] of allowed) {
    t.equal(runExpr(expr, ctx), expected, label);
  }
  t.end();
});

tape('Codegen and interpreter filter host objects in View signals while keeping ordinary data', async t => {
  const spec = {
    signals: [
      {name: 'input', value: null},
      {name: 'el', update: 'input ? input.el : null'},
      {name: 'win', update: 'input ? input.win : null'},
      {name: 'store', update: 'input ? input.store : null'},
      {name: 'weight', update: 'input ? input.data.weight : null'}
    ]
  };
  for (const ast of [false, true]) {
    const mode = ast ? 'interpreter' : 'codegen';
    const view = new vega.View(vega.parse(spec, null, ast ? {ast: true} : undefined), {
      renderer: 'none',
      expr: ast ? expressionInterpreter : undefined
    });
    try {
      view.signal('input', {
        el: nodeLike(1, 'el-marker'),
        win: windowLike('win-marker'),
        store: storageLike('store-marker'),
        data: {nodeType: 2, weight: 5}
      });
      await withSilentError(() => view.runAsync()).result;

      const expected = [
        ['el', undefined],
        ['win', undefined],
        ['store', undefined],
        ['weight', 5]
      ];
      for (const [name, value] of expected) {
        t.equal(view.signal(name), value, `${mode}: ${name}`);
      }
    } finally {
      view.finalize();
    }
  }
  t.end();
});
