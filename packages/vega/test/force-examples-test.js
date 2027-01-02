import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import tape from 'tape';
import * as vega from '../index.js';

const docs = new URL('../../../docs/', import.meta.url);
const {nodes, links} = JSON.parse(fs.readFileSync(new URL('data/miserables.json', docs)));
const endpoints = links.map(({source, target}) => [source, target]);

for (const path of ['examples/force-directed-layout.vg.json', 'docs/transforms/force.vg.json']) {
  tape(`Force example resolves link endpoints: ${path}`, async t => {
    for (const reorder of [false, true]) {
      const spec = JSON.parse(fs.readFileSync(new URL(path, docs)));
      const nodeData = spec.data.find(d => d.name === 'node-data');
      if (reorder) {
        nodeData.transform = [...(nodeData.transform || []), {
          type: 'collect',
          sort: {field: 'index', order: 'descending'}
        }];
      }

      const view = new vega.View(vega.parse(spec), {
        loader: vega.loader({baseURL: fileURLToPath(docs)}),
        renderer: 'none'
      });

      try {
        await view.runAsync();
        const order = nodes.map(node => node.index);
        if (reorder) order.sort((a, b) => b - a);
        t.deepEqual(view.data('node-data').map(node => node.index), order,
          reorder ? 'nodes are reordered' : 'nodes retain original order');
        t.deepEqual(view.data('link-data').map(({source, target}) =>
          [source.datum.index, target.datum.index]), endpoints,
          reorder ? 'reordered link endpoints match their IDs' : 'original link endpoints match their IDs');
      } finally {
        view.finalize();
      }
    }
  });
}
