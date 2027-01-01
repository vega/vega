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
