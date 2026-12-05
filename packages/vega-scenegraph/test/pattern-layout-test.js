import tape from 'tape';
import {patternLayout, resolvePattern} from '../src/util/pattern.js';
import {bounds} from './pattern-util.js';

function layout(def, item) {
  const {spec} = resolvePattern({pattern: {name: 'circles', ...def}});
  return patternLayout(spec, item, spec.tileSize * spec.scale);
}

tape('resolvePattern caches the resolved pattern against the fill object', t => {
  const fill = {pattern: {name: 'circles', foreground: 'red'}};
  const before = JSON.stringify(fill);
  const pattern = resolvePattern(fill);

  t.equal(pattern.spec.fill, 'red');
  t.equal(typeof pattern.key, 'string');
  t.equal(resolvePattern(fill), pattern, 'resolved once per fill object');
  t.equal(JSON.stringify(fill), before, 'fill object is not modified');
  t.equal(resolvePattern({pattern: {name: 'circles', foreground: 'red'}}).key, pattern.key,
    'equal fills share a key');
  t.end();
});

tape('resolvePattern returns null for an invalid pattern', t => {
  const fill = {pattern: {name: 'no-such-pattern'}};
  t.equal(resolvePattern(fill), null);
  t.equal(resolvePattern(fill), null, 'cached result');
  t.end();
});

tape('patternLayout tiles from the group origin by default', t => {
  const item = {x: 37, y: 52, bounds: bounds(37, 52, 87, 102)};
  t.deepEqual(layout({}, item), {x: 0, y: 0, width: 10, height: 10});
  t.deepEqual(layout({scale: 2.5}, item), {x: 0, y: 0, width: 25, height: 25});
  t.end();
});

tape('patternLayout tiles from the item for a mark origin', t => {
  const at = item => {
    const {x, y} = layout({origin: 'mark'}, item);
    return [x, y];
  };
  t.deepEqual(at({x: 37, y: 52, bounds: bounds(30, 50, 90, 110)}), [37, 52], 'item position');
  t.deepEqual(at({x: 40, x2: 20, y: 5, y2: 60, bounds: bounds(20, 5, 40, 60)}), [20, 5],
    'lesser of two coordinates');
  t.deepEqual(at({x: 37.4, bounds: bounds(36.9, -0.5, 90.5, 30.5)}), [37.4, 0],
    'a coordinate that is not set is zero');
  t.deepEqual(at({x: -30, x2: 20, y2: 60, bounds: bounds(-30, 0, 20, 60)}), [-30, 0],
    'lesser of an end coordinate and zero');
  t.deepEqual(at({bounds: bounds(12, 34, 50, 60)}), [12, 34], 'bounds when unpositioned');
  t.deepEqual(at({}), [0, 0], 'origin when unbounded');
  t.end();
});

tape('patternLayout spaces a single tile so that no repeat overlaps the item', t => {
  const item = {x: 100, y: 200, bounds: bounds(100, 200, 160, 230)};
  t.deepEqual(layout({repeat: false}, item), {x: 100, y: 200, width: 60, height: 30});
  t.deepEqual(layout({repeat: 'x'}, item), {x: 100, y: 200, width: 10, height: 30});
  t.deepEqual(layout({repeat: 'y'}, item), {x: 100, y: 200, width: 60, height: 10});

  // an item centered on its position extends to both sides of the tile
  const centered = {x: 100, y: 200, bounds: bounds(80, 185, 120, 215)};
  t.deepEqual(layout({repeat: false}, centered), {x: 100, y: 200, width: 30, height: 25});

  const small = {x: 0, y: 0, bounds: bounds(0, 0, 4, 4)};
  t.deepEqual(layout({repeat: false}, small), {x: 0, y: 0, width: 10, height: 10},
    'period is at least one tile');
  t.end();
});

tape('patternLayout is null when a single tile does not reach the item', t => {
  const item = {x: 100, y: 200, bounds: bounds(100, 200, 160, 230)};
  t.equal(layout({repeat: false, origin: 'view'}, item), null, 'tile at the group origin');
  t.equal(layout({repeat: 'y', origin: 'view'}, item), null, 'column at the group origin');
  t.deepEqual(layout({repeat: 'x', origin: 'view'}, {bounds: bounds(100, 5, 160, 30)}),
    {x: 0, y: 0, width: 10, height: 30}, 'row through the item');
  t.equal(layout({repeat: false}, {x: 100, y: 200}), null, 'unbounded item');
  t.end();
});

tape('patternLayout places text patterns relative to the text anchor', t => {
  const text = {mark: {marktype: 'text'}, x: 100, y: 200, bounds: bounds(100, 180, 130, 220)};
  t.deepEqual(layout({origin: 'mark'}, text), {x: 0, y: 0, width: 10, height: 10},
    'origin does not apply');
  t.deepEqual(layout({repeat: false}, text), {x: 0, y: 0, width: 60, height: 60},
    'period covers the text at any rotation');
  t.end();
});
