import { Scale } from 'vega';

const range = [
  ['1', '2'],
  ['2', '3']
];

let scale: Scale = { name: 'example', type: 'ordinal', domain: [1, 2], range };

// @ts-expect-error Vega interpolates these arrays, but the linear range type stays unchanged.
scale = { name: 'example', type: 'linear', range };

// @ts-expect-error Vega rejects nested arrays in an explicit ordinal domain.
scale = { name: 'example', type: 'ordinal', domain: range };
