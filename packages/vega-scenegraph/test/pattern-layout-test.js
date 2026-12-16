import tape from 'tape';
import {patternOrigin, resolvePattern} from '../src/util/pattern.js';
import {bounds} from './pattern-util.js';

function origin(def, item) {
  const {spec} = resolvePattern({pattern: {name: 'circles', ...def}});
  return patternOrigin(spec, item);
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

tape('patternOrigin is the group origin by default', t => {
  const item = {x: 37, y: 52, bounds: bounds(37, 52, 87, 102)};
  t.deepEqual(origin({}, item), {x: 0, y: 0});
  t.end();
});

tape('patternOrigin is the item position for a mark origin', t => {
  const at = item => origin({origin: 'mark'}, item);
  t.deepEqual(at({x: 37, y: 52, bounds: bounds(30, 50, 90, 110)}), {x: 37, y: 52},
    'item position');
  t.deepEqual(at({x: 37.4, bounds: bounds(36.9, -0.5, 90.5, 30.5)}), {x: 37.4, y: 0},
    'a coordinate that is not set is zero');
  t.deepEqual(at({bounds: bounds(12, 34, 50, 60)}), {x: 12, y: 34}, 'bounds when unpositioned');
  t.deepEqual(at({}), {x: 0, y: 0}, 'origin when unbounded');
  t.end();
});

tape('patternOrigin is the text anchor for text', t => {
  const text = {mark: {marktype: 'text'}, x: 100, y: 200, bounds: bounds(100, 180, 130, 220)};
  t.deepEqual(origin({origin: 'mark'}, text), {x: 0, y: 0}, 'origin does not apply');
  t.end();
});
