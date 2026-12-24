import tape from 'tape';
import { registerScale } from 'vega-scale';
import { isClipFunction } from 'vega-scenegraph';
import { geoScale, geoShape, geoTranslate, pathShape } from '../index.js';

tape('geoScale and geoTranslate return projection parameters', t => {
  const projection = registerScale(() => {});
  projection.scale = () => 150;
  projection.translate = () => [320, 180];

  const context = {
    context: {
      scales: {
        projection: { value: projection }
      }
    }
  };

  t.equal(geoScale.call(context, 'projection'), 150);
  t.deepEqual(geoTranslate.call(context, 'projection'), [320, 180]);
  t.equal(geoTranslate.call(context, 'missing'), undefined);
  t.end();
});

tape('pathShape and geoShape register returned clip functions', t => {
  const pathClip = pathShape('M0,0L10,10');
  t.equal(isClipFunction(pathClip), true);
  t.equal(pathClip(null), 'M0,0L10,10');

  let calls = 0;
  const invalidPathClip = pathShape({toString() { ++calls; return 'M0,0'; }});
  t.equal(isClipFunction(invalidPathClip), true);
  t.equal(invalidPathClip(null), '');
  t.equal(calls, 0);

  const geoClip = geoShape.call({context: {scales: {}}}, 'missing', {type: 'Sphere'});
  t.equal(isClipFunction(geoClip), true);
  t.equal(geoClip(null), '');
  t.end();
});
