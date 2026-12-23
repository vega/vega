import tape from 'tape';
import * as vega from 'vega';
import * as interp from '../index.js';
import interpret from '../src/interpret.js';

const names = ['Alpha', 'Alfa', 'Anna', 'Ajax', 'Amber'];
const data = names.map(name => ({name}));

// evaluate an expression once per datum, the way a transform does
function evaluate(expr) {
  const ast = vega.parseExpression(expr);
  return data.map(datum => interpret(ast, {}, {}, datum));
}

tape('Interpreter evaluates a regexp literal independently per datum', t => {
  t.deepEqual(
    evaluate('test(/^A/, datum.name)'),
    [true, true, true, true, true],
    'plain regexp literal'
  );
  t.deepEqual(
    evaluate('test(/^A/g, datum.name)'),
    [true, true, true, true, true],
    'global regexp literal'
  );
  t.deepEqual(
    evaluate('test(/^A/y, datum.name)'),
    [true, true, true, true, true],
    'sticky regexp literal'
  );
  t.deepEqual(
    evaluate('test(/^A/g, datum.name) && test(/a$/g, datum.name)'),
    [true, true, true, false, false],
    'two global regexp literals in one expression'
  );

  t.end();
});

tape('Interpreter matches generated code for regexp literals', t => {
  const expr = 'test(/^A/g, datum.name)';
  const codegen = vega.codegenExpression({
    allowed: ['datum'],
    globalvar: 'global',
    fieldvar: 'datum'
  });
  const {code} = codegen(vega.parseExpression(expr));
  const generated = new Function('datum', 'global', `return (${code});`);

  t.deepEqual(
    evaluate(expr),
    data.map(datum => generated(datum, {})),
    'same result as the generated function'
  );

  t.end();
});

tape('Interpreter filters a dataset with a global regexp literal', async t => {
  const spec = {
    data: [{
      name: 'table',
      values: data,
      transform: [{type: 'filter', expr: 'test(/^A/g, datum.name)'}]
    }]
  };

  const runtime = vega.parse(spec, null, {ast: true});
  const view = new vega.View(runtime, {
    expr: interp.expressionInterpreter,
    renderer: 'none'
  }).finalize();

  await view.runAsync();

  t.deepEqual(view.data('table').map(d => d.name), names, 'all rows pass the filter');
  t.end();
});

tape('Interpreter drops toJSON as an object key', t => {
  const run = expr => interpret(vega.parseExpression(expr), {}, {}, {});
  const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // eslint-disable-next-line no-console
  const error = console.error;
  const messages = [];
  // eslint-disable-next-line no-console
  console.error = msg => messages.push(msg);
  let unquoted, quoted, mixed, similar;
  try {
    // `toJSON` is not an Object.prototype member, so it is not covered by the
    // derived set and is listed explicitly. It is dropped quoted and unquoted alike.
    unquoted = run('{toJSON: 1}');
    quoted = run('{"toJSON": 1}');
    mixed = run('{a: 1, toJSON: 2}');
    similar = run('{toJSON_: 1, tojson: 2}');
  } finally {
    // eslint-disable-next-line no-console
    console.error = error;
  }

  t.notOk(hasOwn(unquoted, 'toJSON'), 'unquoted key is dropped');
  t.notOk(hasOwn(quoted, 'toJSON'), 'quoted key is dropped');
  t.deepEqual(mixed, {a: 1}, 'other keys are kept');
  t.equal(messages.length, 3, 'each dropped key is reported');

  // Similarly named keys are unaffected.
  t.deepEqual(similar, {toJSON_: 1, tojson: 2});

  t.end();
});
