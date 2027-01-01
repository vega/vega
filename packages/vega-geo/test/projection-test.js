import tape from 'tape';
import { Dataflow } from 'vega-dataflow';
import { graticule as Graticule, projection as Projection } from '../index.js';

tape('Projection transform fits parameters to GeoJSON data', t => {
  var df = new Dataflow(),
      gr = df.add(Graticule),
      pr = df.add(Projection, {
        type: 'orthographic',
        size: [500, 500],
        fit: [gr, {type: 'Sphere'}]
      });

  df.run();

  const proj = pr.value;
  t.equal(proj.scale(), 250);
  t.equal(Math.round(proj.translate()[0]), 250);
  t.equal(Math.round(proj.translate()[1]), 250);

  t.end();
});

tape('Projection transform handles fit input with null data', t => {
  var df = new Dataflow(),
      gr = df.add(Graticule),
      pr = df.add(Projection, {
        type: 'orthographic',
        size: [500, 500],
        fit: [[null], gr, {type: 'Sphere'}]
      });

  df.run();

  const proj = pr.value;
  t.equal(proj.scale(), 250);
  t.equal(Math.round(proj.translate()[0]), 250);
  t.equal(Math.round(proj.translate()[1]), 250);

  t.end();
});

tape('Projection transform fits a list of mixed GeoJSON data', t => {
  const point = (x, y) => ({type: 'Point', coordinates: [x, y]}),
        feature = geometry => ({type: 'Feature', geometry}),
        fit = data => {
          const df = new Dataflow(),
                pr = df.add(Projection, {type: 'mercator', size: [500, 500], fit: data});
          df.run();
          return [pr.value.scale(), pr.value.translate()];
        };

  const mixed = [
    feature(point(-40, 10)),
    point(30, -20),
    {type: 'FeatureCollection', features: [feature(point(5, 50)), feature(point(8, 9))]},
    [feature(point(60, 0)), null, point(0, -35)]
  ];
  const features = [[-40, 10], [30, -20], [5, 50], [8, 9], [60, 0], [0, -35]]
    .map(([x, y]) => feature(point(x, y)));

  t.deepEqual(fit(mixed), fit({type: 'FeatureCollection', features}));
  t.end();
});

tape('Projection transform rejects non-string type values', t => {
  let calls = 0;
  const errors = [];
  const df = new Dataflow();
  df.error = e => errors.push(String(e));
  df.add(Projection, {type: {toLowerCase: () => (++calls, 'mercator')}});
  df.run();

  t.equal(calls, 0);
  t.ok(errors.some(e => /Projection type must be a string/.test(e)));
  t.end();
});
