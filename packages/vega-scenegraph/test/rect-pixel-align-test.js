import jsdom from 'jsdom';
import tape from 'tape';
import {
  CanvasRenderer, SVGRenderer, SVGStringRenderer, sceneFromJSON, sceneToJSON
} from '../index.js';

function rects(items) {
  return {
    marktype: 'rect',
    items: items.map(item => ({
      width: 5.5, height: 4.5, fill: 'red', pixelAlign: true, ...item
    }))
  };
}

tape('CanvasRenderer aligns shared rect edges in device space', t => {
  const scene = sceneFromJSON({
    marktype: 'group',
    items: [{
      x: 0.25,
      y: 0.25,
      items: [rects([
        {x: 0, y: 0},
        {x: 5.5, y: 0, fill: 'blue'},
        {x: 0, y: 4.5, fill: 'lime'},
        {x: 5.5, y: 4.5, fill: 'yellow'}
      ])]
    }]
  });
  const renderer = new CanvasRenderer().initialize(null, 16, 16, [1, 0.75], 1.5);
  const context = renderer.render(scene).context();
  const pixel = (x, y) => Array.from(context.getImageData(x, y, 1, 1).data);

  t.deepEqual(pixel(9, 7), [255, 0, 0, 255], 'top left at the shared corner');
  t.deepEqual(pixel(10, 7), [0, 0, 255, 255], 'top right at the shared corner');
  t.deepEqual(pixel(9, 8), [0, 255, 0, 255], 'bottom left at the shared corner');
  t.deepEqual(pixel(10, 8), [255, 255, 0, 255], 'bottom right at the shared corner');
  t.equal(pixel(2, 2)[3], 255, 'first pixel inside the snapped grid');
  t.equal(pixel(17, 14)[3], 255, 'last pixel inside the snapped grid');
  t.equal(pixel(18, 14)[3], 0, 'first pixel outside the snapped grid');

  const mark = scene.items[0].items[0];
  t.equal(mark.items[0].width, 5.5, 'scene geometry remains fractional');
  t.equal(mark.items[0].bounds.x2, 5.5, 'scene bounds remain fractional');
  t.end();
});

tape('CanvasRenderer uses the same tie-break for coincident rect edges', t => {
  const scene = sceneFromJSON(rects([
    {x: 0, width: 5.499999999999999},
    {x: 5.5}
  ]));
  const renderer = new CanvasRenderer().initialize(null, 11, 5);
  const context = renderer.render(scene).context();
  t.equal(context.getImageData(5, 2, 1, 1).data[3], 255, 'no gap at the shared edge');

  scene.items.forEach(item => { item.pixelAlign = false; });
  renderer.render(scene);
  t.ok(context.getImageData(5, 2, 1, 1).data[3] < 255, 'default edge antialiasing is unchanged');
  t.end();
});

tape('CanvasRenderer preserves coverage of opted-in subpixel rects', t => {
  const scene = sceneFromJSON(rects([
    {x: 0.1, y: 0, width: 0.3},
    {x: 3, y: 0.1, height: 0.3}
  ]));
  const renderer = new CanvasRenderer().initialize(null, 10, 6);
  const context = renderer.render(scene).context();
  const alpha = (x, y) => context.getImageData(x, y, 1, 1).data[3];

  t.ok(alpha(0, 1) > 0 && alpha(0, 1) < 255, 'preserves fractional width');
  t.ok(alpha(4, 0) > 0 && alpha(4, 0) < 255, 'preserves fractional height');
  renderer.resize(10, 6, null, 4).render(scene);
  t.equal(alpha(1, 4), 255, 'snaps when the backing scale makes the width large enough');
  t.equal(alpha(16, 1), 255, 'snaps when the backing scale makes the height large enough');
  t.end();
});

tape('SVG renderers request crisp edges only for eligible rects', t => {
  const scene = sceneFromJSON(sceneToJSON(rects([
    {},
    {pixelAlign: false},
    {cornerRadius: 1},
    {stroke: 'black'}
  ])));
  const doc = (new jsdom.JSDOM()).window.document;
  const renderer = new SVGRenderer().initialize(doc.body, 12, 12).render(scene);
  const paths = Array.from(doc.querySelectorAll('path'));
  t.deepEqual(paths.map(p => p.getAttribute('shape-rendering')),
    ['crispEdges', null, null, null]);
  t.equal(paths[0].getAttribute('d'), paths[1].getAttribute('d'), 'path coordinates are unchanged');

  const svg = new SVGStringRenderer().initialize(null, 12, 12).render(scene).svg();
  t.equal(svg.match(/shape-rendering="crispEdges"/g)?.length, 1, 'SVG export also opts in');

  const item = scene.items[0];
  item.pixelAlign = false;
  renderer.dirty(item);
  renderer.render(scene);
  t.notOk(paths[0].hasAttribute('shape-rendering'), 'dirty update clears the attribute');
  t.end();
});

tape('SVG renderers preserve antialiasing for rects smaller than an output pixel', t => {
  const scene = sceneFromJSON(rects([{width: 0.75}]));
  const doc = (new jsdom.JSDOM()).window.document;
  const renderer = new SVGRenderer().initialize(doc.body, 12, 12).render(scene);
  const path = doc.querySelector('path');
  t.notOk(path.hasAttribute('shape-rendering'), 'no hint for a narrow rect');
  renderer.resize(12, 12, null, 2).render(scene);
  t.equal(path.getAttribute('shape-rendering'), 'crispEdges', 'hint when rendered larger');

  const svg = new SVGStringRenderer().initialize(null, 12, 12).render(scene).svg();
  t.notOk(svg.includes('shape-rendering'), 'SVG export also preserves coverage at its intrinsic size');
  t.end();
});
