import tape from 'tape';
import {setProperty} from '../build/index.js';

tape('setProperty assigns normal properties and defines __proto__ as an own property', t => {
  const obj = {};
  const protoVal = {a: 1};
  t.equal(setProperty(obj, 'x', 42), obj, 'returns target object');
  t.equal(obj.x, 42);

  setProperty(obj, '__proto__', protoVal);
  t.equal(Object.getPrototypeOf(obj), Object.prototype, 'does not change prototype');
  t.ok(Object.hasOwn(obj, '__proto__'), 'defines __proto__ as an own property');
  t.equal(Object.getOwnPropertyDescriptor(obj, '__proto__').value, protoVal);
  t.end();
});
