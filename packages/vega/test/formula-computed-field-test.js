import tape from 'tape';
import * as vega from '../index.js';

tape('Formula with a computed field name updates when that field is modified', async t => {
  // datum[k] reads the field named by signal k (#4478)
  const spec = {
    signals: [{name: 'k', value: 'a'}],
    data: [{
      name: 't',
      values: [{a: 1}],
      transform: [
        {type: 'formula', expr: 'datum[k] * 2', as: 'b'},
        {type: 'formula', expr: 'datum.a * 2', as: 'c'}
      ]
    }]
  };

  const view = await new vega.View(vega.parse(spec), {renderer: 'none'}).runAsync();
  const row = view.data('t')[0];
  await view.change('t', vega.changeset().modify(row, 'a', 5)).runAsync();
  t.equal(view.data('t')[0].b, 10);
  t.equal(view.data('t')[0].c, 10);

  // switching the signal still re-evaluates every row
  await view.signal('k', 'c').runAsync();
  t.equal(view.data('t')[0].b, 20);
  t.end();
});
