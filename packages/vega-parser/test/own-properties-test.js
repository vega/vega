import tape from 'tape';
import {Scope, parse} from 'vega-parser';

tape('Parser reads own scale and projection parameters', t => {
  const scope = new Scope({
    projection: Object.assign(Object.create({extra: 1}), {scale: 100})
  }).parse({
    scales: [Object.assign(Object.create({extra: 2}), {name: 'x', clamp: true})],
    projections: [Object.assign(Object.create({extra: 3}), {name: 'map', type: 'mercator'})]
  });

  t.deepEqual(scope.getScale('x').params, {type: 'linear', domain: undefined, clamp: true});
  t.deepEqual(scope.getScale('map').params, {type: 'mercator', scale: 100});
  t.end();
});

tape('Parser reads own mark and style defaults', t => {
  const config = Object.assign(Object.create({
    lineBreak: '|',
    text: {fontSize: 30}
  }), {
    mark: Object.assign(Object.create({extra: 1}), {opacity: 0.5}),
    style: Object.assign(Object.create({extra: {stroke: 'blue'}}), {
      label: Object.assign(Object.create({extra: 2}), {fill: 'red'})
    })
  });
  const scope = new Scope(config);
  scope.pushState(null, null, null);
  scope.parse({marks: [{type: 'text', style: ['extra', 'label']}]});
  const encode = scope.operators.find(op => op.type === 'encode');

  t.deepEqual(encode.params.encoders.$encode.enter.$output, ['opacity', 'fill']);
  t.end();
});

tape('Parser ignores inherited keys in object expressions and signal checks', t => {
  const layout = Object.assign(Object.create({extra: 1}), {columns: 2});
  const format = Object.assign(Object.create({extra: {signal: 'missing'}}), {type: 'json'});
  const {operators} = parse({layout, data: [{name: 'table', values: [{x: 1}], format}]});
  const viewLayout = operators.find(op => op.type === 'viewlayout');
  const layoutOp = operators.find(op => op.id === viewLayout.params.layout.$ref);
  const input = operators.find(op => op.data?.table?.includes('input'));

  t.equal(layoutOp.update.code, '{"columns":2}');
  t.deepEqual(input.value.$ingest, [{x: 1}]);
  t.equal(input.value.$format.type, 'json');
  t.end();
});

tape('Subscope finalization annotates only its own definitions', t => {
  const parent = new Scope().parse({
    signals: [{name: 'a', value: 1}],
    scales: [{name: 'x'}],
    data: [{name: 'table', values: []}]
  });
  const child = parent.fork().parse({
    signals: [{name: 'b', update: 'a + 1'}],
    scales: [{name: 'y'}],
    data: [{name: 'local', source: 'table'}]
  });
  child.toRuntime();

  t.equal(child.getSignal('a'), parent.getSignal('a'));
  t.equal(parent.getSignal('a').signal, undefined);
  t.equal(parent.getScale('x').scale, undefined);
  t.equal(parent.getData('table').input.data, undefined);
  t.equal(child.getSignal('b').signal, 'b');
  t.equal(child.getScale('y').scale, 'y');
  t.deepEqual(child.getData('local').output.data.local, ['input', 'output']);
  t.end();
});
