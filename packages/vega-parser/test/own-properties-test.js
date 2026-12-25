import tape from 'tape';
import {Scope, parse} from 'vega-parser';

tape('Parser output is unchanged by inherited spec entries', t => {
  const scale = {name: 'x', clamp: true},
        projection = {name: 'map', type: 'mercator'},
        layout = {columns: 2},
        format = {type: 'json'},
        data = {name: 'table', values: [{x: 1}], format},
        inherit = (object, extra) => Object.assign(Object.create({extra}), object);

  // The runtime retains the input format object. Compare its own data.
  t.deepEqual(structuredClone(parse({
    scales: [inherit(scale, 1)],
    projections: [inherit(projection, 2)],
    layout: inherit(layout, 3),
    data: [{...data, format: inherit(format, {signal: '1'})}]
  })), structuredClone(parse({
    scales: [scale],
    projections: [projection],
    layout,
    data: [data]
  })));
  t.end();
});

tape('DataScope registers indata indices for fields named __proto__', t => {
  const scope = new Scope().parse({data: [{name: 'table', values: []}]});
  scope.getData('table').indataRef(scope, '__proto__');
  const {operators} = scope.toRuntime();
  const index = operators.find(op => op.type === 'tupleindex');

  t.deepEqual(index?.data?.table, ['index:__proto__']);
  t.end();
});
