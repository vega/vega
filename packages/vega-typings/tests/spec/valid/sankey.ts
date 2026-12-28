import { Spec } from 'vega';

export const spec: Spec = {
  $schema: 'https://vega.github.io/schema/vega/v6.json',
  description: 'A Sankey diagram of an income statement. The nodes come from the links.',
  width: 900,
  height: 480,
  padding: 10,
  data: [
    {
      name: 'flows',
      values: [
        { source: 'Server Products & Cloud', target: 'Intelligent Cloud', value: 19.6 },
        { source: 'Enterprise Services', target: 'Intelligent Cloud', value: 1.9 },
        { source: 'Office Products', target: 'Productivity', value: 11.8 },
        { source: 'LinkedIn', target: 'Productivity', value: 3.9 },
        { source: 'Other', target: 'Productivity', value: 1.3 },
        { source: 'Windows', target: 'Personal Computing', value: 4.8 },
        { source: 'Gaming', target: 'Personal Computing', value: 4.8 },
        { source: 'Search & News Advertising', target: 'Personal Computing', value: 3.2 },
        { source: 'Devices', target: 'Personal Computing', value: 1.4 },
        { source: 'Intelligent Cloud', target: 'Revenue', value: 21.5 },
        { source: 'Productivity', target: 'Revenue', value: 17 },
        { source: 'Personal Computing', target: 'Revenue', value: 14.2 },
        { source: 'Revenue', target: 'Gross Profit', value: 35.2 },
        { source: 'Revenue', target: 'Cost of Revenue', value: 17.5 },
        { source: 'Gross Profit', target: 'Operating Profit', value: 20.4 },
        { source: 'Gross Profit', target: 'Operating Expenses', value: 14.8 },
        { source: 'Cost of Revenue', target: 'Product Costs', value: 5.7 },
        { source: 'Cost of Revenue', target: 'Service Costs', value: 11.8 },
        { source: 'Operating Profit', target: 'Net Profit', value: 16.4 },
        { source: 'Operating Profit', target: 'Tax', value: 3.9 },
        { source: 'Operating Expenses', target: 'R&D', value: 6.8 },
        { source: 'Operating Expenses', target: 'S&M', value: 5.7 },
        { source: 'Operating Expenses', target: 'G&A', value: 2.3 }
      ]
    },
    {
      name: 'nodes',
      source: 'flows',
      transform: [
        {
          type: 'fold',
          fields: ['source', 'target'],
          as: ['end', 'name']
        },
        {
          type: 'aggregate',
          groupby: ['name']
        },
        {
          type: 'identifier',
          as: 'order'
        },
        {
          type: 'sankey',
          links: 'flows',
          id: 'name',
          size: [{ signal: 'width' }, { signal: 'height' }],
          nodeWidth: 18,
          nodePadding: 24,
          align: 'left',
          sort: { field: 'order' }
        }
      ]
    },
    {
      name: 'links',
      source: 'flows',
      transform: [
        {
          type: 'sankeylinks',
          nodes: 'nodes',
          id: 'name'
        }
      ]
    }
  ],
  scales: [
    {
      name: 'color',
      type: 'ordinal',
      range: { scheme: 'rainbow' },
      domain: { data: 'nodes', field: 'name' }
    }
  ],
  marks: [
    {
      type: 'path',
      from: { data: 'links' },
      encode: {
        update: {
          stroke: { scale: 'color', field: 'target' },
          strokeOpacity: { value: 0.35 },
          strokeWidth: { field: 'width' },
          strokeJoin: { value: 'bevel' }
        }
      },
      transform: [
        {
          type: 'linkpath',
          orient: 'horizontal',
          shape: 'diagonal',
          sourceX: 'datum.x0',
          sourceY: 'datum.y0',
          targetX: 'datum.x1',
          targetY: 'datum.y1'
        }
      ]
    },
    {
      type: 'rect',
      from: { data: 'nodes' },
      encode: {
        update: {
          x: { field: 'x0' },
          x2: { field: 'x1' },
          y: { field: 'y0' },
          y2: { field: 'y1' },
          fill: { scale: 'color', field: 'name' }
        }
      }
    },
    {
      type: 'text',
      from: { data: 'nodes' },
      encode: {
        update: {
          x: { signal: 'datum.x0 ? datum.x1 + 6 : -6' },
          y: { signal: '(datum.y0 + datum.y1) / 2' },
          align: { signal: 'datum.x0 ? "left" : "right"' },
          baseline: { value: 'middle' },
          fontSize: { value: 13 },
          text: { field: 'name' }
        }
      }
    }
  ]
};
