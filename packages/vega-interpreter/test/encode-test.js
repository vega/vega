import tape from 'tape';
import * as vega from 'vega';
import {expressionInterpreter} from '../index.js';

for (const ast of [false, true]) {
  tape(`encode refuses imputed mark sources (${ast ? 'interpreter' : 'codegen'})`, async t => {
    const errors = [];
    let calls = 0;
    const spec = {
      signals: [
        {name: 'operatorPrototype'},
        {name: 'trigger', value: false},
        {name: 'encoded', on: [{
          events: {signal: 'trigger'},
          update: "encode({mark: {source: data('src')[0]}}, 'enter')"
        }]}
      ],
      data: [{
        name: 'src',
        values: [{
          k: 0,
          env: {
            update() { ++calls; },
            marshall: [].join,
            id: 'imputed',
            rank: 0,
            stamp: -1,
            length: 1,
            text: 'bad'
          }
        }],
        transform: [
          {
            type: 'project',
            fields: ['k', 'env.update', 'env.marshall', 'env.id', 'env.rank',
              'env.stamp', 'env.length', 'env.text'],
            as: ['k', '_update', 'marshall', 'id', 'rank', 'stamp', 'length', '0']
          },
          {
            type: 'impute',
            field: '__proto__',
            key: 'k',
            keyvals: [1],
            groupby: ['_update', 'marshall', 'id', 'rank', 'stamp', 'length', '0'],
            method: 'value',
            value: {signal: 'operatorPrototype'}
          },
          {type: 'filter', expr: 'datum._impute'}
        ]
      }]
    };
    const view = new vega.View(vega.parse(spec, null, {ast}), {
      renderer: 'none',
      expr: ast ? expressionInterpreter : undefined,
      logger: vega.logger(vega.Error, null, (method, level, args) => errors.push(...args))
    });

    try {
      await view.signal('operatorPrototype', vega.Operator.prototype).runAsync();
      t.equal(errors.length, 0);
      t.equal(view.data('src').length, 1);
      const tuple = view.data('src')[0];
      t.equal(Object.getPrototypeOf(tuple), Object.prototype);
      t.ok(Object.hasOwn(tuple, '__proto__'));
      t.equal(tuple.__proto__, vega.Operator.prototype);

      await view.signal('trigger', true).runAsync();
      t.equal(errors.length, 1);
      t.match(errors[0]?.message, /encode item argument must be a scenegraph item/);
      t.equal(calls, 0);
    } finally {
      view.finalize();
    }
  });
}
