import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('mergeConfig merges configuration objects', () => {
  assert.deepStrictEqual(
    vega.mergeConfig(
      {mark: {fill: 'blue', stroke: {value: 'black'}, dashArray: [1, 2]}},
      {mark: {stroke: {signal: '"black"'}, dashArray: [3, 4]}}
    ),
    {mark: {fill: 'blue', stroke: {signal: '"black"'}, dashArray: [3, 4]}}
  );
});

test('mergeConfig merges legend objects', () => {
  assert.deepStrictEqual(
    vega.mergeConfig(
      {
        legend: {
          orient: 'right',
          titlePadding: 5,
          layout: {
            anchor: 'start',
            left: {anchor: 'middle'},
            right: {anchor: 'start', direction: 'horizontal'}
          }
        }
      },
      {
        legend: {
          orient: 'left',
          layout: {
            anchor: 'middle',
            right: {anchor: 'middle'}
          }
        }
      }
    ),
    {
      legend: {
        orient: 'left',
        titlePadding: 5,
        layout: {
          anchor: 'middle',
          left: {anchor: 'middle'},
          right: {anchor: 'middle'}
        }
      }
    }
  );
});

test('mergeConfig merges signal arrays', () => {
  assert.deepStrictEqual(
    vega.mergeConfig(
      {signals: [{name: 'foo', value: 1}, {name: 'bar', value: 2}]},
      {signals: [{name: 'foo', value: 3}, {name: 'baz', value: 4}]}
    ),
    {
      signals: [
        {name: 'foo', value: 3},
        {name: 'baz', value: 4},
        {name: 'bar', value: 2}
      ]
    }
  );
});

test('mergeConfig handles empty arguments', () => {
  const c = {autosize:'pad'};
  assert.deepStrictEqual(vega.mergeConfig(), {});
  assert.deepStrictEqual(vega.mergeConfig(null), {});
  assert.deepStrictEqual(vega.mergeConfig(undefined), {});
  assert.deepStrictEqual(vega.mergeConfig(c, null, undefined), c);
  assert.deepStrictEqual(vega.mergeConfig(null, c, undefined), c);
  assert.deepStrictEqual(vega.mergeConfig(null, undefined, c), c);
});

test('mergeConfig must not allow prototype pollution', () => {
  const config = {symbol: {shape: 'triangle-right'}},
        payload = JSON.parse('{"__proto__": {"vulnerable": "Polluted"}}'),
        merged = vega.mergeConfig(config, payload, {symbol: payload});

  assert.strictEqual(merged.__proto__.vulnerable, undefined);
  assert.strictEqual(merged.symbol.__proto__.vulnerable, undefined);
  assert.strictEqual(Object.prototype.vulnerable, undefined);
});

test('mergeConfig recursively merges style properties', () => {
  assert.deepStrictEqual(
    vega.mergeConfig(
      {
        style: {
          cell: {
            fill: 'red',
            stroke: {color: 'black', width: 1}
          }
        }
      },
      {
        style: {
          cell: {
            stroke: {color: 'blue', width: 2}
          },
          point: {size: 100}
        }
      }
    ),
    {
      style: {
        cell: {
          fill: 'red',
          stroke: {color: 'blue', width: 2}
        },
        point: {size: 100}
      }
    }
  );
});

test('mergeConfig prevents __proto__ in nested recursive structures', () => {
  // Test legend layout recursion protection
  const legendPayload = JSON.parse('{"layout": {"__proto__": {"vulnerable": "Polluted"}}}');
  const legendMerged = vega.mergeConfig(
    {legend: {orient: 'right'}},
    {legend: legendPayload}
  );

  assert.strictEqual(legendMerged.legend.layout.__proto__.vulnerable, undefined);
  assert.strictEqual(Object.prototype.vulnerable, undefined);

  // Test style recursion protection
  const stylePayload = JSON.parse('{"cell": {"__proto__": {"vulnerable": "Polluted"}}}');
  const styleMerged = vega.mergeConfig(
    {style: {cell: {fill: 'red'}}},
    {style: stylePayload}
  );

  assert.strictEqual(styleMerged.style.cell.__proto__.vulnerable, undefined);
  assert.strictEqual(Object.prototype.vulnerable, undefined);
});

test('mergeConfig handles multiple config arguments', () => {
  const result = vega.mergeConfig(
    {a: 1, b: 2},
    {b: 3, c: 4},
    {c: 5, d: 6},
    {d: 7, a: 8}
  );

  assert.deepStrictEqual(result, {a: 8, b: 3, c: 5, d: 7}, 'should apply configs left to right');
});

test('mergeConfig only recurses legend.layout, not other legend properties', () => {
  const result = vega.mergeConfig(
    {
      legend: {
        title: {font: 'Arial', size: 12, color: 'black'},
        layout: {anchor: 'start', margin: 10}
      }
    },
    {
      legend: {
        title: {font: 'Helvetica', size: 14},
        layout: {anchor: 'end'}
      }
    }
  );

  // title should replace (no recursion for non-layout legend properties)
  assert.deepStrictEqual(result.legend.title, {font: 'Helvetica', size: 14});
  assert.strictEqual(result.legend.title.color, undefined);

  // layout should recursively merge all nested properties
  assert.deepStrictEqual(result.legend.layout, {anchor: 'end', margin: 10});
});
