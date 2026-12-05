import tape from 'tape';
import {isPattern, normalizePatternSpec, patternKey} from '../build/index.js';
import {registry} from '../build/registry.js';

const normalize = def => normalizePatternSpec({pattern: def});

tape('isPattern detects pattern fills', t => {
  t.ok(isPattern({pattern: {name: 'crosshatch'}}));
  t.notOk(isPattern({pattern: 'crosshatch'}), 'pattern must be an object');
  t.notOk(isPattern({gradient: 'linear'}));
  t.notOk(isPattern('steelblue'));
  t.notOk(isPattern(null));
  t.end();
});

tape('normalizePatternSpec resolves a built-in pattern with defaults', t => {
  const entry = registry.get('crosshatch');
  t.deepEqual(normalize({name: 'crosshatch'}), {
    shape: entry.shape,
    tileSize: 10,
    fill: undefined,
    stroke: '#000',
    strokeWidth: 1,
    background: undefined,
    origin: 'view',
    repeat: true,
    scale: 1,
    shapeRendering: undefined
  });
  t.end();
});

tape('normalizePatternSpec does not modify its input', t => {
  const input = {pattern: {name: 'crosshatch', foreground: 'red', scale: 2}};
  const before = JSON.stringify(input);
  normalizePatternSpec(input);
  t.equal(JSON.stringify(input), before);
  t.end();
});

tape('normalizePatternSpec resolves names without regard to case', t => {
  t.deepEqual(normalize({name: 'CrossHatch'}), normalize({name: 'crosshatch'}));
  t.end();
});

tape('normalizePatternSpec resolves named patterns only', t => {
  t.equal(normalize({}), null, 'no name');
  t.equal(normalize({name: 'no-such-pattern'}), null, 'unknown name');
  t.equal(normalize({name: ''}), null, 'empty name');
  t.equal(normalize({name: 42}), null, 'non-string name');
  t.equal(normalize({name: 'constructor'}), null, 'inherited property name');
  t.equal(normalize({shape: 'M0,0 L10,10'}), null, 'inline shape');
  t.equal(normalize({rule: {angle: 45}}), null, 'inline rule');
  t.equal(normalize({url: 'data:image/png;base64,AAAA'}), null, 'image');
  t.equal(normalizePatternSpec(null), null);
  t.equal(normalizePatternSpec('crosshatch'), null);
  t.end();
});

tape('normalizePatternSpec keeps built-in geometry and paints fixed', t => {
  const base = normalize({name: 'circles'});
  const spec = normalize({
    name: 'circles', shape: 'M0,0Z', tileSize: 20, fill: 'red', stroke: 'blue'
  });
  t.deepEqual(spec, base);
  t.end();
});

tape('normalizePatternSpec applies foreground to declared paints only', t => {
  const stripe = normalize({name: 'diagonal-stripe', foreground: 'red'});
  t.equal(stripe.stroke, 'red', 'stroked pattern: stroke');
  t.equal(stripe.fill, undefined, 'stroked pattern: no fill');

  const circles = normalize({name: 'circles', foreground: 'red'});
  t.equal(circles.fill, 'red', 'filled pattern: fill');
  t.equal(circles.stroke, undefined, 'filled pattern: no stroke');

  const houndstooth = normalize({name: 'houndstooth', foreground: 'red'});
  t.equal(houndstooth.fill, 'red', 'filled and stroked pattern: fill');
  t.equal(houndstooth.stroke, 'red', 'filled and stroked pattern: stroke');
  t.end();
});

tape('normalizePatternSpec treats transparent paints as absent', t => {
  for (const value of ['transparent', 'none']) {
    const spec = normalize({name: 'houndstooth', foreground: value, background: value});
    t.equal(spec.fill, undefined, `${value} foreground: no fill`);
    t.equal(spec.stroke, undefined, `${value} foreground: no stroke`);
    t.equal(spec.background, undefined, `${value} background`);
  }
  t.equal(normalize({name: 'circles', background: 'pink'}).background, 'pink');
  t.end();
});

tape('normalizePatternSpec defaults origin from repeat', t => {
  const origin = def => normalize({name: 'crosshatch', ...def}).origin;
  t.equal(origin({}), 'view');
  t.equal(origin({repeat: true}), 'view');
  t.equal(origin({repeat: 'x'}), 'mark');
  t.equal(origin({repeat: 'y'}), 'mark');
  t.equal(origin({repeat: false}), 'mark');
  t.equal(origin({repeat: 'x', origin: 'view'}), 'view', 'explicit view');
  t.equal(origin({repeat: true, origin: 'mark'}), 'mark', 'explicit mark');
  t.equal(origin({origin: 'group'}), 'view', 'invalid origin');
  t.end();
});

tape('normalizePatternSpec validates style properties', t => {
  const spec = def => normalize({name: 'crosshatch', ...def});
  t.equal(spec({repeat: 'both'}).repeat, true, 'invalid repeat');
  t.equal(spec({scale: 2}).scale, 2);
  t.equal(spec({scale: 0}).scale, 1, 'zero scale');
  t.equal(spec({scale: -1}).scale, 1, 'negative scale');
  t.equal(spec({scale: Infinity}).scale, 1, 'infinite scale');
  t.equal(spec({scale: '2'}).scale, 1, 'non-numeric scale');
  t.equal(spec({strokeWidth: 3}).strokeWidth, 3);
  t.equal(spec({strokeWidth: 0}).strokeWidth, 0);
  t.equal(spec({strokeWidth: -1}).strokeWidth, 1, 'negative stroke width');
  t.equal(spec({shapeRendering: 'crispEdges'}).shapeRendering, 'crispEdges');
  t.equal(spec({shapeRendering: 1}).shapeRendering, undefined, 'non-string shape rendering');
  t.end();
});

tape('patternKey distinguishes patterns that render differently', t => {
  const key = def => patternKey(normalize(def));
  t.equal(key({name: 'crosshatch'}), key({name: 'Crosshatch'}));
  const keys = [
    {name: 'crosshatch'},
    {name: 'circles'},
    {name: 'crosshatch', foreground: 'red'},
    {name: 'crosshatch', background: 'red'},
    {name: 'crosshatch', strokeWidth: 2},
    {name: 'crosshatch', repeat: 'x'},
    {name: 'crosshatch', origin: 'mark'},
    {name: 'crosshatch', scale: 2},
    {name: 'crosshatch', shapeRendering: 'crispEdges'}
  ].map(key);
  t.equal(new Set(keys).size, keys.length);
  t.end();
});
