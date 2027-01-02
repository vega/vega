import tape from 'tape';
import { parse } from '../index.js';

const geojson = {
  'type': 'FeatureCollection',
  'features': [
    {
      'type': 'Feature',
      'properties': {},
      'geometry': {
        'type': 'Point',
        'coordinates': [
          8.547449111938477,
          47.365222618998935
        ]
      }
    }
  ]
};

tape('Parser parses Vega specs with projection', t => {
  const spec = {
    'projections': [
        {
          'name': 'projection',
          'type': 'mercator',
          'fit':  geojson,
          'size': [200, 200]
        }
    ]
  };

  const dfs = parse(spec);

  t.equal(dfs.operators.length, 15);
  t.equal(dfs.operators[10].type, 'projection');
  t.equal(dfs.operators[10].params.fit, geojson);

  t.end();
});

tape('Parser applies projection config only when property is omitted', t => {
  const inherited = parse({
    config: { projection: { clipAngle: 45 } },
    projections: [{ name: 'globe', type: 'orthographic' }]
  });
  const inheritedOp = inherited.operators.find(op => op.type === 'projection');
  t.equal(inheritedOp.params.clipAngle, 45);

  const explicitNull = parse({
    config: { projection: { clipAngle: 45 } },
    projections: [{ name: 'globe', type: 'orthographic', clipAngle: null }]
  });
  const explicitNullOp = explicitNull.operators.find(op => op.type === 'projection');
  t.equal(explicitNullOp.params.clipAngle, null);

  t.end();
});

tape('Parser parses projection extents with nested signals', t => {
  const literal = [[0, 0], [600, 300]];
  const extents = p => p.operators.find(o => o.type === 'projection').params;
  const parseProjection = (projection, config) => parse({
    'signals': [
      {'name': 'left', 'value': 200},
      {'name': 'right', 'value': 600}
    ],
    'projections': [{'name': 'projection', ...projection}],
    'config': {'projection': config}
  });

  // nested arrays that contain signals are combined into a single signal
  const nested = [[{'signal': 'left'}, 100], [{'signal': 'right'}, {'signal': 'left / 2'}]];
  [
    [parseProjection({'clipExtent': nested}), 'clipExtent'],
    [parseProjection({'extent': nested}), 'extent'],
    [parseProjection({}, {'clipExtent': nested}), 'clipExtent']
  ].forEach(([dfs, name]) => {
    const ops = extents(dfs)[name].map(ref => dfs.operators.find(o => o.id === ref.$ref));
    t.deepEqual(
      ops.map(op => op && op.update.code),
      ['[_["$left"],100]', '[_["$right"],(_["$left"] / 2)]']
    );
  });

  // nested arrays without signals are left as-is
  const dfs = parseProjection({'clipExtent': literal, 'extent': [{'signal': '[left, 0]'}, literal[1]]});
  t.deepEqual(extents(dfs).clipExtent, literal);
  t.ok(extents(dfs).extent[0].$ref);
  t.equal(extents(dfs).extent[1][0], 600);

  // unsupported values still raise an error
  t.throws(() => parseProjection({'clipExtent': [[{'signal': 'left'}, {'foo': 1}], [600, 300]]}));

  t.end();
});
