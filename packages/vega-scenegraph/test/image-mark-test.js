import tape from 'tape';
import jsdom from 'jsdom';
import {canvas, createCanvasHandle} from 'vega-canvas';
import {Bounds, Marks, SVGRenderer, SVGStringRenderer, SceneInternals, boundMark, intersect, sceneFromJSON, setLoadedImage} from '../index.js';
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

tape('Image mark rotates the aligned viewport about its anchor', t => {
  const image = {complete: true, width: 10, height: 10},
        item = {
          image, x: 10, y: 30, width: 20, height: 10,
          align: 'right', baseline: 'middle', angle: 90
        },
        calls = [],
        context = {
          save() { calls.push('save'); },
          translate(x, y) { calls.push([x, y]); },
          rotate(a) { calls.push(a); },
          drawImage(...args) { calls.push(args); },
          restore() { calls.push('restore'); }
        },
        attrs = {},
        emit = (key, value) => { attrs[key] = value; };

  Marks.image.attr(emit, item);
  t.equal(attrs.transform, 'translate(10,30) rotate(90) translate(-20,-5)');
  const b = Marks.image.bound(new Bounds(), item);
  t.deepEqual([b.x1, b.y1, b.x2, b.y2].map(Math.round), [5, 10, 15, 30]);

  // The square image is centered in its wider viewport before rotation.
  Marks.image.draw(context, {items: [item]});
  t.deepEqual(calls, ['save', [10, 30], Math.PI / 2, [image, -15, -5, 10, 10], 'restore']);

  item.angle = 0;
  Marks.image.attr(emit, item);
  t.equal(attrs.transform, 'translate(-10,25)');
  t.end();
});

tape('Image mark picking and brush selection respect rotated edges', t => {
  const item = {
          x: 30, y: 30, width: 20, height: 6,
          align: 'center', baseline: 'middle', angle: 45
        },
        bounds = item.bounds = Marks.image.bound(new Bounds(), item),
        scene = {marktype: 'image', items: [item], bounds},
        pick = (x, y) => Marks.image.pick({pixelRatio: 2}, scene, x, y, x, y);

  t.equal(pick(36, 36), item);
  t.equal(pick(35, 29), null);
  t.deepEqual(intersect(scene, new Bounds().set(35, 35, 36, 36)), [item]);
  t.deepEqual(intersect(scene, new Bounds().set(35, 28, 36, 29)), []);
  t.end();
});

tape('Image mark keeps all edges selectable at equivalent quarter turns', t => {
  const corners = [
    [0, 0, 10, 20], [-20, 0, 0, 10],
    [-10, -20, 0, 0], [0, -10, 20, 0]
  ];
  for (let turns = -4; turns <= 4; ++turns) {
    const item = {width: 10, height: 20, angle: turns * 90},
          bounds = item.bounds = Marks.image.bound(new Bounds(), item),
          scene = {marktype: 'image', items: [item], bounds},
          [x1, y1, x2, y2] = corners[(turns + 4) % 4],
          x = (x1 + x2) / 2,
          y = (y1 + y2) / 2;

    const exact = new Bounds().set(x1, y1, x2, y2);
    t.ok(bounds.encloses(exact) && exact.expand(1e-12).encloses(bounds));
    for (const [px, py] of [[x1, y], [x2, y], [x, y1], [x, y2]]) {
      t.equal(Marks.image.pick({pixelRatio: 1}, scene, px, py, px, py), item);
      t.deepEqual(intersect(scene, new Bounds().set(px, py, px, py)), [item]);
    }
  }
  t.end();
});

tape('Image mark keeps the left edge at a full turn', t => {
  const item = {width: 10, height: 10, angle: 360},
        bounds = item.bounds = Marks.image.bound(new Bounds(), item),
        scene = {marktype: 'image', items: [item], bounds};

  t.equal(Marks.image.pick({pixelRatio: 1}, scene, 0, 5, 0, 5), item);
  t.deepEqual(intersect(scene, new Bounds().set(0, 5, 0, 5)), [item]);
  t.end();
});

tape('Image mark includes diagonal edges without selecting nearby outside points', t => {
  for (const angle of [45, -315, 405]) {
    const item = {x: 10, y: 10, width: 10, height: 10, angle},
          bounds = item.bounds = Marks.image.bound(new Bounds(), item),
          scene = {marktype: 'image', items: [item], bounds},
          pick = (x, y) => Marks.image.pick({pixelRatio: 1}, scene, x, y, x, y);

    for (const x of [9, 11]) {
      t.equal(pick(x, 11), item);
      t.deepEqual(intersect(scene, new Bounds().set(x, 11, x, 11)), [item]);
      t.equal(pick(x, 11 - 1e-8), null);
      t.deepEqual(intersect(scene, new Bounds().set(x, 10, x, 11 - 1e-8)), []);
    }
  }
  t.end();
});

tape('Image bounds include a corner touching the selection', t => {
  for (const angle of [30, -330, 390]) {
    const item = {x: 6, y: 0, width: 10, height: 10, angle},
          bounds = item.bounds = Marks.image.bound(new Bounds(), item),
          scene = {marktype: 'image', items: [item], bounds},
          y = 5 * Math.sqrt(3);

    // The bottom left corner is (6 - 10 sin(30°), 10 cos(30°)).
    t.deepEqual(intersect(scene, new Bounds().set(0, 8, 1, 9)), [item]);
    t.equal(Marks.image.pick({pixelRatio: 1}, scene, 1, y, 1, y), item);
    t.deepEqual(intersect(scene, new Bounds().set(0, 8, 1 - 1e-8, 9)), []);
  }
  t.end();
});

tape('Image mark keeps fractional alignment stable across quarter turns', t => {
  for (const angle of [0, 360, -360, 90, 180, 270]) {
    const swap = angle === 90 || angle === 270,
          item = {
            x: -6.4, y: 0, angle,
            width: swap ? 10 : 44.8, height: swap ? 44.8 : 10,
            align: swap ? (angle === 90 ? 'left' : 'right') : 'center',
            baseline: swap ? 'middle' : angle === 180 ? 'bottom' : 'top'
          },
          bounds = item.bounds = Marks.image.bound(new Bounds(), item),
          scene = {marktype: 'image', items: [item], bounds};

    if (angle % 360 === 0) t.equal(bounds.x2, 16);
    else t.ok(bounds.x2 >= 16 && bounds.x2 < 16 + 1e-12);
    t.equal(Marks.image.pick({pixelRatio: 1}, scene, 16, 5, 16, 5), item);
    t.deepEqual(intersect(scene, new Bounds().set(16, 4, 17, 6)), [item]);
  }
  t.end();
});

tape('Image mark keeps fractional anchors on the rotated edge', t => {
  for (const angle of [90, -270, 450]) {
    const item = {x: 0.1, y: 0, width: 10, height: 10, angle},
          bounds = item.bounds = Marks.image.bound(new Bounds(), item),
          scene = {marktype: 'image', items: [item], bounds},
          pick = x => Marks.image.pick({pixelRatio: 1}, scene, x, 5, x, 5);

    t.equal(pick(0.1), item);
    t.deepEqual(intersect(scene, new Bounds().set(0.1, 4, 1, 6)), [item]);
    t.equal(pick(0.1 + 1e-8), null);
    t.deepEqual(intersect(scene, new Bounds().set(0.1 + 1e-8, 4, 1, 6)), []);
  }
  t.end();
});

function imagePicker() {
  const context = {pixelRatio: 1, save() {}, restore() {}, translate() {}},
        renderer = {
          pick(mark, x, y, gx = x, gy = y) {
            return Marks[mark.marktype].pick.call(this, context, mark, x, y, gx, gy);
          }
        };
  return renderer;
}

tape('Image mark includes the edge after translating a group selection', t => {
  const renderer = imagePicker();
  for (const angle of [90, -270, 450]) {
    const item = {x: 0.1, y: 0, width: 10, height: 10, angle},
          scene = sceneFromJSON({
            marktype: 'group',
            items: [{x: 4096.9, items: [{marktype: 'image', items: [item]}]}]
          });

    t.equal(intersect(scene, new Bounds().set(4097, 4, 4098, 6))[0], item);
    t.equal(renderer.pick(scene, 4097, 5), item);
    t.equal(intersect(scene, new Bounds().set(4097 + 1e-8, 4, 4098, 6)).length, 0);
    t.equal(renderer.pick(scene, 4097 + 1e-8, 5), null);
  }
  t.end();
});

tape('Image selection is independent of earlier sibling translations', t => {
  for (const angle of [90, -270, 450, 0]) {
    const item = angle
            ? {x: 0.1, width: 10, height: 10, angle}
            : {width: 0.1, height: 10},
          group = {items: [{marktype: 'image', items: [item]}]},
          other = {
            x: 4096.9,
            items: [{marktype: 'image', items: [{width: 10, height: 10}]}]
          },
          scene = sceneFromJSON({marktype: 'group', items: [other, group]}),
          brush = new Bounds().set(0.1, 4, 1, 6);

    t.equal(intersect(scene, brush)[0], item);
    scene.items.reverse();
    t.equal(intersect(scene, brush)[0], item);
    t.equal(intersect(scene, new Bounds().set(0.1 + 1e-8, 4, 1, 6)).length, 0);
  }
  t.end();
});

tape('Image mark stays selectable when only its enclosing group moves', t => {
  const renderer = imagePicker();
  for (const angle of [90, -270, 450]) {
    const item = {x: 0.1, width: 10, height: 10, angle},
          group = {x: 0, items: [{marktype: 'image', items: [item]}]},
          scene = sceneFromJSON({marktype: 'group', items: [group]}),
          cached = item.bounds.clone();

    for (const x of [4096.9, -4097.1, 0]) {
      group.x = x;
      boundMark(scene);
      const edge = x + 0.1,
            brush = x1 => intersect(scene, new Bounds().set(x1, 4, x1 + 1, 6));

      t.equal(brush(edge)[0], item);
      t.equal(renderer.pick(scene, edge, 5), item);
      t.ok(item.bounds.equals(cached));
      t.equal(renderer.pick(scene, edge - 5, 5), item);
      t.equal(brush(edge - 5)[0], item);
      t.equal(brush(edge + 1e-8).length, 0);
      t.equal(renderer.pick(scene, edge + 1e-8, 5), null);
    }
  }
  t.end();
});
