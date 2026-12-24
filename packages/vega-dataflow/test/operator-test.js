import tape from 'tape';
import {Operator, Transform, isOperator} from '../index.js';

tape('isOperator recognizes constructed operators and transforms', t => {
  t.ok(isOperator(new Operator()));
  t.ok(isOperator(new Transform()));

  class CustomTransform extends Transform {}
  t.ok(isOperator(new CustomTransform()));
  t.end();
});

tape('isOperator rejects objects that only inherit from Operator', t => {
  const fake = Object.create(Operator.prototype);
  t.ok(fake instanceof Operator);
  t.notOk(isOperator(fake));
  t.notOk(isOperator(Operator.prototype));
  t.notOk(isOperator(Transform.prototype));
  t.end();
});

tape('isOperator rejects non-operators', t => {
  for (const value of [null, undefined, {}, [], 42, 'operator', true, Symbol('operator')]) {
    t.notOk(isOperator(value));
  }
  t.end();
});

tape('isOperator rejects plain objects initialized with Operator.call', t => {
  const value = {};
  Operator.call(value);
  t.notOk(isOperator(value));
  t.end();
});
