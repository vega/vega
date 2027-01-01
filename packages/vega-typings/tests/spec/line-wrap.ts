import { Spec } from 'vega';

export const spec: Spec = {
  config: {
    lineWrap: true,
    text: { lineWrap: '-' },
    style: { wrapped: { lineWrap: { signal: 'wrap' } } }
  },
  signals: [{ name: 'wrap', value: true }],
  marks: [
    {
      type: 'text',
      style: 'wrapped',
      encode: {
        enter: { text: { value: 'alpha beta gamma' }, limit: { value: 100 } },
        update: { lineWrap: { signal: 'wrap' } }
      }
    },
    {
      type: 'text',
      encode: {
        update: {
          lineWrap: [{ test: 'wrap', value: true }, { value: '-/' }]
        }
      }
    },
    {
      type: 'text',
      encode: { update: { lineWrap: { value: false } } }
    }
  ]
};
