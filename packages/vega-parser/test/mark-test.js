import tape from 'tape';
import { parse } from '../index.js';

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
