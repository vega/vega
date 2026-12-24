import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';

function parse(str) {
  return function() {
    return JSON.parse(JSON.stringify(vega.parseExpression(str)));
  };
}

test('Parser should allow literal boolean expressions', () => {
  assert.deepStrictEqual(parse('true')(), {
    type: 'Literal',
    value: true,
    raw: 'true'
  });
  assert.doesNotThrow(parse('false'));
});

test('Parser should allow literal number expressions', () => {
  assert.deepStrictEqual(parse('3')(), {
    type: 'Literal',
    value: 3,
    raw: '3'
  });
  assert.doesNotThrow(parse('3.4'));
  assert.doesNotThrow(parse('3e5'));
  assert.doesNotThrow(parse('3e+5'));

  assert.throws(parse('0x'));
  assert.throws(parse('0x0H'));
  assert.throws(parse('3e+H'));
  // octal is disabled in strict mode
  assert.throws(parse('012'));
  // 9 and A are not octal digits.
  assert.throws(parse('09'));
  assert.throws(parse('01A'));
});

test('Parser should allow literal string expressions', () => {
  assert.deepStrictEqual(parse("'a'")(), {
    type: 'Literal',
    value: 'a',
    raw: "'a'"
  });
  assert.doesNotThrow(parse('"b"'));
  assert.doesNotThrow(parse('"escaped newline\\\r\n"'));

  assert.throws(parse('"unterminated'));
  assert.throws(parse('"unterminated\r\n'));
});

test('Parser should allow literal regular expressions', () => {
  assert.deepStrictEqual(parse('/a/')(), {
    type: 'Literal',
    value: {},
    raw: '/a/',
    regex: { pattern: 'a', flags: ''}
  });
  // Empty regex
  assert.throws(parse('//'));
  assert.doesNotThrow(parse('/[0-9]+/gi'));
  assert.doesNotThrow(parse('/a\\u{41}/u'));
  assert.throws(parse('/a\\u{110000}/u'));

  assert.doesNotThrow(parse('/a/gimuy'));

  assert.throws(parse('/a/a'));
  assert.throws(parse('/a/\\u0067'));
  assert.throws(parse('/unterminated'));
  assert.throws(parse('/unterminated\n'));
  assert.throws(parse('/cannot escape newline\\\n/'));
});

test('Parser should allow literal array expressions', () => {
  assert.deepStrictEqual(parse('[]')(), {
    type: 'ArrayExpression',
    elements: []
  });
  assert.doesNotThrow(parse('[0,1,2]'));
  assert.doesNotThrow(parse('["a","b","c"]'));
  assert.deepStrictEqual(parse('[0,,]')(), {
    type: 'ArrayExpression',
    elements: [
      {type: 'Literal', value: 0, raw: '0'},
      null
    ]
  });
});

test('Parser should allow literal object expressions', () => {
  assert.deepStrictEqual(parse('{}')(), {
    type: 'ObjectExpression',
    properties: []
  });
  assert.deepStrictEqual(parse('{a:1, b:"c"}')(), {
    type: 'ObjectExpression',
    properties: [
      {
        type: 'Property',
        kind: 'init',
        key: {type: 'Identifier', name: 'a'},
        value: {type: 'Literal', value: 1, raw: '1'}
      },
      {
        type: 'Property',
        kind: 'init',
        key: {type: 'Identifier', name: 'b'},
        value: {type: 'Literal', value: 'c', raw: '"c"'}
      }
    ]
  });
  assert.doesNotThrow(parse('{a:[0,1,2], b:[{a:1},{a:2}]}'));
  assert.doesNotThrow(parse('{1:1}'));

  // disallow duplicate keys
  assert.throws(parse('{a: 1, a: 2}'));
  assert.throws(parse('{'));
  assert.throws(parse('{01:true}'));
  assert.throws(parse('{/regex/:true}'));
});

test('Parser should allow unary expressions', () => {
  assert.deepStrictEqual(parse('+"1"')(), {
    type: 'UnaryExpression',
    operator: '+',
    prefix: true,
    argument: {
      type: 'Literal',
      value: '1',
      raw: '"1"'
    }
  });
  assert.doesNotThrow(parse('+1'));
  assert.doesNotThrow(parse('-1'));
  assert.doesNotThrow(parse('~1'));
  assert.doesNotThrow(parse('!1'));
});

test('Parser should allow binary expressions', () => {
  assert.deepStrictEqual(parse('1+2')(), {
    type: 'BinaryExpression',
    operator: '+',
    left: {type: 'Literal', value: 1, raw: '1'},
    right: {type: 'Literal', value: 2, raw: '2'}
  });
  assert.doesNotThrow(parse('1-2'));
  assert.doesNotThrow(parse('1*2'));
  assert.doesNotThrow(parse('1/2'));
  assert.doesNotThrow(parse('1%2'));
  assert.doesNotThrow(parse('1&2'));
  assert.doesNotThrow(parse('1|2'));
  assert.doesNotThrow(parse('1>>2'));
  assert.doesNotThrow(parse('1<<2'));
  assert.doesNotThrow(parse('1>>>2'));
  assert.doesNotThrow(parse('1^2'));
  assert.doesNotThrow(parse('"a"+"b"'));
  assert.doesNotThrow(parse('1 in a'));
});

test('Parser should allow logical expressions', () => {
  assert.deepStrictEqual(parse('1 && 2')(), {
    type: 'LogicalExpression',
    operator: '&&',
    left: {type: 'Literal', value: 1, raw: '1'},
    right: {type: 'Literal', value: 2, raw: '2'}
  });
  assert.doesNotThrow(parse('1 || 2'));
});

test('Parser should allow comparison expressions', () => {
  assert.deepStrictEqual(parse('1 < 2')(), {
    type: 'BinaryExpression',
    operator: '<',
    left: {type: 'Literal', value: 1, raw: '1'},
    right: {type: 'Literal', value: 2, raw: '2'}
  });
  assert.doesNotThrow(parse('1 > 2'));
  assert.doesNotThrow(parse('1 <= 2'));
  assert.doesNotThrow(parse('1 >= 2'));
  assert.doesNotThrow(parse('1 == 2'));
  assert.doesNotThrow(parse('1 === 2'));
  assert.doesNotThrow(parse('1 != 2'));
  assert.doesNotThrow(parse('1 !== 2'));
});

test('Parser should allow complex expressions', () => {
  assert.doesNotThrow(parse('1 + 2 - 3 / 4 * a.a + 4 & 3'));
});

test('Parser should allow ternary conditional expressions', () => {
  assert.deepStrictEqual(parse('a ? b : c')(), {
    type: 'ConditionalExpression',
    test: {type: 'Identifier', name: 'a'},
    consequent: {type: 'Identifier', name: 'b'},
    alternate: {type: 'Identifier', name: 'c'}
  });
  assert.doesNotThrow(parse('1 ? 2 : 3'));
});

test('Parser should allow identifier expressions', () => {
  assert.deepStrictEqual(parse('a')(), {
    type: 'Identifier',
    name: 'a'
  });
  assert.doesNotThrow(parse('a3'));
  assert.doesNotThrow(parse('µ'));
  assert.doesNotThrow(parse('$f'));
  assert.doesNotThrow(parse('_'));
  // JS identifiers can contain escape sequences!
  assert.deepStrictEqual(parse('\\u0041')(), {
    type: 'Identifier',
    name: 'A'
  });
  assert.deepStrictEqual(parse('A\\u0041')(), {
    type: 'Identifier',
    name: 'AA'
  });

  // but only \uXXXX escapes
  assert.throws(parse('id\\n'));
  assert.throws(parse('\\n'));
  assert.throws(parse('\\x4E'));
  // And the unescaped character must be otherwise valid.
  assert.throws(parse('\\u0030')); // \u0030 = '0', not allowed at start of identifier
  assert.throws(parse('id\\u0020')); // \u0020 is a control character
});

test('Parser should allow member expressions', () => {
  assert.deepStrictEqual(parse('a[0]')(), {
    type: 'MemberExpression',
    computed: true,
    object: {type: 'Identifier', name: 'a'},
    property: {type: 'Literal', value: 0, raw: '0'}
  });
  assert.deepStrictEqual(parse('a.b')(), {
    type: 'MemberExpression',
    computed: false,
    object: {type: 'Identifier', name: 'a'},
    property: {type: 'Identifier', name: 'b', member: true}
  });
  assert.doesNotThrow(parse('a["b"]'));
  assert.doesNotThrow(parse('a["two words"]'));
  assert.deepStrictEqual(parse('a.true')(), {
    type: 'MemberExpression',
    computed: false,
    object: {type: 'Identifier', name: 'a'},
    property: {type: 'Identifier', name: 'true', member: true}
  });
  assert.doesNotThrow(parse('a.function'));
  assert.doesNotThrow(parse('a.null'));

  assert.throws(parse('a.+'));
  assert.throws(parse('a."hello"'));
});

test('Parser should allow call expressions', function() {
  assert.deepStrictEqual(parse('a()')(), {
    type: 'CallExpression',
    callee: {type: 'Identifier', name: 'a'},
    arguments: []
  });
  assert.deepStrictEqual(parse('a(0,1,2)')(), {
    type: 'CallExpression',
    callee: {type: 'Identifier', name: 'a'},
    arguments: [
      {type: 'Literal', value: 0, raw: '0'},
      {type: 'Literal', value: 1, raw: '1'},
      {type: 'Literal', value: 2, raw: '2'}
    ]
  });
  assert.doesNotThrow(parse('A()'));
  assert.doesNotThrow(parse('A(0,1,2)'));
  assert.doesNotThrow(parse('foo.bar(0,1,2)'));
});

test('Parser should not allow illegal identifier expressions', () => {
  assert.throws(parse('3a'));
  assert.throws(parse('#e'));
  assert.throws(parse('@e'));
});

test('Parser should not allow illegal member expressions', () => {
  assert.throws(parse('a.3'));
});

test('Parser should not allow single-line comments', () => {
  assert.throws(parse('3 // comment'));
});

test('Parser should not allow multi-line comments', () => {
  assert.throws(parse('/* comment */ 3'));
  assert.throws(parse('3 /* comment */'));
});

test('Parser should not allow empty statements', () => {
  assert.throws(parse(''));
  assert.throws(parse(' '));
});

test('Parser should not allow debugger statements', () => {
  assert.throws(parse('debugger'));
});

test('Parser should not allow continue statements', () => {
  assert.throws(parse('continue'));
});

test('Parser should not allow break statements', () => {
  assert.throws(parse('break'));
});

test('Parser should not allow reserved keywords', () => {
  // future reserved words
  assert.throws(parse('class'));
  assert.throws(parse('enum'));
  assert.throws(parse('export'));
  assert.throws(parse('extends'));
  assert.throws(parse('import'));
  assert.throws(parse('super'));
  // strict mode reserved words
  assert.throws(parse('implements'));
  assert.throws(parse('interface'));
  assert.throws(parse('package'));
  assert.throws(parse('private'));
  assert.throws(parse('protected'));
  assert.throws(parse('public'));
  assert.throws(parse('static'));
  assert.throws(parse('yield'));
  assert.throws(parse('let'));
});

test('Parser should not allow object get/set expressions', () => {
  assert.throws(parse('{get b() {}}'));
  assert.throws(parse('{set b(x) {}}'));
});

test('Parser should not allow assignment expressions', () => {
  assert.throws(parse('index = 3'));
  assert.throws(parse('index += 3'));
  assert.throws(parse('index -= 3'));
  assert.throws(parse('index *= 3'));
  assert.throws(parse('index /= 3'));
  assert.throws(parse('index %= 3'));
  assert.throws(parse('index >>= 1'));
  assert.throws(parse('index <<= 1'));
  assert.throws(parse('index >>>= 1'));
  assert.throws(parse('index &= 1'));
  assert.throws(parse('index |= 1'));
  assert.throws(parse('index ^= 1'));
});

test('Parser should not allow postfix update expressions', () => {
  assert.throws(parse('index++'));
  assert.throws(parse('index--'));
});

test('Parser should not allow prefix update expressions', () => {
  assert.throws(parse('++index'));
  assert.throws(parse('--index'));
});

test('Parser should not allow sequence expressions', () => {
  assert.throws(parse('(3, 4)'));
  assert.throws(parse('("a", 3+4)'));
});

test('Parser should not allow multiple statements', () => {
  assert.throws(parse('3; 4'));
  assert.throws(parse('"a"; 3+4'));
});

test('Parser should not allow variable statements', () => {
  assert.throws(parse('var x = 4'));
});

test('Parser should not allow return statements', () => {
  assert.throws(parse('return 4'));
});

test('Parser should not allow function declarations', () => {
  assert.throws(parse('function f() {}'));
  assert.throws(parse('function f() { 1 }'));
  assert.throws(parse('function f() { return 1; }'));
});

test('Parser should not allow function expressions', () => {
  assert.throws(parse('function() {}'));
  assert.throws(parse('function() { 1 }'));
  assert.throws(parse('function() { return 1; }'));
});

test('Parser should not allow new statements', () => {
  assert.throws(parse('new Date()'));
  assert.throws(parse('new Array(3)'));
});

test('Parser should not allow block statements', () => {
  assert.throws(parse('{3+4}'));
  assert.throws(parse('{"a"}'));
});

test('Parser should not allow labeled statements', () => {
  assert.throws(parse('label: 3'));
});

test('Parser should not allow with statements', () => {
  assert.throws(parse('with({a:1,b:2}) { a }'));
});

test('Parser should not allow try/catch statements', () => {
  assert.throws(parse('try { 3 } catch (err) { 4 }'));
  assert.throws(parse('try { undefined() } catch (err) { 4 }'));
});

test('Parser should not allow if statements', () => {
  assert.throws(parse('if (1<2) 4; else 5'));
  assert.throws(parse('if (2<1) 4; else 5'));
});

test('Parser should not allow switch statements', () => {
  assert.throws(parse('switch("a") { default: 3; }'));
  assert.throws(parse('switch("a") { case "a": 4; break; default: 3; }'));
});

test('Parser should not allow for statements', () => {
  assert.throws(parse('for (; index>5; ) { index; }'));
});

test('Parser should not allow for-in statements', () => {
  assert.throws(parse('for (i in self) { 3; }'));
});

test('Parser should not allow while statements', () => {
  assert.throws(parse('while (1 < 2) { 3; }'));
  assert.throws(parse('while (1 > 2) { 3; }'));
});

test('Parser should not allow do-while statements', () => {
  assert.throws(parse('do { 3 } while (1 < 2)'));
  assert.throws(parse('do { 3 } while (1 > 2)'));
});

test('Parser should not allow octal literals or escape sequences', () => {
  // octal literals are not allowed in strict mode.
  assert.throws(parse('"\\01"'));
  assert.throws(parse('012'));
});

test('Parser should not allow void expressions', () => {
  assert.throws(parse('void(0)'));
});

test('Parser should not allow delete expressions', () => {
  assert.throws(parse('delete a.x'));
});

test('Parser should not allow typeof expressions', () => {
  assert.throws(parse('typeof "hello"'));
});

test('Parser should parse escape sequences', () => {
  assert.deepStrictEqual(parse('"\\\n\\b\\f\\n\\r\\t\\v\\z\\u0023\\u{41}\\u{2F804}"')(), {
    type: 'Literal',
    value: '\b\f\n\r\t\vz\u0023\u0041\uD87E\uDC04',
    raw: '"\\\n\\b\\f\\n\\r\\t\\v\\z\\u0023\\u{41}\\u{2F804}"'
  });
  // \0 is a special case, not an octal literal
  assert.doesNotThrow(parse('"\\0"'));

  // octal literals are not allowed in strict mode
  assert.throws(parse('"\\251"'));
  // malformed hex escape
  // assert.throws(parse('"\\xhi"')); // TODO
  // unicode codepoint is too large
  assert.throws(parse('"\\u{110000}"'));
  // malformed unicode codepoint escape
  assert.throws(parse('"\\u{}"'));
});

test('Parser should ignore whitespace', () => {
  const tree = {
    type: 'BinaryExpression',
    operator: '+',
    left: {type: 'Literal', value: 1, raw: '1'},
    right: {type: 'Literal', value: 2, raw: '2'}
  };
  assert.deepStrictEqual(parse('1+ 2')(), tree);
  assert.deepStrictEqual(parse('1+\n2')(), tree);
  assert.deepStrictEqual(parse('1+\t2')(), tree);
  assert.deepStrictEqual(parse('1+\v2')(), tree);
  assert.deepStrictEqual(parse('1+\uFEFF2')(), tree);
  assert.deepStrictEqual(parse('1+\r\n2')(), tree);
});
