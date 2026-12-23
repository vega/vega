import tape from 'tape';
import {resolvePattern} from '../src/util/pattern.js';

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
