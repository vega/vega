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

tape('CanvasRenderer skips rect alignment without a callable getTransform', t => {
  const scene = sceneFromJSON(rects([{x: 0.25, pixelAlign: false}]));
  const renderer = new CanvasRenderer().initialize(null, 8, 6);
  const context = renderer.render(scene).context();
  const pixels = () => context.getImageData(0, 0, 8, 6).data;
  const unsnapped = pixels();

  scene.items[0].pixelAlign = true;
  for (const getTransform of [undefined, true]) {
    context.getTransform = getTransform;
    renderer.render(scene);
    t.deepEqual(pixels(), unsnapped, `keeps unsnapped geometry when getTransform is ${getTransform}`);
  }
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

tape('CanvasRenderer aligns only the selected rect axis', t => {
  for (const axis of ['x', 'y']) {
    const items = axis === 'x'
      ? [{y: 0.1, height: 0.3}, {x: 5.5, y: 0.1, height: 0.3}]
      : [{x: 0.1, width: 0.3, height: 5.5}, {x: 0.1, width: 0.3, y: 5.5, height: 5.5}];
    const scene = sceneFromJSON(rects(items.map(item => ({...item, pixelAlign: axis}))));
    const context = new CanvasRenderer().initialize(null, 11, 11).render(scene).context();
    const alpha = p => context.getImageData(axis === 'x' ? p : 0, axis === 'y' ? p : 0, 1, 1).data[3];

    t.ok(alpha(0) > 0 && alpha(0) < 255, `${axis}: preserves the subpixel dimension`);
    t.equal(alpha(5), alpha(0), `${axis}: no seam before the boundary`);
    t.equal(alpha(6), alpha(0), `${axis}: no seam after the boundary`);
  }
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

tape('SVG renderers align only the selected axis, including group offsets', t => {
  const scene = sceneFromJSON({
    marktype: 'group',
    items: [{x: 0.25, y: 0.75, items: [rects([
      {x: 0, y: 0.2, height: 0.3, pixelAlign: 'x'},
      {x: 0.1, y: 0.2, width: 0.3, pixelAlign: 'y'},
      {x: 0.1, y: 0.2, width: 0.3, pixelAlign: 'x'}
    ])]}]
  });
  const origin = [0.25, 0.25];
  const doc = (new jsdom.JSDOM()).window.document;
  const renderer = new SVGRenderer().initialize(doc.body, 12, 12, origin).render(scene);
  const paths = doc.querySelectorAll('.mark-rect path');
  t.equal(paths[0].getAttribute('d'), 'M0.5,0.2h5v0.3h-5Z', 'keeps the original vertical extent');
  t.equal(paths[1].getAttribute('d'), 'M0.1,0h0.3v5h-0.3Z', 'keeps the original horizontal extent');
  t.equal(paths[2].getAttribute('d'), 'M0.1,0.2h0.3v4.5h-0.3Z', 'does not snap a subpixel bin');
  t.notOk(paths[0].hasAttribute('shape-rendering'), 'keeps SVG antialiasing on');
  const svg = new SVGStringRenderer().initialize(null, 12, 12, origin).render(scene).svg();
  t.ok(svg.includes('d="M0.5,0.2h5v0.3h-5Z"'), 'SVG export uses the same path');

  const group = scene.items[0];
  group.x = 0.5;
  renderer.dirty(group);
  renderer.render(scene);
  t.equal(paths[0].getAttribute('d'), 'M0.25,0.2h5v0.3h-5Z', 'a moving group realigns its rects');
  t.end();
});

tape('SVGRenderer refreshes only transform-dependent items when an ancestor moves', t => {
  const scene = sceneFromJSON({
    marktype: 'group',
    items: [{x: 0.25, items: [{
      marktype: 'group',
      items: [{items: [rects([
        {y: 0.2, height: 0.3, pixelAlign: 'x'},
        {width: 0.3, pixelAlign: 'x'},
        {pixelAlign: false}
      ])]}]
    }]}]
  });
  const updates = [];
  class TrackingRenderer extends SVGRenderer {
    _update(mdef, el, item) {
      updates.push(item);
      super._update(mdef, el, item);
    }
  }
  const doc = (new jsdom.JSDOM()).window.document;
  const renderer = new TrackingRenderer().initialize(doc.body, 12, 12, [0.25, 0.25]).render(scene);
  const group = scene.items[0];
  const [aligned] = group.items[0].items[0].items[0].items;
  const path = doc.querySelector('.mark-rect path');

  t.equal(path.getAttribute('d'), 'M0.5,0.2h5v0.3h-5Z', 'initial path uses the ancestor translation');
  updates.length = 0;
  group.x = 0.5;
  renderer.dirty(group);
  renderer.render(scene);
  t.equal(path.getAttribute('d'), 'M0.25,0.2h5v0.3h-5Z', 'moving the ancestor resnaps the path');
  t.equal(updates.length, 2, 'updates only the moved group and the snapped rect');
  t.equal(updates[1], aligned, 'refreshes the transform-dependent descendant');

  aligned.pixelAlign = false;
  renderer.dirty(aligned);
  renderer.render(scene);
  updates.length = 0;
  group.x = 0.75;
  renderer.dirty(group);
  renderer.render(scene);
  t.equal(updates.length, 1, 'turning off alignment clears the transform dependency');
  t.end();
});
