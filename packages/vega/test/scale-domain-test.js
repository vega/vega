import tape from 'tape';
import * as vega from '../index.js';
import calendar from '../../../docs/examples/calendar-view.vg.json' with { type: 'json' };

tape('Scale domain fields read date signal values', async t => {
  const spec = {
    data: [{name: 'table', values: [{date: '2020-06-01'}], format: {parse: {date: 'date'}}}],
    scales: [{
      name: 'x',
      type: 'time',
      domain: {
        fields: [
          {data: 'table', field: 'date'},
          {signal: '[datetime(2019, 0, 1), datetime(2021, 0, 1)]'}
        ]
      }
    }]
  };

  const view = await new vega.View(vega.parse(spec), {renderer: 'none'}).runAsync();
  const [min, max] = view.scale('x').domain();
  t.equal(+min, +new Date(2019, 0, 1));
  t.equal(+max, +new Date(2021, 0, 1));
  t.end();
});

tape('Calendar example includes the final partial week in the x domain', async t => {
  const spec = structuredClone(calendar);
  delete spec.data[0].url;
  spec.data[0].values = 'date,close\n2019-12-23,10\n2019-12-30,11';

  const view = new vega.View(vega.parse(spec), {renderer: 'none'});
  try {
    await view.runAsync();
    const root = view.scenegraph().root.items[0];
    const year = root.items.find(mark => mark.role === 'scope').items[0];
    const [prev, last] = year.items.find(mark => mark.marktype === 'rect').items;
    t.equal(+last.datum.date, +new Date(2019, 11, 30));
    t.equal(last.x, prev.x + view.signal('step'));
  } finally {
    view.finalize();
  }
  t.end();
});
