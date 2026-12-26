import tape from 'tape';
import { setProperty } from '../build/index.js';

tape('setProperty sets a property and returns the object', t => {
  const object = {a: 1};
  t.equal(setProperty(object, 'a', 2), object);
  setProperty(object, 'b', 3);
  t.deepEqual(object, {a: 2, b: 3});
  t.end();
});

tape('setProperty writes __proto__ as an own property', t => {
  const object = {},
        value = {a: 1};

  setProperty(object, '__proto__', value);
  t.deepEqual(Object.keys(object), ['__proto__']);
  t.equal(object['__proto__'], value);
  t.equal(object.a, undefined);
  t.equal(Object.getPrototypeOf(object), Object.prototype);

  // the property stays writable
  setProperty(object, '__proto__', 5);
  t.equal(object['__proto__'], 5);
  t.end();
});
