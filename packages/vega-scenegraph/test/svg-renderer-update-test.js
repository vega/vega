import tape from 'tape';
import {Gradient, SVGRenderer, sceneFromJSON} from '../index.js';
import jsdom from 'jsdom';

const doc = (new jsdom.JSDOM()).window.document;

function container() {
  const el = doc.createElement('div');
  doc.body.appendChild(el);
  return el;
}

// root group mark > one group item > rect mark with three bars + symbol mark
function barScene() {
  return sceneFromJSON({
    marktype: 'group',
    items: [{
      x: 0, y: 0, width: 200, height: 100,
      items: [
        {
          marktype: 'rect',
          name: 'bars',
          items: [
            {x: 10, y: 10, width: 20, height: 50, fill: 'steelblue'},
            {x: 40, y: 10, width: 20, height: 60, fill: 'steelblue'},
            {x: 70, y: 10, width: 20, height: 70, fill: 'steelblue'}
          ]
        },
        {
          marktype: 'symbol',
          name: 'dots',
          items: [{x: 150, y: 50, size: 25, fill: 'black'}]
        }
      ]
    }]
  });
}

function barMark(scene) {
  return scene.items[0].items[0];
}

function barNodes(el) {
  return Array.from(el.querySelectorAll('g.mark-rect > path'));
}

// resolve the element referenced by a fill="url(...#id)" attribute
function fillRef(el, fill) {
  const m = /#([^)]+)\)$/.exec(fill || '');
  return m ? el.querySelector(`[id="${m[1]}"]`) : null;
}

// resolve the gradient painting a fill="url(...)" reference, following
// through an intermediate paint server (e.g., a pattern) if present
function fillGradient(el, fill) {
  let node = fillRef(el, fill);
  if (node && !/Gradient$/.test(node.tagName)) {
    const inner = node.querySelector('[fill^="url("]');
    node = inner ? fillRef(el, inner.getAttribute('fill')) : null;
  }
  return node;
}

tape('SVGRenderer updates dirty items in place', t => {
  const el = container(),
        scene = barScene(),
        bars = barMark(scene).items,
        r = new SVGRenderer().initialize(el, 200, 100).render(scene),
        before = barNodes(el);

  t.equal(before.length, 3);

  bars[1].fill = 'firebrick';
  bars[1].width = 40;
  r.dirty(bars[1]);
  r.render(scene);

  const after = barNodes(el);
  t.equal(after.length, 3);
  t.ok(after.every((node, i) => node === before[i]), 'DOM nodes are reused');
  t.equal(after[1].getAttribute('fill'), 'firebrick');
  t.equal(after[1].getAttribute('d'), 'M40,10h40v60h-40Z');
  t.deepEqual(
    [after[0], after[2]].map(n => n.getAttribute('fill')),
    ['steelblue', 'steelblue'],
    'unmodified items keep their attributes'
  );
  t.end();
});

tape('SVGRenderer removes exiting dirty items from the DOM', t => {
  const el = container(),
        scene = barScene(),
        mark = barMark(scene),
        r = new SVGRenderer().initialize(el, 200, 100).render(scene),
        before = barNodes(el);

  const exiting = mark.items.splice(1, 1)[0];
  exiting.exit = true;
  r.dirty(exiting);
  mark.items[1].fill = 'orange';
  r.dirty(mark.items[1]);
  r.render(scene);

  const after = barNodes(el);
  t.equal(after.length, 2);
  t.equal(after[0], before[0]);
  t.equal(after[1], before[2]);
  t.equal(after[1].getAttribute('fill'), 'orange');
  t.equal(before[1].parentNode, null, 'exited node is detached');
  t.end();
});

tape('SVGRenderer inserts entering dirty items in scene order', t => {
  const el = container(),
        scene = barScene(),
        mark = barMark(scene),
        r = new SVGRenderer().initialize(el, 200, 100).render(scene),
        before = barNodes(el),
        dots = el.querySelector('g.mark-symbol'),
        dot = dots.firstChild;

  const first = {mark, x: 25, y: 5, width: 10, height: 10, fill: 'red'},
        last = {mark, x: 95, y: 5, width: 10, height: 10, fill: 'blue'};
  mark.items.splice(1, 0, first);
  mark.items.push(last);
  r.dirty(first);
  r.dirty(last);
  r.render(scene);

  const after = barNodes(el);
  t.equal(after.length, 5);
  t.equal(after[1].getAttribute('d'), 'M25,5h10v10h-10Z');
  t.equal(after[1].getAttribute('fill'), 'red');
  t.equal(after[4].getAttribute('fill'), 'blue');
  t.deepEqual(
    [after[0], after[2], after[3]], before,
    'existing nodes are kept around the new items'
  );

  // the untouched sibling mark keeps its nodes and position
  t.equal(el.querySelector('g.mark-symbol'), dots);
  t.equal(dots.firstChild, dot);
  t.equal(dots.previousSibling, el.querySelector('g.mark-rect'));
  t.end();
});

tape('SVGRenderer reorders DOM nodes when a dirty item changes zindex', t => {
  const el = container(),
        scene = barScene(),
        mark = barMark(scene),
        b = mark.items[1],
        r = new SVGRenderer().initialize(el, 200, 100).render(scene),
        paths = () => barNodes(el).map(n => n.getAttribute('d')),
        [da, db, dc] = paths();

  b.zindex = 1;
  mark.zdirty = true;
  r.dirty(b);
  r.render(scene);
  t.deepEqual(paths(), [da, dc, db], 'raised item drawn last');

  b.zindex = 0;
  mark.zdirty = true;
  r.dirty(b);
  r.render(scene);
  t.deepEqual(paths(), [da, db, dc], 'original order restored');
  t.end();
});

tape('SVGRenderer updates the shared path of nested marks for dirty points', t => {
  const el = container(),
        scene = sceneFromJSON({
          marktype: 'group',
          items: [{
            items: [{
              marktype: 'line',
              items: [{x: 0, y: 0}, {x: 10, y: 10}, {x: 20, y: 0}, {x: 30, y: 10}]
            }]
          }]
        }),
        line = scene.items[0].items[0],
        r = new SVGRenderer().initialize(el, 100, 100).render(scene),
        paths = () => Array.from(el.querySelectorAll('g.mark-line > path')),
        node = paths()[0];

  t.equal(node.getAttribute('d'), 'M0,0L10,10L20,0L30,10');

  // in-place update of interior points
  line.items[1].y = 50;
  line.items[2].y = 40;
  r.dirty(line.items[1]);
  r.dirty(line.items[2]);
  r.render(scene);
  t.deepEqual(paths(), [node]);
  t.equal(node.getAttribute('d'), 'M0,0L10,50L20,40L30,10');

  // exit of a trailing point re-draws the remaining points
  const gone = line.items.pop();
  gone.exit = true;
  r.dirty(gone);
  r.render(scene);
  t.deepEqual(paths(), [node]);
  t.equal(node.getAttribute('d'), 'M0,0L10,50L20,40');

  // exit of all points removes the path element
  const rest = line.items.splice(0);
  rest.forEach(item => { item.exit = true; r.dirty(item); });
  r.render(scene);
  t.equal(paths().length, 0);
  t.equal(node.parentNode, null);
  t.end();
});

tape('SVGRenderer adds gradient defs when a dirty item gains a gradient fill', t => {
  const el = container(),
        scene = barScene(),
        bar = barMark(scene).items[0],
        r = new SVGRenderer().initialize(el, 200, 100).render(scene);

  t.equal(el.querySelector('defs'), null);

  bar.fill = Gradient([0, 0], [0, 1]).stop(0, 'red').stop(1, 'blue');
  r.dirty(bar);
  r.render(scene);

  const grad = fillRef(el, barNodes(el)[0].getAttribute('fill'));
  t.ok(grad, 'fill references a definition in the svg');
  t.equal(grad.tagName, 'linearGradient');
  t.equal(grad.getAttribute('y2'), '1');
  t.deepEqual(
    Array.from(grad.childNodes).map(s => [s.getAttribute('offset'), s.getAttribute('stop-color')]),
    [['0', 'red'], ['1', 'blue']]
  );
  t.end();
});

tape('SVGRenderer renders radial gradients and removes unused defs', t => {
  const el = container(),
        scene = barScene(),
        bar = barMark(scene).items[0],
        fill = {gradient: 'radial', stops: [{offset: 0, color: 'white'}, {offset: 1, color: 'black'}]};

  bar.fill = fill;
  const r = new SVGRenderer().initialize(el, 200, 100).render(scene),
        radial = fillGradient(el, barNodes(el)[0].getAttribute('fill'));

  t.ok(radial, 'fill resolves to a gradient definition');
  t.equal(radial.tagName, 'radialGradient');
  t.deepEqual(
    ['fx', 'fy', 'fr', 'cx', 'cy', 'r'].map(a => radial.getAttribute(a)),
    ['0.5', '0.5', '0', '0.5', '0.5', '0.5'],
    'default radial geometry'
  );
  t.deepEqual(
    Array.from(radial.childNodes).map(s => s.getAttribute('stop-color')),
    ['white', 'black']
  );

  // full redraw without any gradient fills removes the gradient definition
  bar.fill = 'steelblue';
  r.render(scene);
  t.equal(barNodes(el)[0].getAttribute('fill'), 'steelblue');
  t.equal(radial.ownerSVGElement, null, 'unused gradient detached');
  t.equal(el.querySelector('radialGradient'), null, 'no gradient left in the svg');
  t.end();
});

tape('SVGRenderer removes attributes and styles whose values are cleared', t => {
  const el = container(),
        scene = barScene(),
        bar = barMark(scene).items[0];

  Object.assign(bar, {stroke: 'black', strokeWidth: 2, strokeDash: [4, 2], blend: 'multiply'});
  const r = new SVGRenderer().initialize(el, 200, 100).render(scene),
        node = barNodes(el)[0];

  t.equal(node.getAttribute('stroke'), 'black');
  t.equal(node.getAttribute('stroke-width'), '2');
  t.equal(node.getAttribute('stroke-dasharray'), '4,2');
  t.equal(node.style.getPropertyValue('mix-blend-mode'), 'multiply');

  bar.stroke = null;
  delete bar.strokeWidth;
  delete bar.strokeDash;
  bar.blend = null;
  r.dirty(bar);
  r.render(scene);

  t.equal(node.hasAttribute('stroke'), false);
  t.equal(node.hasAttribute('stroke-width'), false);
  t.equal(node.hasAttribute('stroke-dasharray'), false);
  t.equal(node.style.getPropertyValue('mix-blend-mode'), '');
  t.equal(node.getAttribute('fill'), 'steelblue', 'untouched attribute kept');
  t.end();
});

tape('SVGRenderer draws group stroke in the foreground when strokeForeground is set', t => {
  const el = container(),
        scene = sceneFromJSON({
          marktype: 'group',
          items: [{
            width: 50, height: 40, fill: 'white', stroke: 'black',
            strokeForeground: true, items: []
          }]
        });

  new SVGRenderer().initialize(el, 100, 100).render(scene);

  const [bg, , fg] = el.querySelector('g.mark-group > g').childNodes;
  t.equal(bg.getAttribute('class'), 'background');
  t.equal(bg.getAttribute('fill'), 'white');
  t.equal(bg.hasAttribute('stroke'), false, 'background is not stroked');
  t.equal(fg.getAttribute('class'), 'foreground');
  t.equal(fg.hasAttribute('display'), false, 'foreground is displayed');
  t.equal(fg.getAttribute('stroke'), 'black');
  t.equal(fg.hasAttribute('fill'), false, 'foreground is not filled');
  t.equal(fg.getAttribute('d'), bg.getAttribute('d'), 'same outline');
  t.end();
});

tape('SVGRenderer toggles pixelated rendering for non-smooth images', t => {
  const el = container(),
        scene = sceneFromJSON({
          marktype: 'group',
          items: [{
            items: [{
              marktype: 'image',
              items: [{x: 0, y: 0, width: 10, height: 10, smooth: false}]
            }]
          }]
        }),
        img = scene.items[0].items[0].items[0];

  const r = new SVGRenderer().initialize(el, 100, 100).render(scene),
        node = el.querySelector('g.mark-image > image');

  t.equal(node.style.getPropertyValue('image-rendering'), 'pixelated');

  img.smooth = true;
  r.dirty(img);
  r.render(scene);
  t.equal(node.style.getPropertyValue('image-rendering'), '');
  t.end();
});

tape('SVGRenderer only renders requested mark types', t => {
  const el = container(),
        scene = sceneFromJSON({
          marktype: 'group',
          items: [{
            items: [
              {marktype: 'rect', items: [{x: 0, y: 0, width: 5, height: 5, fill: 'red'}]},
              {marktype: 'symbol', items: [{x: 20, y: 20, size: 25, fill: 'blue'}]}
            ]
          }]
        }),
        r = new SVGRenderer().initialize(el, 100, 100),
        drawn = selector => el.querySelectorAll(selector).length,
        rect = 'g.mark-rect > path',
        symbol = 'g.mark-symbol > path';

  r.render(scene, ['rect']);
  t.equal(drawn(rect), 1);
  t.equal(drawn(symbol), 0, 'excluded mark type is not drawn');

  r.render(scene, ['symbol']);
  t.equal(drawn(rect), 0, 'previously drawn mark type is cleared');
  t.equal(drawn(symbol), 1);

  r.render(scene);
  t.equal(drawn(rect), 1);
  t.equal(drawn(symbol), 1);
  t.end();
});

tape('SVGRenderer resize updates svg geometry and forces a full redraw', t => {
  const el = container(),
        scene = barScene(),
        bars = barMark(scene).items,
        r = new SVGRenderer().initialize(el, 200, 100).render(scene),
        svg = r.canvas();

  bars[0].fill = 'red';
  r.dirty(bars[0]);
  bars[2].fill = 'green'; // not flagged as dirty

  r.resize(300, 150, [10, 20], 2).render(scene);
  t.equal(svg.getAttribute('width'), '600');
  t.equal(svg.getAttribute('height'), '300');
  t.equal(svg.getAttribute('viewBox'), '0 0 300 150');
  t.equal(svg.firstChild.getAttribute('transform'), 'translate(10,20)');
  t.deepEqual(
    barNodes(el).map(n => n.getAttribute('fill')),
    ['red', 'steelblue', 'green'],
    'all items redrawn'
  );

  r.background('pink');
  t.equal(svg.style.getPropertyValue('background-color'), 'pink');
  r.background(null);
  t.equal(svg.style.getPropertyValue('background-color'), '');
  t.equal(r.background(), null);
  t.end();
});
