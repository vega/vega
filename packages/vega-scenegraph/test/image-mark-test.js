import tape from 'tape';
import jsdom from 'jsdom';
import {canvas, createCanvasHandle} from 'vega-canvas';
import {Bounds, Marks, SVGRenderer, SVGStringRenderer, SceneInternals, sceneFromJSON, setLoadedImage} from '../index.js';
import './__init__.js';

function scene(image) {
  return {
    marktype: 'image',
    items: [{x: 0, y: 0, width: 40, height: 40, url: 'x', image}]
  };
}

function context(calls) {
  return {
    drawImage(img) {
      if (!img.naturalWidth && !img.width) {
        throw new Error('InvalidStateError');
      }
      calls.push(img);
    }
  };
}

tape('Image mark canvas draw should skip broken images', t => {
  const calls = [];
  const img = {complete: true, width: 0, height: 0, naturalWidth: 0, url: 'x'};
  t.doesNotThrow(() => Marks.image.draw(context(calls), scene(img)));
  t.equal(calls.length, 0);
  t.end();
});

tape('Image mark canvas draw should draw loaded images', t => {
  const calls = [];
  const img = {complete: true, width: 20, height: 20, naturalWidth: 20, url: 'x'};
  Marks.image.draw(context(calls), scene(img));
  t.equal(calls.length, 1);
  t.equal(calls[0], img);
  t.end();
});

tape('Image mark ignores non-canvas objects and renders canvas images', t => {
  let invoked = 0;
  const recordCall = () => (++invoked, 10);
  const coercingNumber = {valueOf: recordCall};
  const invalidImages = [
    {toDataURL: recordCall, src: {toString: recordCall}, width: coercingNumber, height: 10, naturalWidth: coercingNumber, complete: true},
    {toDataURL: recordCall, width: 10, height: coercingNumber}
  ];

  const doc = (new jsdom.JSDOM()).window.document;
  const makeScene = (img, size = 10) =>
    sceneFromJSON({marktype: 'image', items: [{x: 0, y: 0, width: size, height: size, image: img}]});

  for (const img of invalidImages) {
    new SVGStringRenderer().initialize(null, 20, 20).render(makeScene(img)).svg();
    doc.body.innerHTML = '';
    new SVGRenderer().initialize(doc.body, 20, 20).render(makeScene(img)).svg();

    Marks.image.bound(new Bounds(), {x: 0, y: 0, height: 10, image: img});
    Marks.image.bound(new Bounds(), {x: 0, y: 0, width: 10, image: img});

    const drawn = [];
    Marks.image.draw(context(drawn), makeScene(img));
    t.equal(drawn.length, 0);
  }
  t.equal(invoked, 0);

  const realCanvas = canvas(4, 4);
  if (realCanvas) {
    for (const img of [realCanvas, createCanvasHandle(realCanvas)]) {
      const svg = new SVGStringRenderer().initialize(null, 20, 20).render(makeScene(img, 4)).svg();
      t.ok(svg.includes('data:image/png;base64,'));

      const drawn = [];
      Marks.image.draw(context(drawn), makeScene(img, 4));
      t.equal(drawn.length, 1);
      t.equal(drawn[0], realCanvas);
    }
  }

  t.end();
});

tape('Image mark bounds use the current image', t => {
  const width = (item, loaded) => {
          const obj = {x: 0, y: 0, ...item};
          if (loaded) setLoadedImage(obj, loaded);
          return Marks.image.bound(new Bounds(), obj).width();
        },
        image = (width, url) => ({complete: true, width, height: 10, url});

  t.equal(width({url: 'a'}, image(20, 'a')), 20, 'loaded image');
  t.equal(width({image: image(30)}, image(20, 'a')), 30, 'encoded image');
  t.equal(width({url: 'a', image: image(30, 'b')}, image(20, 'a')), 20, 'encoded image of another url');
  t.end();
});

tape('Image mark keeps the loaded image off string-named properties', async t => {
  const image = {complete: true, width: 4, height: 4},
        item = {url: 'x'};
  Marks.image.attr(() => {}, item, {loadImage: () => Promise.resolve(image)});
  await null;
  t.deepEqual(Object.keys(item), ['url']);
  t.equal(SceneInternals.loadedImage(item), image);
  t.end();
});
