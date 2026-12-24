import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';

function regexEqual(x, y) {
  return (x instanceof RegExp) && (y instanceof RegExp) &&
    (x.source === y.source) && (x.global === y.global) &&
    (x.ignoreCase === y.ignoreCase) && (x.multiline === y.multiline);
}

test('Evaluate expressions without white or black list', () => {
  var codegen = vega.codegenExpression({
    globalvar: 'global'
  });

  function evaluate(str) {
    const value = codegen(vega.parseExpression(str));
    const fn = Function('"use strict"; return (' + value.code + ')');
    return fn();
  }

  evaluate.fn = function(str) {
    return function() { return evaluate(str); };
  };

  // should access globals object
  const unicode = 'd\u00A9';
  global._val_ = 5;
  global[unicode] = 3.14;
  assert.strictEqual(evaluate('global._val_+1'), 6);
  assert.strictEqual(evaluate('global["'+unicode+'"]'),3.14);
  delete global._val_;
  delete global[unicode];

  // should return string input to codegen
  var value = codegen('d');
  assert.strictEqual(value.code, 'd');

  // should not allow unknown ast node type
  assert.throws(() => { codegen({}); });
  assert.throws(() => { codegen({type: 'foo'}); });
});

test('Evaluate expressions with black list', () => {
  var codegen = vega.codegenExpression({
    forbidden: ['a', 'b', 'c'],
    globalvar: 'global',
    fieldvar:  'd'
  });

  function evaluate(str) {
    const d = {a: 2, föö: 5};
    const value = codegen(vega.parseExpression(str));
    const fn = Function('d', '"use strict";return(' + value.code + ')');
    return fn(d);
  }

  evaluate.fn = function(str) {
    return function() { return evaluate(str); };
  };

  // should not allow forbidden ids
  assert.throws(evaluate.fn('a'));
  assert.throws(evaluate.fn('b'));
  assert.throws(evaluate.fn('c'));

  // should allow non-forbidden ids
  assert.doesNotThrow(evaluate.fn('d'));
  assert.doesNotThrow(evaluate.fn('global'));
});

test('Evaluate expressions with white list', () => {
  var codegen = vega.codegenExpression({
    allowed: ['datum', 'event', 'signals'],
    globalvar: 'global'
  });

  function evaluate(str) {
    const datum = {a: 2, föö: 5};
    const evt = {type: 'mousemove'};
    const value = codegen(vega.parseExpression(str));
    if (value.globals.length > 0) {
      throw Error('Found non-allowed global identifier.');
    }
    const fn = Function('datum', 'event', 'signals', 'return (' + value.code + ')');
    return fn(datum, evt);
  }

  evaluate.fn = function(str) {
    return function() { return evaluate(str); };
  };

  // Simple evaluation
  // should eval simple integer expressions
  assert.strictEqual(evaluate('1'), 1);
  assert.strictEqual(evaluate('0xFF'), 255);
  assert.strictEqual(evaluate('1+1'), 2);
  assert.strictEqual(evaluate('1 + 1'), 2);
  assert.strictEqual(evaluate('1+(2+3)'), 6);
  assert.strictEqual(evaluate('3 * (2+1)'), 9);

  // should not allow octal literals
  assert.throws(evaluate.fn('001'));

  // should eval simple string expressions
  assert.strictEqual(evaluate('"a"'), 'a');
  assert.strictEqual(evaluate('"\t"'), '\t');
  assert.strictEqual(evaluate('"\u00A9"'), '\u00A9');
  assert.strictEqual(evaluate('"a" + "b"'), 'ab');

  // should eval simple boolean expressions
  assert.strictEqual(evaluate('true'), true);
  assert.strictEqual(evaluate('true && false'), false);
  assert.strictEqual(evaluate('true || false'), true);

  // should eval simple combined expressions
  assert.strictEqual(evaluate('(2>3) ? 1 : 2'), 2);
  assert.strictEqual(evaluate('1 + "ab".length'), 3);

  // should eval simple regular expressions
  assert.strictEqual(regexEqual(/pattern/, evaluate('/pattern/')), true);
  assert.strictEqual(regexEqual(/[0-9]+/, evaluate('/[0-9]+/')), true);
  assert.strictEqual(regexEqual(/[0-9]+/, evaluate('/[1-9]+/')), false);
  assert.strictEqual(regexEqual(/[a-z]/gi, evaluate('/[a-z]/gi')), true);

  assert.strictEqual(regexEqual(/pattern/, evaluate('regexp("pattern")')), true);
  assert.strictEqual(regexEqual(/[0-9]+/, evaluate('regexp("[0-9]+")')), true);
  assert.strictEqual(regexEqual(/[0-9]+/, evaluate('regexp("[1-9]+")')), false);
  assert.strictEqual(regexEqual(/[a-z]/gi, evaluate('regexp("[a-z]", "gi")')), true);

  // should eval array expressions
  assert.deepStrictEqual(evaluate('[]'), []);
  assert.deepStrictEqual(evaluate('[1,2,3]'), [1,2,3]);
  assert.deepStrictEqual(evaluate('["a","b"]'), ['a','b']);

  // should eval unary expressions
  assert.strictEqual(evaluate('-3'), -3);
  assert.strictEqual(evaluate('+"4"'), 4);
  assert.strictEqual(evaluate('~~5.2'), 5);
  assert.strictEqual(evaluate('!1'), false);

  // should not allow unary update expressions
  assert.throws(evaluate.fn('++1'));
  assert.throws(evaluate.fn('1++'));

  // should eval constant values
  assert.strictEqual(evaluate('null'), null);
  assert.strictEqual(evaluate('E'), Math.E);
  assert.strictEqual(evaluate('PI'), Math.PI);
  assert.strictEqual(evaluate('SQRT2'), Math.SQRT2);

  // Evaluation with arguments
  // should handle data argument
  assert.strictEqual(evaluate('datum.a'), 2);
  assert.strictEqual(evaluate('datum["a"]'), 2);

  // should handle event argument
  assert.strictEqual(evaluate('event.type'), 'mousemove');

  // should handle unicode
  assert.strictEqual(evaluate('datum.föö'), 5);

  // Function evaluation
  // should eval math functions', function() {
  assert.strictEqual(evaluate('isNaN(1/0)'), Number.isNaN(1/0));
  assert.strictEqual(evaluate('isNaN("1")'), Number.isNaN('1'));
  assert.strictEqual(evaluate('isFinite(1)'), Number.isFinite(1));
  assert.strictEqual(evaluate('isFinite(1/0)'), Number.isFinite(1/0));
  assert.strictEqual(evaluate('isFinite(null)'), Number.isFinite(null));
  assert.strictEqual(evaluate('isFinite("0")'), Number.isFinite('0'));
  assert.strictEqual(evaluate('abs(-3)'), Math.abs(-3));
  assert.strictEqual(evaluate('acos(1)'), Math.acos(1));
  assert.strictEqual(evaluate('asin(1)'), Math.asin(1));
  assert.strictEqual(evaluate('atan(1)'), Math.atan(1));
  assert.strictEqual(evaluate('atan2(1,2)'), Math.atan2(1,2));
  assert.strictEqual(evaluate('ceil(0.5)'), Math.ceil(0.5));
  assert.strictEqual(evaluate('cos(1)'), Math.cos(1));
  assert.strictEqual(evaluate('exp(1)'), Math.exp(1));
  assert.strictEqual(evaluate('floor(0.5)'), Math.floor(0.5));
  assert.strictEqual(evaluate('log(2)'), Math.log(2));
  assert.strictEqual(evaluate('max(0,1)'), Math.max(0,1));
  assert.strictEqual(evaluate('min(0,1)'), Math.min(0,1));
  assert.strictEqual(evaluate('pow(2,3)'), Math.pow(2,3));
  assert.strictEqual(evaluate('round(0.5)'), Math.round(0.5));
  assert.strictEqual(evaluate('sin(1)'), Math.sin(1));
  assert.strictEqual(evaluate('sqrt(2)'), Math.sqrt(2));
  assert.strictEqual(evaluate('tan(1)'), Math.tan(1));
  for (let i=0; i<5; ++i) {
    const r = evaluate('random()');
    assert.strictEqual(r >= 0 && r <= 1, true);
  }

  // should eval clamp function
  assert.strictEqual(evaluate('clamp(5, 0, 10)'), 5);
  assert.strictEqual(evaluate('clamp(-1, 0, 10)'), 0);
  assert.strictEqual(evaluate('clamp(11, 0, 10)'), 10);
  assert.throws(evaluate.fn('clamp(0,1)'));
  assert.throws(evaluate.fn('clamp(0,1,2,3)'));

  // should eval array functions
  assert.deepStrictEqual(evaluate('length([1, 2, 3])'), [1, 2, 3].length);

  // should eval string functions
  assert.strictEqual(evaluate('length("123")'), '123'.length);
  assert.strictEqual(evaluate('upper("abc")'), 'abc'.toUpperCase());
  assert.strictEqual(evaluate('lower("abc")'), 'abc'.toLowerCase());
  assert.deepStrictEqual(evaluate('split("1 2 3"," ")'), '1 2 3'.split(' '));
  assert.strictEqual(evaluate('substring("123",0,1)'), '123'.substring(0,1));
  assert.strictEqual(evaluate('trim(" 123 ")'), ' 123 '.trim());
  assert.strictEqual(evaluate('parseFloat("3.14")'), parseFloat('3.14'));
  assert.strictEqual(evaluate('parseInt("42")'),parseInt('42'));
  assert.strictEqual(evaluate('btoa("a")'),  btoa('a'));
  assert.strictEqual(evaluate('atob("YQ==")'), atob('YQ=='));
  assert.strictEqual(evaluate('encodeURIComponent("hello world")'), encodeURIComponent('hello world'));
  assert.strictEqual(evaluate('encodeURIComponent("a=b&c=d")'), encodeURIComponent('a=b&c=d'));

  // should eval regular expression functions
  assert.strictEqual(evaluate('test(/ain/, "spain")'), /ain/.test('spain'));
  assert.strictEqual(evaluate('test(/ain/, "france")'), /ain/.test('france'));

  // should eval datetime functions
  var d = new Date(2001,1,1),
      u = Date.UTC(2009, 9, 1, 10);

  assert.strictEqual(Math.abs(Date.now() - evaluate('now()')) <= 5, true);
  assert.strictEqual(evaluate('+datetime(2001,1,1)'), +d);
  assert.strictEqual(evaluate('time(datetime(2001,1,1))'), +d);
  assert.strictEqual(evaluate('timezoneoffset(datetime(2001,1,1))'),d.getTimezoneOffset());

  assert.strictEqual(evaluate('day(datetime(2001,1,1))'), d.getDay());
  assert.strictEqual(evaluate('year(datetime(2001,1,1))'), d.getFullYear());
  assert.strictEqual(evaluate('month(datetime(2001,1,1))'), d.getMonth());
  assert.strictEqual(evaluate('hours(datetime(2001,1,1))'), d.getHours());
  assert.strictEqual(evaluate('minutes(datetime(2001,1,1))'), d.getMinutes());
  assert.strictEqual(evaluate('seconds(datetime(2001,1,1))'), d.getSeconds());
  assert.strictEqual(evaluate('milliseconds(datetime(2001,1,1))'), d.getMilliseconds());

  assert.strictEqual(evaluate('utcday(datetime(2001,1,1))'), d.getUTCDay());
  assert.strictEqual(evaluate('utcyear(datetime(2001,1,1))'), d.getUTCFullYear());
  assert.strictEqual(evaluate('utcmonth(datetime(2001,1,1))'), d.getUTCMonth());
  assert.strictEqual(evaluate('utchours(datetime(2001,1,1))'), d.getUTCHours());
  assert.strictEqual(evaluate('utcminutes(datetime(2001,1,1))'), d.getUTCMinutes());
  assert.strictEqual(evaluate('utcseconds(datetime(2001,1,1))'), d.getUTCSeconds());
  assert.strictEqual(evaluate('utcmilliseconds(datetime(2001,1,1))'), d.getUTCMilliseconds());

  for (let date=1; date<=7; ++date) {
    d = new Date(2001, 1, date);
    assert.strictEqual(evaluate('date(datetime(2001,1,'+date+'))'), d.getDate());
    assert.strictEqual(evaluate('utcdate(datetime(2001,1,'+date+'))'), d.getUTCDate());
  }

  assert.strictEqual(evaluate('utc(2009,9,1,10)'), u);
  assert.strictEqual(evaluate('utchours(utc(2009,9,1,10))'), new Date(u).getUTCHours());

  // should evaluate if statements
  assert.strictEqual(evaluate('if(datum.a > 1, 1, 2)'), 1);
  assert.strictEqual(evaluate('if(event.type === "mousedown", 1, 2)'), 2);
  assert.strictEqual(evaluate('if(datum.a > 1, if(event.type === "mousedown", 3, 4), 2)'), 4);
  assert.throws(evaluate.fn('if(datum.a > 1, 1)'));
  assert.throws(evaluate.fn('if(datum.a > 1, 1, 2, 3)'));

  // "if" should be isolated from surrounding expression
  assert.strictEqual(evaluate('0 * if(datum.a > 1, 1, 2)'), 0);

  // should not eval undefined functions
  assert.throws(evaluate.fn('Array()'));
  assert.throws(evaluate.fn('Function()'));
  assert.throws(evaluate.fn('Object()'));
  assert.throws(evaluate.fn('String()'));

  // Validation checks
  // should not allow nested function calls
  assert.throws(evaluate.fn('d.hasOwnProperty("a")'));
  assert.throws(evaluate.fn('Math.random()'));
  assert.throws(evaluate.fn('Array.prototype.slice.call([])'));

  // should not allow top-level identifiers outside allowed list
  assert.throws(evaluate.fn('Math'));
  assert.throws(evaluate.fn('Array'));
  assert.throws(evaluate.fn('String'));
  assert.throws(evaluate.fn('Object'));
  assert.throws(evaluate.fn('XMLHttpRequest'));
  assert.throws(evaluate.fn('a'));
  assert.throws(evaluate.fn('datum[Math]'));

  // should allow nested identifiers outside allowed list
  assert.doesNotThrow(evaluate.fn('datum.eval'));
  assert.doesNotThrow(evaluate.fn('datum.Math'));
  assert.doesNotThrow(evaluate.fn('datum.a.eval'));
  assert.doesNotThrow(evaluate.fn('{eval:0, Math:1}'));

  // should not allow eval
  assert.throws(evaluate.fn('eval'));
  assert.throws(evaluate.fn('eval()'));
  assert.throws(evaluate.fn('eval("1+2")'));

  // should not allow Function constructor
  assert.throws(evaluate.fn('Function("1+2")'));

  // should not allow debugger invocation
  assert.throws(evaluate.fn('debugger'));

  // should not allow this reference
  assert.throws(evaluate.fn('this'));

  // should not allow arguments reference
  assert.throws(evaluate.fn('arguments'));

  // should not allow global variable reference
  assert.throws(evaluate.fn('window'));
  assert.throws(evaluate.fn('document'));
  assert.throws(evaluate.fn('self'));
  assert.throws(evaluate.fn('global'));
});

test('Codegen rejects Object.prototype keys whether quoted or not', () => {
  const codegen = vega.codegenExpression({ globalvar: 'global' });
  const compile = str => () => codegen(vega.parseExpression(str));

  // Unquoted keys that would shadow Object.prototype members are rejected.
  assert.throws(compile('{toString: 1}'), /Illegal property/);
  assert.throws(compile('{constructor: 1}'), /Illegal property/);

  // Quoted keys must be rejected too. Their key node is a Literal, not an Identifier,
  // so reading prop.key.name alone (undefined for a Literal) let these bypass the
  // DisallowedObjectProperties check and compile.
  assert.throws(compile('{"toString": 1}'), /Illegal property/);
  assert.throws(compile('{"constructor": 1}'), /Illegal property/);
  assert.throws(compile('{"__proto__": 1}'), /Illegal property/);

  // Ordinary keys still compile, including numeric literal keys.
  assert.doesNotThrow(compile('{a: 1}'));
  assert.doesNotThrow(compile('{"b": 2}'));
  assert.doesNotThrow(compile('{0: 1}'));
});

test('Codegen rejects then as an object key', () => {
  const codegen = vega.codegenExpression({ globalvar: 'global' });
  const compile = str => () => codegen(vega.parseExpression(str));

  // `then` is not an Object.prototype member, so it is not covered by the derived
  // set and is listed explicitly. It is rejected quoted and unquoted alike.
  assert.throws(compile('{then: 1}'), /Illegal property/);
  assert.throws(compile('{"then": 1}'), /Illegal property/);

  // Also rejected when it is not the first key.
  assert.throws(compile('{a: 1, then: 2}'), /Illegal property/);

  // Similarly named keys are unaffected.
  assert.doesNotThrow(compile('{then_: 1}'));
  assert.doesNotThrow(compile('{thenable: 1}'));
});

test('Codegen rejects toJSON as an object key', () => {
  const codegen = vega.codegenExpression({ globalvar: 'global' });
  const compile = str => () => codegen(vega.parseExpression(str));

  // `toJSON` is not an Object.prototype member, so it is not covered by the
  // derived set and is listed explicitly. It is rejected quoted and unquoted alike.
  assert.throws(compile('{toJSON: 1}'), /Illegal property/);
  assert.throws(compile('{"toJSON": 1}'), /Illegal property/);

  // Also rejected when it is not the first key.
  assert.throws(compile('{a: 1, toJSON: 2}'), /Illegal property/);

  // Similarly named keys are unaffected.
  assert.doesNotThrow(compile('{toJSON_: 1}'));
  assert.doesNotThrow(compile('{tojson: 1}'));
});
