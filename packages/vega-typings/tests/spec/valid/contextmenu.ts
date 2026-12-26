import { Spec } from 'vega';

export const spec: Spec = {
  $schema: 'https://vega.github.io/schema/vega/v6.json',
  width: 100,
  height: 50,
  padding: 0,
  signals: [
    {
      name: 'rightclicked',
      value: '',
      on: [{ events: { type: 'contextmenu', markname: 'target' }, update: 'datum.id' }]
    }
  ],
  data: [{ name: 'items', values: [{ id: 'first' }] }],
  marks: [
    {
      name: 'target',
      type: 'rect',
      from: { data: 'items' },
      encode: {
        enter: {
          x: { value: 0 },
          y: { value: 0 },
          width: { value: 50 },
          height: { value: 50 },
          fill: { value: '#c00' }
        }
      }
    }
  ]
};
