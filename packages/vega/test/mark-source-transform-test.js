import tape from 'tape';
import * as vega from '../index.js';

for (const type of ['sequence', 'graticule']) {
  tape(`Derived data does not write to mark items after ${type}`, async t => {
    const generator = type === 'sequence' ? {type, start: 0, stop: 0} : {type},
          view = new vega.View(vega.parse({
            marks: [
              {type: 'rect', name: 'r'},
              {type: 'group', data: [{name: 'd', source: 'r', transform: [
                generator,
                {type: 'formula', as: 'marker', expr: '"x"'}
              ]}], marks: [{type: 'rect', from: {data: 'd'}}]}
            ]
          }));
    await view.runAsync();

    const items = [];
    (function visit(node) { items.push(node); (node.items || []).forEach(visit); })(view.scenegraph().root);

    t.equal(items.find(i => i.mark && i.mark.name === 'r').marker, undefined);
    t.ok(items.some(i => i.datum && i.datum.marker === 'x'));
    view.finalize();
    t.end();
  });
}
