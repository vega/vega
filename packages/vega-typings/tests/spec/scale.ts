import { Scale } from 'vega';

const range = [
  ['1', '2'],
  ['2', '3']
];

let scale: Scale = { name: 'example', type: 'ordinal', domain: [1, 2], range };

// @ts-expect-error
scale = { name: 'example', type: 'linear', range };

// @ts-expect-error
scale = { name: 'example', type: 'ordinal', domain: range };
