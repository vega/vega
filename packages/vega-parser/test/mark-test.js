import tape from 'tape';
import { extend } from 'vega-util';
import { transforms } from 'vega-dataflow';
import { parse } from '../index.js';
import * as vegaTransforms from 'vega-transforms';

extend(transforms, vegaTransforms);

const markWith = transform => ({
  signals: [{name: 's', value: 0}],
  data: [{name: 'table', values: [{k: 1}]}],
  marks: [{type: 'rect', name: 'm', transform: [transform]}]
});

tape('Parser rejects reserved item properties as mark transform output', t => {
  const lookup = params => markWith({type: 'lookup', from: 'table', key: 'k', fields: ['x'], ...params});

  // output names derived from a field value, not given through "as"
  for (const [transform, pattern, label] of [
    [lookup({values: ['bounds']}), /Illegal property/, 'plain field name'],
    [lookup({values: ['[bounds]']}), /Illegal property/, 'bracketed field name'],
    [lookup({values: [{field: 'bounds', as: ''}]}), /Illegal property/, 'empty "as" falls back to the field name'],
    [lookup({values: [{expr: 'datum.bounds'}]}), /Invalid output field/, 'expression without a field'],
    [lookup({values: [{signal: 's'}]}), /cannot be signals/, 'signal-valued entry'],
    [lookup({values: {signal: 's'}}), /cannot be signals/, 'signal-valued parameter'],
    [markWith({type: 'joinaggregate', groupby: ['_svg']}), /Illegal property/, 'underscored groupby field'],
    [markWith({type: 'joinaggregate', groupby: [{signal: 's'}]}),
     /cannot be signals/, 'signal-valued groupby entry']
  ]) {
    t.throws(() => parse(transform), pattern, label);
  }

  // explicit output names keep working
  for (const [transform, label] of [
    [markWith({type: 'formula', expr: '1', as: 'x'}), 'explicit "as"'],
    [markWith({type: 'joinaggregate', groupby: ['datum.k', {field: 'x', as: 'y'}]}),
     'dotted field path with "as"'],
    [lookup({values: ['k', {field: 'bounds', as: 'b'}]}), 'entry-level "as" override'],
    [lookup({values: ['bounds'], as: ['b']}), 'parameter-level "as" override']
  ]) {
    t.doesNotThrow(() => parse(transform), label);
  }
  t.end();
});

tape('Parser validates output fields of custom transforms on marks', t => {
  function CustomOut() {}
  CustomOut.Definition = {
    type: 'customout',
    metadata: {modifies: true},
    params: [{name: 'groupby', type: 'field', array: true, output: true}]
  };
  transforms.customout = CustomOut;

  const customout = groupby => markWith({type: 'customout', groupby});
  for (const [groupby, pattern] of [
    [['bounds'], /Illegal property/],
    [[{field: 'bounds'}], /Illegal property/],
    [[{signal: 's'}], /cannot be signals/],
    [[{expr: 'datum.a'}], /Invalid output field/],
    [[null], /Invalid output field/]
  ]) {
    t.throws(() => parse(customout(groupby)), pattern, JSON.stringify(groupby));
  }
  for (const groupby of [['k'], [{field: 'k', as: 'g'}]]) {
    t.doesNotThrow(() => parse(customout(groupby)), JSON.stringify(groupby));
  }
  delete transforms.customout;
  t.end();
});

tape('Parser flags mark data sets', t => {
  const roles = parse(markWith({type: 'formula', expr: '1', as: 'x'})).operators
    .filter(op => op.data)
    .map(op => op.data);
  t.equal(roles.filter(data => data.m && data.m.includes('mark')).length, 1);
  // ordinary data sets do not carry the mark role
  t.notOk(roles.some(data => data.table && data.table.includes('mark')));
  t.end();
});

tape('Parser parses Vega specs with marks', t => {
  const spec = {
    'signals': [
      { 'name': 'color', 'value': 'steelblue' }
    ],
    'data': [
      {
        'name': 'table',
        'values': [{'x': 0.5}]
      }
    ],
    'scales': [
      {
        'name': 'xscale',
        'domain': [0, 1],
        'range': [0, 500]
      }
    ],
    'marks': [
      {
        'type': 'rect',
        'from': {'data': 'table'},
        'key': 'k',
        'sort': {'field': ['x', 'y']},
        'encode': {
          'enter': {
            'fill': {'signal': 'color'},
            'height': {'field': {'parent': 'h'}},
            'y': {'value': 0},
            'x1': {'scale': 'xscale', 'value': 0}
          },
          'update': {
            'x2': {'scale': 'xscale', 'field': 'x'}
          }
        }
      }
    ]
  };

  const dfs = parse(spec);

  t.equal(dfs.operators.length, 26);

  t.end();
});

tape('Parser coerces signal mark clip to boolean while preserving path and sphere clip', t => {
  const clipCode = (spec, pattern) =>
    parse(spec).operators.find(op => op.update?.code?.includes(pattern))?.update.code;

  t.equal(
    clipCode({signals: [{name: 'fn', value: true}], marks: [{type: 'rect', clip: {signal: 'fn'}}]}, 'fn'),
    '(!(!_["$fn"]))'
  );
  t.ok(clipCode({marks: [{type: 'rect', clip: {path: 'M0,0L10,10'}}]}, 'pathShape'));
  t.ok(clipCode({projections: [{name: 'proj', type: 'mercator'}], marks: [{type: 'rect', clip: {sphere: 'proj'}}]}, 'geoShape'));

  t.end();
});
